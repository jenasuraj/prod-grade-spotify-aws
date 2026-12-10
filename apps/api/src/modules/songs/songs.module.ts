import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SongEmbeddingsService } from './song-embeddings.service.js';
import { SongsController } from './songs.controller.js';
import { SongsService } from './songs.service.js';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [SongsController],
  providers: [SongsService, SongEmbeddingsService],
  exports: [SongsService],
})
export class SongsModule {}
