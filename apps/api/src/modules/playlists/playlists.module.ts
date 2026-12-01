import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SongsModule } from '../songs/songs.module.js';
import { PlaylistsController } from './playlists.controller.js';
import { PlaylistsService } from './playlists.service.js';

@Module({
  imports: [AuthModule, SongsModule],
  controllers: [PlaylistsController],
  providers: [PlaylistsService],
  exports: [PlaylistsService],
})
export class PlaylistsModule {}
