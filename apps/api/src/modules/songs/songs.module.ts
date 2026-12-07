import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SongEmbeddingsService } from './song-embeddings.service.js';
import { SongsController } from './songs.controller.js';
import { SongsService } from './songs.service.js';



@Module({
  imports: [AuthModule],
  controllers: [SongsController],
  providers: [SongsService, SongEmbeddingsService],
  exports: [SongsService],
})
export class SongsModule {}