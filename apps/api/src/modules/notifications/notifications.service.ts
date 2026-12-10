import {
  Injectable,
  Logger,
  type MessageEvent,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { interval, map, merge, mergeMap, Subject, type Observable } from 'rxjs';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';

// Every API server listens on this channel, so a new notification reaches the receiver's open
// stream whichever server it's connected to
const CHANNEL = 'notifications';

// Keeps an idle stream open: proxies and load balancers close silent connections
const PING_MS = 25_000;

const PAGE_SIZE = 20;

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  read: true,
  createdAt: true,
  actor: { select: { name: true } },
  song: { select: { id: true, title: true } },
} as const;

type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof NOTIFICATION_SELECT }>;

// One message for all receivers: what happened, and each receiver's own notification id
type Published = {
  notification: Omit<NotificationRow, 'id' | 'read'>;
  receivers: { id: number; userId: number }[];
};

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly published = new Subject<Published>();
  private subscriber?: Redis;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  // A subscribed Redis connection can't run other commands, so it gets its own
  async onModuleInit() {
    this.subscriber = this.redis.duplicate();
    this.subscriber.on('message', (_channel, message) =>
      this.published.next(JSON.parse(message) as Published),
    );
    await this.subscriber
      .subscribe(CHANNEL)
      .catch((err: Error) => this.logger.warn(`Live notifications are off: ${err.message}`));
  }

  async onModuleDestroy() {
    await this.subscriber?.quit();
  }

  /** Tells the artist's followers about a new song: saved for every one, pushed to those online */
  async songPublished(artistId: number, songId: string) {
    const followers = await this.prisma.follow.findMany({
      where: { followingId: artistId },
      select: { followerId: true },
    });
    if (!followers.length) return;
    const receivers = await this.prisma.notification.createManyAndReturn({
      data: followers.map(({ followerId }) => ({
        userId: followerId,
        actorId: artistId,
        type: 'new_song' as const,
        songId,
      })),
      select: { id: true, userId: true },
    });
    const {
      id: _id,
      read: _read,
      ...notification
    } = await this.prisma.notification.findUniqueOrThrow({
      where: { id: receivers[0].id },
      select: NOTIFICATION_SELECT,
    });
    // Saved either way: if the push fails, receivers still see it when the bell next loads
    await this.redis
      .publish(CHANNEL, JSON.stringify({ notification, receivers } satisfies Published))
      .catch((err: Error) => this.logger.warn(`Notification not pushed live: ${err.message}`));
  }

  /** Your latest notifications, newest first, and how many are unread */
  async findMine(userId: number) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: NOTIFICATION_SELECT,
      }),
      this.prisma.notification.count({ where: { userId, read: false } }),
    ]);
    return { items, unread };
  }

  async markAllRead(userId: number) {
    await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { message: 'Notifications marked as read' };
  }

  /** One user's live feed: each new notification for them, plus a ping now and then */
  stream(userId: number): Observable<MessageEvent> {
    const mine = this.published.pipe(
      mergeMap(({ notification, receivers }) =>
        receivers
          .filter((receiver) => receiver.userId === userId)
          .map(({ id }) => ({ data: { ...notification, id, read: false } })),
      ),
    );
    // A named event: the browser's onmessage ignores it, it only keeps the connection busy
    const ping = interval(PING_MS).pipe(map(() => ({ type: 'ping', data: '' })));
    return merge(mine, ping);
  }
}
