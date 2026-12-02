import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlaylistsModule } from '../playlists/playlists.module.js';
import { SongsModule } from '../songs/songs.module.js';
import { ChartsController } from './charts.controller.js';
import { ChartsService } from './charts.service.js';

@Module({
  imports: [AuthModule, PlaylistsModule, SongsModule],
  controllers: [ChartsController],
  providers: [ChartsService],
})
export class ChartsModule {}
