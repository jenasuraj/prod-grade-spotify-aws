import { Injectable } from '@nestjs/common';
import { RedisService } from '../../infra/redis/redis.service.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { ProfileService } from '../profile/profile.service.js';
import { SongsService } from '../songs/songs.service.js';

type Shared = {
  artists: Awaited<ReturnType<ProfileService['search']>>;
  playlists: Awaited<ReturnType<PlaylistsService['search']>>;
};

const sharedKey = (q: string) => `search:${q.toLowerCase()}`;

@Injectable()
export class SearchService {
  constructor(
    private readonly redis: RedisService,
    private readonly songs: SongsService,
    private readonly playlists: PlaylistsService,
    private readonly profiles: ProfileService,
  ) {}

  /** Songs (with your like and follow state), artists and playlists matching q */
  async find(userId: number, q: string) {
    const [songs, shared] = await Promise.all([this.songs.search(userId, q), this.findShared(q)]);
    return { songs, ...shared };
  }

  // Artists and playlists look the same to everyone: one cached copy per term, 1 min like song search
  private async findShared(q: string) {
    const cached = await this.redis.get(sharedKey(q)).catch(() => null);
    if (cached) return JSON.parse(cached) as Shared;
    const [artists, playlists] = await Promise.all([
      this.profiles.search(q),
      this.playlists.search(q),
    ]);
    const data: Shared = { artists, playlists };
    await this.redis.set(sharedKey(q), JSON.stringify(data), 'EX', 60).catch(() => null);
    return data;
  }
}
