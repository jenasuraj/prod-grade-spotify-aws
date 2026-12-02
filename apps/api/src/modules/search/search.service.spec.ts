import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from '../../infra/redis/redis.service.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { ProfileService } from '../profile/profile.service.js';
import { SongsService } from '../songs/songs.service.js';
import { SearchService } from './search.service.js';

describe('SearchService', () => {
  let service: SearchService;
  const redis = {
    get: jest.fn<(key: string) => Promise<string | null>>(),
    set: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  };
  const songs = { search: jest.fn<(userId: number, q: string) => Promise<unknown[]>>() };
  const playlists = { search: jest.fn<(q: string) => Promise<unknown[]>>() };
  const profiles = { search: jest.fn<(q: string) => Promise<unknown[]>>() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        { provide: RedisService, useValue: redis },
        { provide: SongsService, useValue: songs },
        { provide: PlaylistsService, useValue: playlists },
        { provide: ProfileService, useValue: profiles },
      ],
    }).compile();
    service = module.get(SearchService);
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    songs.search.mockResolvedValue([{ id: 's' }]);
    playlists.search.mockResolvedValue([{ id: 'p' }]);
    profiles.search.mockResolvedValue([{ name: 'riya' }]);
  });

  it('answers songs, artists and playlists in one go, caching the parts everyone shares', async () => {
    expect(await service.find(7, 'Night')).toEqual({
      songs: [{ id: 's' }],
      artists: [{ name: 'riya' }],
      playlists: [{ id: 'p' }],
    });
    expect(songs.search).toHaveBeenCalledWith(7, 'Night');
    expect(redis.set).toHaveBeenCalledWith(
      'search:night',
      JSON.stringify({ artists: [{ name: 'riya' }], playlists: [{ id: 'p' }] }),
      'EX',
      60,
    );
  });

  it('serves cached artists and playlists, but still searches songs for your like state', async () => {
    redis.get.mockResolvedValue(JSON.stringify({ artists: [], playlists: [] }));
    expect(await service.find(7, 'night')).toEqual({
      songs: [{ id: 's' }],
      artists: [],
      playlists: [],
    });
    expect(profiles.search).not.toHaveBeenCalled();
    expect(songs.search).toHaveBeenCalled();
  });
});
