import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlaylistsModule } from '../playlists/playlists.module.js';
import { ProfileModule } from '../profile/profile.module.js';
import { SongsModule } from '../songs/songs.module.js';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';

@Module({
  imports: [AuthModule, PlaylistsModule, ProfileModule, SongsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
