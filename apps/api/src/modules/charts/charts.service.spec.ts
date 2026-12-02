import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { SongsService } from '../songs/songs.service.js';
import { ChartsService, PAGE_SIZE } from './charts.service.js';

const songRow = (id: string) => ({
  id,
  title: `Song ${id}`,
  description: null,
  genres: ['Rock'],
  createdAt: new Date('2026-11-01'),
  musicKey: `m-${id}`,
  imageKey: null,
  videoKey: null,
  listenSeconds: 120,
  user: { name: 'riya' },
  _count: { likes: 3 },
});

const ids = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `s${i}` }));

// $queryRaw is a tagged template: the genre filter arrives as one of its Prisma.sql fragments
const fragments = (call: unknown[]) => call.filter((arg) => arg instanceof Prisma.Sql);

describe('ChartsService', () => {
  let service: ChartsService;
  const queryRaw = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
  const songs = { findMany: jest.fn<(args: unknown) => Promise<unknown[]>>() };
  const users = { findMany: jest.fn<(args: unknown) => Promise<unknown[]>>() };
  const redis = {
    get: jest.fn<(key: string) => Promise<string | null>>(),
    set: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  };
  const s3 = { signedUrl: jest.fn<(key: string) => Promise<string>>() };
  const songsService = {
    withUrls: ({ musicKey, imageKey: _i, videoKey: _v, ...song }: Record<string, unknown>) =>
      Promise.resolve({
        ...song,
        musicUrl: `url-${String(musicKey)}`,
        imageUrl: null,
        videoUrl: null,
      }),
  };
  const playlists = { findSummaries: jest.fn<(ids: string[]) => Promise<unknown[]>>() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChartsService,
        {
          provide: PrismaService,
          useValue: { $queryRaw: queryRaw, song: songs, user: users },
        },
        { provide: RedisService, useValue: redis },
        { provide: S3Service, useValue: s3 },
        { provide: SongsService, useValue: songsService },
        { provide: PlaylistsService, useValue: playlists },
      ],
    }).compile();
    service = module.get(ChartsService);
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    s3.signedUrl.mockImplementation((key) => Promise.resolve(`signed-${key}`));
  });

  it('top songs keep the ranking order, carry artist and likes, and get cached 5 min', async () => {
    queryRaw.mockResolvedValue([{ id: 'b' }, { id: 'a' }]);
    songs.findMany.mockResolvedValue([songRow('a'), songRow('b')]);
    const chart = await service.topSongs(1);
    expect(chart.items.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(chart.items[0]).toMatchObject({ artist: 'riya', likes: 3, listenSeconds: 120 });
    expect(chart.nextPage).toBeNull();
    expect(redis.set).toHaveBeenCalledWith('charts:songs:1', expect.any(String), 'EX', 300);
  });

  it('a full page plus one more row means there is a next page', async () => {
    queryRaw.mockResolvedValue(ids(PAGE_SIZE + 1));
    songs.findMany.mockResolvedValue([]);
    const chart = await service.topSongs(2);
    expect(chart.nextPage).toBe(3);
    const { where } = songs.findMany.mock.calls[0][0] as { where: { id: { in: string[] } } };
    expect(where.id.in).toHaveLength(PAGE_SIZE);
  });

  it('serves a cached page without touching the db', async () => {
    redis.get.mockResolvedValue(JSON.stringify({ items: [], nextPage: null }));
    expect(await service.topSongs(1)).toEqual({ items: [], nextPage: null });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('the genre chart picks the top genre, then ranks only its songs', async () => {
    queryRaw.mockResolvedValueOnce([{ genre: 'Rock' }]).mockResolvedValueOnce([{ id: 'a' }]);
    songs.findMany.mockResolvedValue([songRow('a')]);
    const chart = await service.topGenre(1);
    expect(chart).toMatchObject({ genre: 'Rock', nextPage: null });
    expect(chart.items.map(({ id }) => id)).toEqual(['a']);
    expect(fragments(queryRaw.mock.calls[1])).toContainEqual(
      expect.objectContaining({ strings: ['WHERE ', ' = ANY(s.genres)'], values: ['Rock'] }),
    );
    expect(redis.set).toHaveBeenCalledWith('charts:top-genre', '"Rock"', 'EX', 300);
  });

  it('no songs with a genre yet gives an empty genre chart', async () => {
    queryRaw.mockResolvedValue([]);
    expect(await service.topGenre(1)).toEqual({ genre: null, items: [], nextPage: null });
  });

  it('top playlists hand the ranked ids to the playlist summaries', async () => {
    queryRaw.mockResolvedValue([{ id: 'p2' }, { id: 'p1' }]);
    playlists.findSummaries.mockResolvedValue([{ id: 'p2' }, { id: 'p1' }]);
    expect(await service.topPlaylists(1)).toEqual({
      items: [{ id: 'p2' }, { id: 'p1' }],
      nextPage: null,
    });
    expect(playlists.findSummaries).toHaveBeenCalledWith(['p2', 'p1']);
  });

  it('top artists are ranked by followers, with signed avatars', async () => {
    users.findMany.mockResolvedValue([
      { name: 'riya', profile: { displayName: 'Riya', avatarKey: 'av' }, _count: { followers: 9 } },
      { name: 'dev', profile: null, _count: { followers: 2 } },
    ]);
    expect(await service.topArtists(2)).toEqual({
      items: [
        { name: 'riya', displayName: 'Riya', avatarUrl: 'signed-av', followers: 9 },
        { name: 'dev', displayName: null, avatarUrl: null, followers: 2 },
      ],
      nextPage: null,
    });
    expect(users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { songs: { some: {} } },
        skip: PAGE_SIZE,
        take: PAGE_SIZE + 1,
      }),
    );
  });
});
