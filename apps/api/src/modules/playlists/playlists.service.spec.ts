import { jest } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { SongsService } from '../songs/songs.service.js';
import { PlaylistsService } from './playlists.service.js';

const ID = '7f6c2d0e-6a3b-4c1e-9f2a-1b2c3d4e5f60';

const songRow = (id: string, imageKey: string | null) => ({
  id,
  title: `Song ${id}`,
  description: null,
  genres: [],
  createdAt: new Date('2026-11-01'),
  musicKey: `m-${id}`,
  imageKey,
  videoKey: null,
  user: { name: 'riya' },
});

const playlistRow = { id: ID, name: 'Gym', createdAt: new Date(), user: { name: 'suraj' } };

describe('PlaylistsService', () => {
  let service: PlaylistsService;
  const playlists = {
    create: jest.fn<(args: unknown) => Promise<{ id: string }>>(),
    findMany: jest.fn<(args: unknown) => Promise<unknown[]>>(),
    findUnique: jest.fn<(args: unknown) => Promise<unknown>>(),
  };
  const songs = { count: jest.fn<(args: unknown) => Promise<number>>() };
  const redis = {
    get: jest.fn<(key: string) => Promise<string | null>>(),
    set: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    del: jest.fn<(key: string) => Promise<number>>(),
  };
  const s3 = { signedUrl: jest.fn<(key: string) => Promise<string>>() };
  // Stands in for signing: the music url is derived from the key, the image key is passed through
  const songsService = {
    withUrls: ({ musicKey, imageKey, videoKey: _videoKey, ...song }: ReturnType<typeof songRow>) =>
      Promise.resolve({ ...song, musicUrl: `url-${musicKey}`, imageUrl: imageKey, videoUrl: null }),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlaylistsService,
        { provide: PrismaService, useValue: { playlist: playlists, song: songs } },
        { provide: RedisService, useValue: redis },
        { provide: S3Service, useValue: s3 },
        { provide: SongsService, useValue: songsService },
      ],
    }).compile();
    service = module.get(PlaylistsService);
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    redis.del.mockResolvedValue(1);
    s3.signedUrl.mockImplementation((key) => Promise.resolve(`signed-${key}`));
  });

  it('creates the playlist with its songs in the order given and clears your cached list', async () => {
    songs.count.mockResolvedValue(2);
    playlists.create.mockResolvedValue({ id: ID });
    playlists.findUnique.mockResolvedValue({ ...playlistRow, description: null, songs: [] });
    await service.create(7, { name: 'Gym', description: null, songIds: ['b', 'a'] });
    expect(playlists.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 7,
          songs: {
            create: [
              { songId: 'b', position: 0 },
              { songId: 'a', position: 1 },
            ],
          },
        }),
      }),
    );
    expect(redis.del).toHaveBeenCalledWith('playlists:user:7');
  });

  it('refuses songs that no longer exist', async () => {
    songs.count.mockResolvedValue(1);
    await expect(service.create(7, { name: 'Gym', songIds: ['a', 'gone'] })).rejects.toThrow(
      BadRequestException,
    );
    expect(playlists.create).not.toHaveBeenCalled();
  });

  it('a playlist comes with its songs in order and the first 4 covers, then gets cached', async () => {
    playlists.findUnique.mockResolvedValue({
      ...playlistRow,
      description: 'Loud',
      songs: ['a', 'b', 'c', 'd', 'e'].map((id) => ({
        createdAt: new Date('2026-11-30'),
        song: songRow(id, id === 'b' ? null : `img-${id}`),
      })),
    });
    const playlist = await service.findOne(ID);
    expect(playlist.songs.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(playlist.songs[0]).toMatchObject({ artist: 'riya', musicUrl: 'url-m-a' });
    expect(playlist.covers).toEqual([
      { id: 'a', imageUrl: 'img-a' },
      { id: 'b', imageUrl: null },
      { id: 'c', imageUrl: 'img-c' },
      { id: 'd', imageUrl: 'img-d' },
    ]);
    expect(playlist).toMatchObject({ owner: 'suraj', songCount: 5 });
    expect(redis.set).toHaveBeenCalledWith(`playlist:${ID}`, expect.any(String), 'EX', 600);
  });

  it('serves a cached playlist without the db, and 404s an unknown one', async () => {
    redis.get.mockResolvedValueOnce(JSON.stringify({ id: ID, name: 'Cached' }));
    expect(await service.findOne(ID)).toEqual({ id: ID, name: 'Cached' });
    expect(playlists.findUnique).not.toHaveBeenCalled();
    playlists.findUnique.mockResolvedValue(null);
    await expect(service.findOne(ID)).rejects.toThrow(NotFoundException);
  });

  it('your playlists list has song counts and signed covers, and gets cached', async () => {
    playlists.findMany.mockResolvedValue([
      {
        ...playlistRow,
        description: null,
        _count: { songs: 9 },
        songs: [{ song: { id: 'a', imageKey: 'img-a' } }, { song: { id: 'b', imageKey: null } }],
      },
    ]);
    expect(await service.findMine(7)).toEqual([
      expect.objectContaining({
        owner: 'suraj',
        songCount: 9,
        covers: [
          { id: 'a', imageUrl: 'signed-img-a' },
          { id: 'b', imageUrl: null },
        ],
      }),
    ]);
    expect(redis.set).toHaveBeenCalledWith('playlists:user:7', expect.any(String), 'EX', 600);
  });
});
