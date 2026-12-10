import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { inOrder } from '../../lib/in-order.js';
import { RecordListenDto } from './dto/record-listen.dto.js';
import { UploadSongFileDto } from './dto/upload-song-file.dto.js';
import { SongEmbeddingsService } from './song-embeddings.service.js';

const MB = 1024 * 1024;
type SongFile = 'music' | 'image' | 'video';
const FILE_RULES: Record<SongFile, { label: string; maxSize: number; types: string[] }> = {
  music: {
    label: 'Music',
    maxSize: 200 * MB,
    types: [
      'audio/mpeg',
      'audio/mp4',
      'audio/x-m4a',
      'audio/wav',
      'audio/x-wav',
      'audio/flac',
      'audio/x-flac',
      'audio/ogg',
    ],
  },
  image: { label: 'Image', maxSize: 5 * MB, types: ['image/jpeg', 'image/png', 'image/webp'] },
  video: { label: 'Video', maxSize: 200 * MB, types: ['video/mp4', 'video/webm'] },
};

const KEY_FIELD = { music: 'musicKey', image: 'imageKey', video: 'videoKey' } as const;
const UNSUPPORTED =
  'Upload music (mp3, m4a, wav, flac, ogg), an image (jpg, png, webp) or a video (mp4, webm)';
const SEARCH_LIMIT = 50;

// Free accounts: up to this many songs and no videos. Premium lifts both
export const FREE_SONG_LIMIT = 5;

const SONG_LIMIT_REACHED = `Free accounts can have up to ${FREE_SONG_LIMIT} songs. Go Premium to upload more`;

const VIDEO_IS_PREMIUM = 'Videos are a Premium feature';
// When no title matches, this many songs closest in meaning (fewer if nothing is close)
const SIMILAR_LIMIT = 3;

export const SONG_SELECT = {
  id: true,
  title: true,
  description: true,
  genres: true,
  createdAt: true,
  musicKey: true,
  imageKey: true,
  videoKey: true,
} as const;

const FOUND_SELECT = { ...SONG_SELECT, user: { select: { id: true, name: true } } } as const;
export type SongRow = Prisma.SongGetPayload<{ select: typeof SONG_SELECT }>;

export type SongWithUrls = Omit<SongRow, 'musicKey' | 'imageKey' | 'videoKey'> & {
  musicUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
};

type FoundSong = SongWithUrls & { artist: { id: number; name: string } };
type LikedSong = SongWithUrls & { artist: string; addedAt: Date };

// The file's type decides what it is
const kindOf = (contentType: string) =>
  (Object.keys(FILE_RULES) as SongFile[]).find((kind) =>
    FILE_RULES[kind].types.includes(contentType),
  );

const keyFor = (userId: number, songId: string, kind: SongFile) =>
  `songs/${userId}/${songId}/${kind}`;

const mineKey = (userId: number) => `songs:mine:${userId}`;
const searchKey = (q: string) => `songs:search:${q.toLowerCase()}`;
const likedKey = (userId: number) => `songs:liked:${userId}`;

@Injectable()
export class SongsService {
  private readonly logger = new Logger(SongsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly s3: S3Service,
    private readonly embeddings: SongEmbeddingsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Saves the file's key on the song, then returns the url the browser PUTs the file to */
  async upload(userId: number, { songId, contentType, size, ...details }: UploadSongFileDto) {
    const kind = kindOf(contentType);
    if (!kind) throw new BadRequestException(UNSUPPORTED);
    const { label, maxSize } = FILE_RULES[kind];
    if (size > maxSize)
      throw new BadRequestException(`${label} must be at most ${maxSize / MB} MB`);
    // Checked before the upload url is signed, so a free account never gets a url it can't use
    await this.assertAllowed(userId, kind, !songId);
    const id = songId ?? randomUUID();
    const key = keyFor(userId, id, kind);
    const url = await this.s3.signUpload(key, contentType, size);
    if (songId) await this.attach(userId, songId, kind, key);
    else await this.create(userId, id, kind, key, details);
    return { id, kind, url };
  }

  /** Releases the song once its music is in storage, and tells the artist's followers. Only the first call counts */
  async publish(userId: number, id: string) {
    const { count } = await this.prisma.song.updateMany({
      where: { id, userId, publishedAt: null },
      data: { publishedAt: new Date() },
    });
    if (count) {
      // In the background: the uploader doesn't wait for every follower to be notified
      void this.notifications
        .songPublished(userId, id)
        .catch((err: Error) =>
          this.logger.warn(`Followers of song ${id} not notified: ${err.message}`),
        );
      return { message: 'Song published' };
    }
    const song = await this.prisma.song.findFirst({ where: { id, userId }, select: { id: true } });
    if (!song) throw new NotFoundException('Song not found');
    return { message: 'Song already published' };
  }

  /** Your songs, newest first, each file with a 1 hour url from the private bucket */
  async findMine(userId: number) {
    const cached = await this.redis.get(mineKey(userId)).catch(() => null);
    if (cached) return JSON.parse(cached) as SongWithUrls[];
    const songs = await this.prisma.song.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: SONG_SELECT,
    });
    const data = await Promise.all(songs.map((song) => this.withUrls(song)));
    // 10 min, well under the 1h signed urls, so a cached url never expires before it's served
    await this.redis.set(mineKey(userId), JSON.stringify(data), 'EX', 600).catch(() => null);
    return data;
  }

  /** A profile's own songs and the songs they liked, both newest first */
  async findByUser(name: string) {
    const user = await this.prisma.user.findUnique({ where: { name }, select: { id: true } });
    if (!user) throw new NotFoundException('Profile not found');
    const [songs, liked] = await Promise.all([this.findMine(user.id), this.findLiked(user.id)]);
    return { songs, liked };
  }

  /** Everyone's songs whose title contains q, with whether you liked each one and follow its artist */
  async search(userId: number, q: string) {
    const songs = await this.findMatching(q);
    const [likes, follows] = await Promise.all([
      this.prisma.like.findMany({
        where: { userId, songId: { in: songs.map((song) => song.id) } },
        select: { songId: true },
      }),
      this.prisma.follow.findMany({
        where: { followerId: userId, followingId: { in: songs.map((song) => song.artist.id) } },
        select: { followingId: true },
      }),
    ]);
    const liked = new Set(likes.map((like) => like.songId));
    const followed = new Set(follows.map((follow) => follow.followingId));
    return songs.map(({ artist, ...song }) => ({
      ...song,
      artist: artist.name,
      isMine: artist.id === userId,
      liked: liked.has(song.id),
      following: followed.has(artist.id),
    }));
  }

  /** Likes the song, or unlikes it if you already do */
  async toggleLike(userId: number, songId: string) {
    const song = await this.prisma.song.findUnique({ where: { id: songId }, select: { id: true } });
    if (!song) throw new NotFoundException('Song not found');
    const { count } = await this.prisma.like.deleteMany({ where: { userId, songId } });
    // skipDuplicates: a double click racing two inserts still ends with one like
    if (!count)
      await this.prisma.like.createMany({ data: { userId, songId }, skipDuplicates: true });
    await this.redis.del(likedKey(userId)).catch(() => null);
    return { liked: !count };
  }

  /** Adds listening time to the song, and to the playlist it was played from if it's in it */
  async recordListen(songId: string, { seconds, playlistId }: RecordListenDto) {
    // increment runs in Postgres, so two listeners saving at once can't overwrite each other
    const listen = { listenSeconds: { increment: seconds } };
    const { count } = await this.prisma.song.updateMany({ where: { id: songId }, data: listen });
    if (!count) throw new NotFoundException('Song not found');
    if (playlistId)
      await this.prisma.playlist.updateMany({
        where: { id: playlistId, songs: { some: { songId } } },
        data: listen,
      });
    return { message: 'Listen recorded' };
  }

  /** Deletes the song, then its files. Db first: a failed S3 call only leaves unseen files, never a broken song */
  async remove(userId: number, id: string) {
    const song = await this.prisma.song.findFirst({
      where: { id, userId },
      select: { musicKey: true, imageKey: true, videoKey: true },
    });
    if (!song) throw new NotFoundException('Song not found');
    await this.prisma.song.delete({ where: { id } });
    await this.redis.del(mineKey(userId)).catch(() => null);
    const keys = [song.musicKey, song.imageKey, song.videoKey].filter((key) => key !== null);
    await this.s3
      .deleteMany(keys)
      .catch((err: Error) =>
        this.logger.warn(`Song ${id} deleted, files left in S3: ${err.message}`),
      );
    return { message: 'Song deleted' };
  }

  /** One song with fresh play urls, e.g. to resume it after a reload when the old urls expired */
  async findOne(id: string) {
    const song = await this.prisma.song.findUnique({
      where: { id },
      select: { ...SONG_SELECT, user: { select: { name: true } } },
    });
    if (!song) throw new NotFoundException('Song not found');
    const { user, ...rest } = song;
    return { ...(await this.withUrls(rest)), artist: user.name };
  }

  /** Songs you liked, latest like first. Same 10 min cache as findMine; liking or unliking clears it */
  async findLiked(userId: number) {
    const cached = await this.redis.get(likedKey(userId)).catch(() => null);
    if (cached) return JSON.parse(cached) as LikedSong[];
    const likes = await this.prisma.like.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        song: { select: { ...SONG_SELECT, user: { select: { name: true } } } },
      },
    });
    const data: LikedSong[] = await Promise.all(
      likes.map(async ({ createdAt, song: { user, ...song } }) => ({
        ...(await this.withUrls(song)),
        artist: user.name,
        addedAt: createdAt,
      })),
    );
    await this.redis.set(likedKey(userId), JSON.stringify(data), 'EX', 600).catch(() => null);
    return data;
  }

  // Titles containing q, or if none do, the songs closest in meaning ("sunset songs").
  // The same for every user, so one cached copy per term. 1 min, so new uploads show up quickly
  private async findMatching(q: string) {
    const cached = await this.redis.get(searchKey(q)).catch(() => null);
    if (cached) return JSON.parse(cached) as FoundSong[];
    const byTitle = await this.prisma.song.findMany({
      where: { title: { contains: q, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      take: SEARCH_LIMIT,
      select: FOUND_SELECT,
    });
    const songs = byTitle.length ? byTitle : await this.findSimilar(q);
    const data: FoundSong[] = await Promise.all(
      songs.map(async ({ user, ...song }) => ({ ...(await this.withUrls(song)), artist: user })),
    );
    await this.redis.set(searchKey(q), JSON.stringify(data), 'EX', 60).catch(() => null);
    return data;
  }

  // If the model can't run, semantic search finds nothing rather than failing the whole search
  private async findSimilar(q: string) {
    const ids = await this.embeddings.nearest(q, SIMILAR_LIMIT).catch((err: Error) => {
      this.logger.warn(`Semantic search failed: ${err.message}`);
      return [];
    });
    if (!ids.length) return [];
    const songs = await this.prisma.song.findMany({
      where: { id: { in: ids } },
      select: FOUND_SELECT,
    });
    return inOrder(ids, songs);
  }

  /** Swaps a song's S3 keys for 1 hour urls from the private bucket */
  async withUrls({ musicKey, imageKey, videoKey, ...song }: SongRow): Promise<SongWithUrls> {
    const sign = (key: string | null) => (key ? this.s3.signedUrl(key) : null);
    const [musicUrl, imageUrl, videoUrl] = await Promise.all([
      sign(musicKey),
      sign(imageKey),
      sign(videoKey),
    ]);
    return { ...song, musicUrl, imageUrl, videoUrl };
  }

  private async assertAllowed(userId: number, kind: SongFile, newSong: boolean) {
    const { premium } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { premium: true },
    });
    if (premium) return;
    if (kind === 'video') throw new ForbiddenException(VIDEO_IS_PREMIUM);
    if (!newSong) return;
    const songs = await this.prisma.song.count({ where: { userId } });
    if (songs >= FREE_SONG_LIMIT) throw new ForbiddenException(SONG_LIMIT_REACHED);
  }

  // A song starts with its music; the image and video are added to it afterwards
  private async create(
    userId: number,
    id: string,
    kind: SongFile,
    key: string,
    { title, description, genres }: Pick<UploadSongFileDto, 'title' | 'description' | 'genres'>,
  ) {
    if (kind !== 'music')
      throw new BadRequestException('Start a song with its music, then add the image or video');
    if (!title) throw new BadRequestException('Title is required');
    await this.prisma.song.create({
      data: { id, userId, title, description, genres, musicKey: key },
    });
    await this.redis.del(mineKey(userId)).catch(() => null);
    // In the background: the upload doesn't wait for the model, and a failed one is redone at startup
    void this.embeddings
      .store(id)
      .catch((err: Error) => this.logger.warn(`Song ${id} not embedded: ${err.message}`));
  }

  private async attach(userId: number, id: string, kind: SongFile, key: string) {
    const song = await this.prisma.song.findFirst({ where: { id, userId }, select: { id: true } });
    if (!song) throw new NotFoundException('Song not found');
    await this.prisma.song.update({ where: { id }, data: { [KEY_FIELD[kind]]: key } });
    await this.redis.del(mineKey(userId)).catch(() => null);
  }
}
