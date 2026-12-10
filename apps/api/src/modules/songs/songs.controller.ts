import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
import { RecordListenDto } from './dto/record-listen.dto.js';
import { SearchSongsDto } from './dto/search-songs.dto.js';
import { UploadSongFileDto } from './dto/upload-song-file.dto.js';
import { SongsService } from './songs.service.js';

type AuthRequest = Request & { user: AuthUser };

@Controller('songs')
@UseGuards(AuthGuard)
export class SongsController {
  constructor(private readonly songs: SongsService) {}

  // One endpoint for every file: music starts a song, an image or video (with songId) joins it.
  // Returns a 15 min url; the browser then PUTs the file straight to S3
  @Post()
  upload(@Req() req: AuthRequest, @Body() dto: UploadSongFileDto) {
    return this.songs.upload(req.user.id, dto);
  }

  @Get()
  findMine(@Req() req: AuthRequest) {
    return this.songs.findMine(req.user.id);
  }

  @Get('liked')
  findLiked(@Req() req: AuthRequest) {
    return this.songs.findLiked(req.user.id);
  }

  @Get('search')
  search(@Req() req: AuthRequest, @Query() { q }: SearchSongsDto) {
    return this.songs.search(req.user.id, q);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.songs.findOne(id);
  }

  // Toggles: likes the song, or unlikes it if you already do
  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  like(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.songs.toggleLike(req.user.id, id);
  }

  // Called once the music has reached storage: releases the song and notifies followers
  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  publish(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.songs.publish(req.user.id, id);
  }

  // The player sends the seconds it played, a minute at a time
  @Post(':id/listen')
  @HttpCode(HttpStatus.OK)
  listen(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordListenDto) {
    return this.songs.recordListen(id, dto);
  }

  // Removes the song and its music, image and video from storage
  @Delete(':id')
  remove(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.songs.remove(req.user.id, id);
  }
}
