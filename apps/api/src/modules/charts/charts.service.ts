import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { inOrder } from '../../lib/in-order.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { SONG_SELECT, SongsService } from '../songs/songs.service.js';

export const PAGE_SIZE = 10;

// Charts don't need to be live to the second; 5 min also stays well under the 1h signed urls
const CACHE_SECONDS = 300;

// score = minutes listened + likes × 5: one like counts as 5 minutes of listening
const LIKE_MINUTES = Prisma.raw('5');

const SONG_LIKES = Prisma.sql`LEFT JOIN (SELECT "songId", COUNT(*) AS likes FROM likes GROUP BY "songId") l ON l."songId" = s.id`;

const SONG_SCORE = Prisma.sql`s."listenSeconds" / 60.0 + COALESCE(l.likes, 0) * ${LIKE_MINUTES}`;

const PLAYLIST_LIKES = Prisma.sql`LEFT JOIN (SELECT "playlistId", COUNT(*) AS likes FROM playlist_likes GROUP BY "playlistId") l ON l."playlistId" = p.id`;

const PLAYLIST_SCORE = Prisma.sql`p."listenSeconds" / 60.0 + COALESCE(l.likes, 0) * ${LIKE_MINUTES}`;

const CHART_SONG_SELECT = {
  ...SONG_SELECT,
  listenSeconds: true,
  user: { select: { name: true } },
  _count: { select: { likes: true } },
} as const;

type Ranked = { id: string };

const chartKey = (chart: string, page: number) => `charts:${chart}:${page}`;

const offset = (page: number) => (page - 1) * PAGE_SIZE;

// Each query reads one row more than a page, to know whether there's another page
const pageOf = <T>(rows: T[], page: number) => ({
  rows: rows.slice(0, PAGE_SIZE),
  nextPage: rows.length > PAGE_SIZE ? page + 1 : null,
});

@Injectable()
export class ChartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly s3: S3Service,
    private readonly songs: SongsService,
    private readonly playlists: PlaylistsService,
  ) {}

  /** Everyone's songs by score */
  topSongs(page: number) {
    return this.cached(chartKey('songs', page), () => this.songsPage(page));
  }

  /** The genre with the highest total score, and its songs by score */
  topGenre(page: number) {
    return this.cached(chartKey('genre', page), async () => {
      const genre = await this.findTopGenre();
      if (!genre) return { genre, items: [], nextPage: null };
      return { genre, ...(await this.songsPage(page, genre)) };
    });
  }

  /** Playlists with at least one song, by score */
  topPlaylists(page: number) {
    return this.cached(chartKey('playlists', page), async () => {
      const ranked = await this.prisma.$queryRaw<Ranked[]>`
        SELECT p.id FROM playlists p ${PLAYLIST_LIKES}
        WHERE EXISTS (SELECT 1 FROM playlist_songs ps WHERE ps."playlistId" = p.id)
        ORDER BY ${PLAYLIST_SCORE} DESC, p."createdAt" DESC
        LIMIT ${PAGE_SIZE + 1} OFFSET ${offset(page)}`;
      const { rows, nextPage } = pageOf(ranked, page);
      return { items: await this.playlists.findSummaries(rows.map(({ id }) => id)), nextPage };
    });
  }

  /** Users with at least one song, by follower count */
  topArtists(page: number) {
    return this.cached(chartKey('artists', page), async () => {
      const users = await this.prisma.user.findMany({
        where: { songs: { some: {} } },
        orderBy: [{ followers: { _count: 'desc' } }, { createdAt: 'asc' }],
        skip: offset(page),
        take: PAGE_SIZE + 1,
        select: {
          name: true,
          profile: { select: { displayName: true, avatarKey: true } },
          _count: { select: { followers: true } },
        },
      });
      const { rows, nextPage } = pageOf(users, page);
      const items = await Promise.all(
        rows.map(async ({ name, profile, _count }) => ({
          name,
          displayName: profile?.displayName ?? null,
          avatarUrl: profile?.avatarKey ? await this.s3.signedUrl(profile.avatarKey) : null,
          followers: _count.followers,
        })),
      );
      return { items, nextPage };
    });
  }

  private async songsPage(page: number, genre?: string) {
    const inGenre = genre ? Prisma.sql`WHERE ${genre} = ANY(s.genres)` : Prisma.empty;
    const ranked = await this.prisma.$queryRaw<Ranked[]>`
      SELECT s.id FROM songs s ${SONG_LIKES} ${inGenre}
      ORDER BY ${SONG_SCORE} DESC, s."createdAt" DESC
      LIMIT ${PAGE_SIZE + 1} OFFSET ${offset(page)}`;
    const { rows, nextPage } = pageOf(ranked, page);
    const ids = rows.map(({ id }) => id);
    const songs = await this.prisma.song.findMany({
      where: { id: { in: ids } },
      select: CHART_SONG_SELECT,
    });
    const items = await Promise.all(
      inOrder(ids, songs).map(async ({ user, _count, listenSeconds, ...song }) => ({
        ...(await this.songs.withUrls(song)),
        artist: user.name,
        likes: _count.likes,
        listenSeconds,
      })),
    );
    return { items, nextPage };
  }

  // Cached on its own, so every page of the genre chart shows the same genre
  private findTopGenre() {
    return this.cached('charts:top-genre', async () => {
      const [top] = await this.prisma.$queryRaw<{ genre: string }[]>`
        SELECT g.genre FROM songs s ${SONG_LIKES}
        CROSS JOIN LATERAL unnest(s.genres) AS g(genre)
        GROUP BY g.genre
        ORDER BY SUM(${SONG_SCORE}) DESC, COUNT(*) DESC
        LIMIT 1`;
      return top?.genre ?? null;
    });
  }

  // Redis first, else load and keep it 5 min. Redis errors fall through to the db
  private async cached<T>(key: string, load: () => Promise<T>) {
    const hit = await this.redis.get(key).catch(() => null);
    if (hit) return JSON.parse(hit) as T;
    const data = await load();
    await this.redis.set(key, JSON.stringify(data), 'EX', CACHE_SECONDS).catch(() => null);
    return data;
  }
}
