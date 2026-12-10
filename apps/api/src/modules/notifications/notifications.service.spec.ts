import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { firstValueFrom, take, toArray } from 'rxjs';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { NotificationsService } from './notifications.service.js';

const SONG_ID = '7f6c2d0e-6a3b-4c1e-9f2a-1b2c3d4e5f60';

const saved = {
  id: 11,
  type: 'new_song',
  read: false,
  createdAt: new Date('2026-12-10T10:00:00Z'),
  actor: { name: 'justin' },
  song: { id: SONG_ID, title: 'Night drive' },
};

describe('NotificationsService', () => {
  let service: NotificationsService;
  let onMessage: (channel: string, message: string) => void;
  const follows = { findMany: jest.fn<(args: unknown) => Promise<{ followerId: number }[]>>() };
  const notifications = {
    createManyAndReturn: jest.fn<(args: unknown) => Promise<{ id: number; userId: number }[]>>(),
    findUniqueOrThrow: jest.fn<(args: unknown) => Promise<typeof saved>>(),
    findMany: jest.fn<(args: unknown) => Promise<unknown[]>>(),
    count: jest.fn<(args: unknown) => Promise<number>>(),
    updateMany: jest.fn<(args: unknown) => Promise<{ count: number }>>(),
  };
  // The subscriber connection: its message handler is kept, so a test can play the role of Redis
  const subscriber = {
    on: jest.fn((_event: string, handler: (channel: string, message: string) => void) => {
      onMessage = handler;
    }),
    subscribe: jest.fn<(channel: string) => Promise<number>>(),
    quit: jest.fn<() => Promise<string>>(),
  };
  const redis = {
    duplicate: jest.fn(() => subscriber),
    publish: jest.fn<(channel: string, message: string) => Promise<number>>(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: { follow: follows, notification: notifications } },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();
    service = module.get(NotificationsService);
    subscriber.subscribe.mockResolvedValue(1);
    redis.publish.mockResolvedValue(1);
    await service.onModuleInit();
  });

  it('a new song is saved for every follower, then announced on the channel', async () => {
    follows.findMany.mockResolvedValue([{ followerId: 5 }, { followerId: 6 }]);
    notifications.createManyAndReturn.mockResolvedValue([
      { id: 11, userId: 5 },
      { id: 12, userId: 6 },
    ]);
    notifications.findUniqueOrThrow.mockResolvedValue(saved);
    await service.songPublished(9, SONG_ID);
    expect(notifications.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        { userId: 5, actorId: 9, type: 'new_song', songId: SONG_ID },
        { userId: 6, actorId: 9, type: 'new_song', songId: SONG_ID },
      ],
      select: { id: true, userId: true },
    });
    const [channel, message] = redis.publish.mock.calls[0];
    expect(channel).toBe('notifications');
    expect(JSON.parse(message)).toMatchObject({
      notification: { type: 'new_song', actor: { name: 'justin' }, song: { title: 'Night drive' } },
      receivers: [
        { id: 11, userId: 5 },
        { id: 12, userId: 6 },
      ],
    });
  });

  it('an artist without followers creates nothing', async () => {
    follows.findMany.mockResolvedValue([]);
    await service.songPublished(9, SONG_ID);
    expect(notifications.createManyAndReturn).not.toHaveBeenCalled();
    expect(redis.publish).not.toHaveBeenCalled();
  });

  it('a failed live push is not an error: the notifications are already saved', async () => {
    follows.findMany.mockResolvedValue([{ followerId: 5 }]);
    notifications.createManyAndReturn.mockResolvedValue([{ id: 11, userId: 5 }]);
    notifications.findUniqueOrThrow.mockResolvedValue(saved);
    redis.publish.mockRejectedValue(new Error('redis down'));
    await expect(service.songPublished(9, SONG_ID)).resolves.toBeUndefined();
  });

  it("a user's stream gets only their own notification, with their own id", async () => {
    const received = firstValueFrom(service.stream(6));
    const { id: _id, read: _read, ...notification } = saved;
    onMessage(
      'notifications',
      JSON.stringify({
        notification,
        receivers: [
          { id: 11, userId: 5 },
          { id: 12, userId: 6 },
        ],
      }),
    );
    expect(await received).toEqual({
      data: expect.objectContaining({ id: 12, read: false, song: saved.song }),
    });
  });

  it('a stream ignores notifications meant for others', async () => {
    jest.useFakeTimers();
    const events = firstValueFrom(service.stream(7).pipe(take(1), toArray()));
    const { id: _id, read: _read, ...notification } = saved;
    onMessage(
      'notifications',
      JSON.stringify({ notification, receivers: [{ id: 11, userId: 5 }] }),
    );
    jest.advanceTimersByTime(25_000);
    expect(await events).toEqual([{ type: 'ping', data: '' }]);
    jest.useRealTimers();
  });

  it('lists your latest notifications with the unread count, and marks them all read', async () => {
    notifications.findMany.mockResolvedValue([saved]);
    notifications.count.mockResolvedValue(1);
    expect(await service.findMine(5)).toEqual({ items: [saved], unread: 1 });
    expect(notifications.count).toHaveBeenCalledWith({ where: { userId: 5, read: false } });
    await service.markAllRead(5);
    expect(notifications.updateMany).toHaveBeenCalledWith({
      where: { userId: 5, read: false },
      data: { read: true },
    });
  });
});
