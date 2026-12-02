import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { inOrder } from '../../lib/in-order.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { SONG_SELECT, SongsService, type SongWithUrls } from '../songs/songs.service.js';
import { AddPlaylistSongsDto } from './dto/add-playlist-songs.dto.js';
import { CreatePlaylistDto } from './dto/create-playlist.dto.js';

const SONGS_MISSING = 'Some of these songs no longer exist';

const NOT_YOURS = 'You can only add songs to your own playlists';

const SEARCH_LIMIT = 20;

// The cover is a collage of the first 4 songs' artwork
const COVER_COUNT = 4;

const SUMMARY_SELECT = {
  id: true,
  name: true,
  description: true,
  createdAt: true,
  user: { select: { name: true } },
  _count: { select: { songs: true } },
  songs: {
    orderBy: { position: 'asc' },
    take: COVER_COUNT,
    select: { song: { select: { id: true, imageKey: true } } },
  },
} as const;

type SummaryRow = Prisma.PlaylistGetPayload<{ select: typeof SUMMARY_SELECT }>;

type Cover = { id: string; imageUrl: string | null };

type PlaylistSummary = Omit<SummaryRow, 'user' | '_count' | 'songs'> & {
  owner: string;
  songCount: number;
  covers: Cover[];
};

type PlaylistDetail = PlaylistSummary & {
  songs: (SongWithUrls & { artist: string; addedAt: Date })[];
};

const mineKey = (userId: number) => `playlists:user:${userId}`;

const playlistKey = (id: string) => `playlist:${id}`;

@Injectable()
export class PlaylistsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly s3: S3Service,
    private readonly songs: SongsService,
  ) {}

  async create(userId: number, { name, description, songIds }: CreatePlaylistDto) {
    await this.assertSongsExist(songIds);
    const { id } = await this.prisma.playlist.create({
      data: {
        userId,
        name,
        description,
        songs: { create: songIds.map((songId, position) => ({ songId, position })) },
      },
      select: { id: true },
    });
    await this.redis.del(mineKey(userId)).catch(() => null);
    return this.findOne(id, userId);
  }

  /** Adds songs to the end of your playlist; songs already in it stay where they are */
  async addSongs(userId: number, id: string, { songIds }: AddPlaylistSongsDto) {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!playlist) throw new NotFoundException('Playlist not found');
    if (playlist.userId !== userId) throw new ForbiddenException(NOT_YOURS);
    await this.assertSongsExist(songIds);
    const { _max } = await this.prisma.playlistSong.aggregate({
      where: { playlistId: id },
      _max: { position: true },
    });
    const start = (_max.position ?? -1) + 1;
    await this.prisma.playlistSong.createMany({
      data: songIds.map((songId, i) => ({ playlistId: id, songId, position: start + i })),
      skipDuplicates: true,
    });
    // The cached playlist and your list (its song count and cover) are both out of date
    await this.redis.del(playlistKey(id), mineKey(userId)).catch(() => null);
    return this.findOne(id, userId);
  }

  /** Playlists with songs whose name contains q, newest first */
  async search(q: string) {
    const playlists = await this.prisma.playlist.findMany({
      where: { name: { contains: q, mode: 'insensitive' }, songs: { some: {} } },
      orderBy: { createdAt: 'desc' },
      take: SEARCH_LIMIT,
      select: SUMMARY_SELECT,
    });
    return Promise.all(playlists.map((playlist) => this.toSummary(playlist)));
  }

  /** Your playlists, newest first, each with its song count and cover */
  findMine(userId: number) {
    return this.cached(mineKey(userId), async () => {
      const playlists = await this.prisma.playlist.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: SUMMARY_SELECT,
      });
      return Promise.all(playlists.map((playlist) => this.toSummary(playlist)));
    });
  }

  /** Someone's playlists for their profile page */
  async findByUser(name: string) {
    const user = await this.prisma.user.findUnique({ where: { name }, select: { id: true } });
    if (!user) throw new NotFoundException('Profile not found');
    return this.findMine(user.id);
  }

  /** One playlist with all its songs in order, each with play urls, and whether you liked it */
  async findOne(id: string, userId: number) {
    const [playlist, like] = await Promise.all([
      this.findDetail(id),
      this.prisma.playlistLike.findUnique({
        where: { userId_playlistId: { userId, playlistId: id } },
        select: { id: true },
      }),
    ]);
    return { ...playlist, liked: !!like };
  }

  /** Likes the playlist, or unlikes it if you already do */
  async toggleLike(userId: number, playlistId: string) {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id: playlistId },
      select: { id: true },
    });
    if (!playlist) throw new NotFoundException('Playlist not found');
    const pair = { userId, playlistId };
    const { count } = await this.prisma.playlistLike.deleteMany({ where: pair });
    // skipDuplicates: a double click racing two inserts still ends with one like
    if (!count) await this.prisma.playlistLike.createMany({ data: pair, skipDuplicates: true });
    return { liked: !count };
  }

  /** Playlist cards in the order of ids, e.g. a chart's ranking; ids that no longer exist are skipped */
  async findSummaries(ids: string[]) {
    const playlists = await this.prisma.playlist.findMany({
      where: { id: { in: ids } },
      select: SUMMARY_SELECT,
    });
    return Promise.all(inOrder(ids, playlists).map((playlist) => this.toSummary(playlist)));
  }

  // The same for everyone, so it's cached once per playlist; your like is added on top
  private findDetail(id: string) {
    return this.cached<PlaylistDetail>(playlistKey(id), async () => {
      const playlist = await this.prisma.playlist.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          description: true,
          createdAt: true,
          user: { select: { name: true } },
          songs: {
            orderBy: { position: 'asc' },
            select: {
              createdAt: true,
              song: { select: { ...SONG_SELECT, user: { select: { name: true } } } },
            },
          },
        },
      });
      if (!playlist) throw new NotFoundException('Playlist not found');
      const { user, songs, ...details } = playlist;
      const tracks = await Promise.all(
        songs.map(async ({ createdAt, song: { user: artist, ...song } }) => ({
          ...(await this.songs.withUrls(song)),
          artist: artist.name,
          addedAt: createdAt,
        })),
      );
      const covers = tracks.slice(0, COVER_COUNT).map(({ id, imageUrl }) => ({ id, imageUrl }));
      return { ...details, owner: user.name, songCount: tracks.length, covers, songs: tracks };
    });
  }

  private async assertSongsExist(songIds: string[]) {
    const found = await this.prisma.song.count({ where: { id: { in: songIds } } });
    if (found !== songIds.length) throw new BadRequestException(SONGS_MISSING);
  }

  private async toSummary({
    user,
    _count,
    songs,
    ...playlist
  }: SummaryRow): Promise<PlaylistSummary> {
    const covers = await Promise.all(
      songs.map(async ({ song: { id, imageKey } }) => ({
        id,
        imageUrl: imageKey ? await this.s3.signedUrl(imageKey) : null,
      })),
    );
    return { ...playlist, owner: user.name, songCount: _count.songs, covers };
  }

  // Redis first, else load and keep it 10 min: under the 1h signed urls, so they never expire in cache.
  // Redis errors fall through to the db
  private async cached<T>(key: string, load: () => Promise<T>) {
    const hit = await this.redis.get(key).catch(() => null);
    if (hit) return JSON.parse(hit) as T;
    const data = await load();
    await this.redis.set(key, JSON.stringify(data), 'EX', 600).catch(() => null);
    return data;
  }
}
