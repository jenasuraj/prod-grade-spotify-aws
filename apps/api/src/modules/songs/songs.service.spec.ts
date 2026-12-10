import { jest } from '@jest/globals';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { S3Service } from '../../infra/s3/s3.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { SongEmbeddingsService } from './song-embeddings.service.js';
import { SongsService } from './songs.service.js';

const ID = '7f6c2d0e-6a3b-4c1e-9f2a-1b2c3d4e5f60';

const MB = 1024 * 1024;

const songRow = (id: string, title: string) => ({
  id,
  title,
  description: null,
  genres: [],
  createdAt: new Date('2026-11-28'),
  musicKey: `m-${id}`,
  imageKey: null,
  videoKey: null,
});

describe('SongsService', () => {
  let service: SongsService;
  const songs = {
    count: jest.fn<(args: unknown) => Promise<number>>(),
    create: jest.fn<(args: { data: Record<string, unknown> }) => Promise<unknown>>(),
    findFirst: jest.fn<(args: unknown) => Promise<{ id: string } | null>>(),
    findUnique: jest.fn<(args: unknown) => Promise<{ userId: number } | null>>(),
    update: jest.fn<(args: { data: Record<string, unknown> }) => Promise<unknown>>(),
    findMany: jest.fn<(args: unknown) => Promise<unknown[]>>(),
    delete: jest.fn<(args: unknown) => Promise<unknown>>(),
    updateMany: jest.fn<(args: unknown) => Promise<{ count: number }>>(),
  };
  const playlists = { updateMany: jest.fn<(args: unknown) => Promise<{ count: number }>>() };
  const likes = {
    findMany: jest.fn<(args: unknown) => Promise<{ songId: string }[]>>(),
    deleteMany: jest.fn<(args: unknown) => Promise<{ count: number }>>(),
    createMany: jest.fn<(args: unknown) => Promise<{ count: number }>>(),
  };
  const follows = { findMany: jest.fn<(args: unknown) => Promise<{ followingId: number }[]>>() };
  const users = {
    findUnique: jest.fn<(args: unknown) => Promise<{ id: number } | null>>(),
    findUniqueOrThrow: jest.fn<(args: unknown) => Promise<{ premium: boolean }>>(),
  };
  const s3 = {
    signUpload: jest.fn<S3Service['signUpload']>(),
    signedUrl: jest.fn<S3Service['signedUrl']>(),
    deleteMany: jest.fn<S3Service['deleteMany']>(),
  };
  const notifications = {
    songPublished: jest.fn<(artistId: number, songId: string) => Promise<void>>(),
  };
  const embeddings = {
    store: jest.fn<(songId: string) => Promise<void>>(),
    nearest: jest.fn<(query: string, k: number) => Promise<string[]>>(),
  };
  const redis = {
    get: jest.fn<(key: string) => Promise<string | null>>(),
    set: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    del: jest.fn<(key: string) => Promise<number>>(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SongsService,
        {
          provide: PrismaService,
          useValue: { song: songs, like: likes, follow: follows, user: users, playlist: playlists },
        },
        { provide: RedisService, useValue: redis },
        { provide: S3Service, useValue: s3 },
        { provide: SongEmbeddingsService, useValue: embeddings },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    service = module.get(SongsService);
    s3.signUpload.mockImplementation((key) => Promise.resolve(`https://s3/${key}?signed`));
    s3.signedUrl.mockImplementation((key) => Promise.resolve(`https://s3/${key}?read`));
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    redis.del.mockResolvedValue(1);
    embeddings.store.mockResolvedValue();
    embeddings.nearest.mockResolvedValue([]);
    users.findUniqueOrThrow.mockResolvedValue({ premium: false });
    songs.count.mockResolvedValue(0);
    notifications.songPublished.mockResolvedValue();
  });

  it('music without a songId creates the song with its key, then returns the upload url', async () => {
    const result = await service.upload(7, {
      title: 'First light',
      description: 'Intro',
      genres: ['Lo-fi', 'Jazz'],
      contentType: 'audio/mpeg',
      size: MB,
    });
    const musicKey = `songs/7/${result.id}/music`;
    expect(songs.create).toHaveBeenCalledWith({
      data: {
        id: result.id,
        userId: 7,
        title: 'First light',
        description: 'Intro',
        genres: ['Lo-fi', 'Jazz'],
        musicKey,
      },
    });
    expect(result).toEqual({ id: result.id, kind: 'music', url: `https://s3/${musicKey}?signed` });
  });

  it('an image or video with a songId is saved on that song', async () => {
    users.findUniqueOrThrow.mockResolvedValue({ premium: true });
    songs.findFirst.mockResolvedValue({ id: ID });
    const result = await service.upload(7, { songId: ID, contentType: 'video/mp4', size: MB });
    expect(songs.update).toHaveBeenCalledWith({
      where: { id: ID },
      data: { videoKey: `songs/7/${ID}/video` },
    });
    expect(result.kind).toBe('video');
  });

  it("rejects a new song that doesn't start with music, an unknown type, or a file too big for its kind", async () => {
    await expect(
      service.upload(7, { title: 'x', contentType: 'image/png', size: MB }),
    ).rejects.toThrow(
      new BadRequestException('Start a song with its music, then add the image or video'),
    );
    await expect(
      service.upload(7, { title: 'x', contentType: 'application/pdf', size: MB }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.upload(7, { songId: ID, contentType: 'image/png', size: 9 * MB }),
    ).rejects.toThrow(new BadRequestException('Image must be at most 5 MB'));
    expect(songs.create).not.toHaveBeenCalled();
  });

  it("404s when adding to a song that isn't yours", async () => {
    songs.findFirst.mockResolvedValue(null);
    await expect(
      service.upload(8, { songId: ID, contentType: 'image/png', size: MB }),
    ).rejects.toThrow(NotFoundException);
    expect(songs.update).not.toHaveBeenCalled();
  });

  it('lists your songs with a url per file and null for files never added', async () => {
    const createdAt = new Date('2026-11-28');
    songs.findMany.mockResolvedValue([
      {
        id: ID,
        title: 'First light',
        description: null,
        createdAt,
        musicKey: 'm',
        imageKey: 'i',
        videoKey: null,
      },
    ]);
    expect(await service.findMine(7)).toEqual([
      {
        id: ID,
        title: 'First light',
        description: null,
        createdAt,
        musicUrl: 'https://s3/m?read',
        imageUrl: 'https://s3/i?read',
        videoUrl: null,
      },
    ]);
    expect(redis.set).toHaveBeenCalledWith('songs:mine:7', expect.any(String), 'EX', 600);
  });

  it('serves your songs from the cache without touching the db', async () => {
    redis.get.mockResolvedValue(JSON.stringify([{ id: ID, title: 'Cached' }]));
    expect(await service.findMine(7)).toEqual([{ id: ID, title: 'Cached' }]);
    expect(songs.findMany).not.toHaveBeenCalled();
  });

  it('creating, adding a file to or removing a song clears your cached list', async () => {
    await service.upload(7, { title: 'x', contentType: 'audio/mpeg', size: MB });
    songs.findFirst.mockResolvedValue({ id: ID });
    await service.upload(7, { songId: ID, contentType: 'image/png', size: MB });
    expect(redis.del).toHaveBeenCalledTimes(2);
    expect(redis.del).toHaveBeenCalledWith('songs:mine:7');
  });

  it('remove deletes the row first, then every stored file in one S3 call', async () => {
    const keys = { musicKey: 'm', imageKey: 'i', videoKey: null };
    (songs.findFirst as jest.Mock<(args: unknown) => Promise<unknown>>).mockResolvedValue(keys);
    const order: string[] = [];
    songs.delete.mockImplementation(() => Promise.resolve(order.push('db')));
    s3.deleteMany.mockImplementation(() => Promise.resolve(void order.push('s3')));
    expect(await service.remove(7, ID)).toEqual({ message: 'Song deleted' });
    expect(songs.delete).toHaveBeenCalledWith({ where: { id: ID } });
    expect(s3.deleteMany).toHaveBeenCalledWith(['m', 'i']);
    expect(order).toEqual(['db', 's3']);
  });

  it("remove still succeeds when S3 can't delete the files", async () => {
    (songs.findFirst as jest.Mock<(args: unknown) => Promise<unknown>>).mockResolvedValue({
      musicKey: 'm',
      imageKey: null,
      videoKey: null,
    });
    s3.deleteMany.mockRejectedValue(new Error('m: AccessDenied'));
    await expect(service.remove(7, ID)).resolves.toEqual({ message: 'Song deleted' });
  });

  it("remove 404s for a song that isn't yours and touches nothing", async () => {
    songs.findFirst.mockResolvedValue(null);
    await expect(service.remove(8, ID)).rejects.toThrow(NotFoundException);
    expect(songs.delete).not.toHaveBeenCalled();
    expect(s3.deleteMany).not.toHaveBeenCalled();
  });

  it('search marks your own songs, the ones you liked and the artists you follow', async () => {
    const createdAt = new Date('2026-11-28');
    const base = { description: null, genres: [], createdAt, imageKey: null, videoKey: null };
    songs.findMany.mockResolvedValue([
      { ...base, id: 'a', title: 'Night drive', musicKey: 'ma', user: { id: 7, name: 'me' } },
      { ...base, id: 'b', title: 'Night owl', musicKey: 'mb', user: { id: 9, name: 'riya' } },
    ]);
    likes.findMany.mockResolvedValue([{ songId: 'b' }]);
    follows.findMany.mockResolvedValue([{ followingId: 9 }]);
    const result = await service.search(7, 'Night');
    expect(songs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { title: { contains: 'Night', mode: 'insensitive' } } }),
    );
    expect(
      result.map(({ artist, isMine, liked, following }) => ({ artist, isMine, liked, following })),
    ).toEqual([
      { artist: 'me', isMine: true, liked: false, following: false },
      { artist: 'riya', isMine: false, liked: true, following: true },
    ]);
    expect(redis.set).toHaveBeenCalledWith('songs:search:night', expect.any(String), 'EX', 60);
  });

  it('a title match never runs the semantic search', async () => {
    songs.findMany.mockResolvedValue([
      { ...songRow('a', 'Sunset drive'), user: { id: 9, name: 'riya' } },
    ]);
    likes.findMany.mockResolvedValue([]);
    follows.findMany.mockResolvedValue([]);
    await service.search(7, 'sunset');
    expect(embeddings.nearest).not.toHaveBeenCalled();
  });

  it('no title match falls back to the 3 songs closest in meaning, closest first', async () => {
    songs.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { ...songRow('a', 'Golden hour'), user: { id: 9, name: 'riya' } },
      { ...songRow('b', 'Evening sky'), user: { id: 9, name: 'riya' } },
    ]);
    embeddings.nearest.mockResolvedValue(['b', 'a']);
    likes.findMany.mockResolvedValue([]);
    follows.findMany.mockResolvedValue([]);
    const result = await service.search(7, 'best sunset songs');
    expect(embeddings.nearest).toHaveBeenCalledWith('best sunset songs', 3);
    expect(result.map(({ title }) => title)).toEqual(['Evening sky', 'Golden hour']);
    expect(redis.set).toHaveBeenCalledWith(
      'songs:search:best sunset songs',
      expect.any(String),
      'EX',
      60,
    );
  });

  it('if the model fails, search finds nothing instead of erroring', async () => {
    songs.findMany.mockResolvedValue([]);
    embeddings.nearest.mockRejectedValue(new Error('model download failed'));
    likes.findMany.mockResolvedValue([]);
    follows.findMany.mockResolvedValue([]);
    expect(await service.search(7, 'sunset')).toEqual([]);
  });

  it('search serves the shared song list from the cache', async () => {
    redis.get.mockResolvedValue(
      JSON.stringify([{ id: 'b', title: 'Night owl', artist: { id: 9, name: 'riya' } }]),
    );
    likes.findMany.mockResolvedValue([]);
    follows.findMany.mockResolvedValue([]);
    const [song] = await service.search(7, 'night');
    expect(songs.findMany).not.toHaveBeenCalled();
    expect(song).toMatchObject({ artist: 'riya', isMine: false, liked: false });
  });

  it('like toggles: the first call likes, the second unlikes', async () => {
    songs.findUnique.mockResolvedValue({ userId: 9 });
    likes.deleteMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
    expect(await service.toggleLike(7, ID)).toEqual({ liked: true });
    expect(likes.createMany).toHaveBeenCalledWith({
      data: { userId: 7, songId: ID },
      skipDuplicates: true,
    });
    expect(await service.toggleLike(7, ID)).toEqual({ liked: false });
    expect(likes.createMany).toHaveBeenCalledTimes(1);
  });

  it('you can like your own song too, but not one that does not exist', async () => {
    songs.findUnique.mockResolvedValueOnce({ userId: 7 }).mockResolvedValueOnce(null);
    likes.deleteMany.mockResolvedValue({ count: 0 });
    expect(await service.toggleLike(7, ID)).toEqual({ liked: true });
    await expect(service.toggleLike(7, ID)).rejects.toThrow(NotFoundException);
  });

  it("a profile's songs: their own plus the ones they liked, credited to each artist", async () => {
    const base = {
      description: null,
      genres: [],
      createdAt: new Date(),
      imageKey: null,
      videoKey: null,
    };
    users.findUnique.mockResolvedValue({ id: 9 });
    songs.findMany.mockResolvedValue([{ ...base, id: 'own', title: 'Mine', musicKey: 'm1' }]);
    (likes.findMany as jest.Mock<(args: unknown) => Promise<unknown>>).mockResolvedValue([
      {
        createdAt: new Date('2026-11-30'),
        song: { ...base, id: 'fav', title: 'Theirs', musicKey: 'm2', user: { name: 'amit' } },
      },
    ]);
    const { songs: own, liked } = await service.findByUser('riya');
    expect(own.map(({ id }) => id)).toEqual(['own']);
    expect(liked).toEqual([
      expect.objectContaining({ id: 'fav', artist: 'amit', addedAt: new Date('2026-11-30') }),
    ]);
    expect(redis.set).toHaveBeenCalledWith('songs:liked:9', expect.any(String), 'EX', 600);
  });

  it('liking or unliking clears your cached liked songs', async () => {
    songs.findUnique.mockResolvedValue({ userId: 9 });
    likes.deleteMany.mockResolvedValue({ count: 0 });
    await service.toggleLike(7, ID);
    expect(redis.del).toHaveBeenCalledWith('songs:liked:7');
  });

  it('one song comes back with fresh urls and its artist, or a 404', async () => {
    (songs.findUnique as jest.Mock<(args: unknown) => Promise<unknown>>)
      .mockResolvedValueOnce({
        id: ID,
        title: 'Runaway',
        description: null,
        genres: [],
        createdAt: new Date(),
        musicKey: 'm',
        imageKey: null,
        videoKey: null,
        user: { name: 'aurora' },
      })
      .mockResolvedValueOnce(null);
    expect(await service.findOne(ID)).toMatchObject({
      id: ID,
      artist: 'aurora',
      musicUrl: 'https://s3/m?read',
      imageUrl: null,
    });
    await expect(service.findOne(ID)).rejects.toThrow(NotFoundException);
  });

  it('a listen adds its seconds to the song, and to the playlist only if the song is in it', async () => {
    songs.updateMany.mockResolvedValue({ count: 1 });
    const playlistId = '1b2c3d4e-6a3b-4c1e-9f2a-7f6c2d0e5f60';
    expect(await service.recordListen(ID, { seconds: 60, playlistId })).toEqual({
      message: 'Listen recorded',
    });
    const data = { listenSeconds: { increment: 60 } };
    expect(songs.updateMany).toHaveBeenCalledWith({ where: { id: ID }, data });
    expect(playlists.updateMany).toHaveBeenCalledWith({
      where: { id: playlistId, songs: { some: { songId: ID } } },
      data,
    });
  });

  it('a listen outside a playlist only counts for the song, and an unknown song 404s', async () => {
    songs.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await service.recordListen(ID, { seconds: 40 });
    expect(playlists.updateMany).not.toHaveBeenCalled();
    await expect(service.recordListen(ID, { seconds: 40 })).rejects.toThrow(NotFoundException);
  });

  it('a new song gets its embedding in the background', async () => {
    await service.upload(7, { title: 'First light', contentType: 'audio/mpeg', size: MB });
    const { id } = songs.create.mock.calls[0][0].data as { id: string };
    expect(embeddings.store).toHaveBeenCalledWith(id);
  });

  it('a failed embedding does not fail the upload', async () => {
    embeddings.store.mockRejectedValue(new Error('model download failed'));
    await expect(
      service.upload(7, { title: 'First light', contentType: 'audio/mpeg', size: MB }),
    ).resolves.toMatchObject({ kind: 'music' });
  });

  it('publishing releases the song once and tells the followers', async () => {
    songs.updateMany.mockResolvedValue({ count: 1 });
    expect(await service.publish(7, ID)).toEqual({ message: 'Song published' });
    expect(songs.updateMany).toHaveBeenCalledWith({
      where: { id: ID, userId: 7, publishedAt: null },
      data: { publishedAt: expect.any(Date) },
    });
    expect(notifications.songPublished).toHaveBeenCalledWith(7, ID);
  });

  it('publishing again does not notify twice', async () => {
    songs.updateMany.mockResolvedValue({ count: 0 });
    songs.findFirst.mockResolvedValue({ id: ID });
    expect(await service.publish(7, ID)).toEqual({ message: 'Song already published' });
    expect(notifications.songPublished).not.toHaveBeenCalled();
  });

  it("cannot publish a song that isn't yours or doesn't exist", async () => {
    songs.updateMany.mockResolvedValue({ count: 0 });
    songs.findFirst.mockResolvedValue(null);
    await expect(service.publish(7, ID)).rejects.toThrow(NotFoundException);
  });

  it('a failed notification does not fail the publish', async () => {
    songs.updateMany.mockResolvedValue({ count: 1 });
    notifications.songPublished.mockRejectedValue(new Error('db busy'));
    await expect(service.publish(7, ID)).resolves.toEqual({ message: 'Song published' });
  });

  it('a free account can have 5 songs: the 6th is refused before any upload url is made', async () => {
    songs.count.mockResolvedValue(5);
    await expect(
      service.upload(7, { title: 'Sixth', contentType: 'audio/mpeg', size: MB }),
    ).rejects.toThrow(ForbiddenException);
    expect(s3.signUpload).not.toHaveBeenCalled();
    expect(songs.create).not.toHaveBeenCalled();
  });

  it('a free account at the limit can still add artwork to an existing song', async () => {
    songs.count.mockResolvedValue(5);
    songs.findFirst.mockResolvedValue({ id: ID });
    const result = await service.upload(7, { songId: ID, contentType: 'image/png', size: MB });
    expect(result.kind).toBe('image');
  });

  it('videos are Premium only', async () => {
    await expect(
      service.upload(7, { songId: ID, contentType: 'video/mp4', size: MB }),
    ).rejects.toThrow('Videos are a Premium feature');
    expect(s3.signUpload).not.toHaveBeenCalled();
  });

  it('Premium has no song limit', async () => {
    users.findUniqueOrThrow.mockResolvedValue({ premium: true });
    songs.count.mockResolvedValue(50);
    const result = await service.upload(7, {
      title: 'Number 51',
      contentType: 'audio/mpeg',
      size: MB,
    });
    expect(result.kind).toBe('music');
    expect(songs.count).not.toHaveBeenCalled();
  });
});
