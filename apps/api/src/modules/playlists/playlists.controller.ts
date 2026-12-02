import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
import { AddPlaylistSongsDto } from './dto/add-playlist-songs.dto.js';
import { CreatePlaylistDto } from './dto/create-playlist.dto.js';
import { PlaylistsService } from './playlists.service.js';

type AuthRequest = Request & { user: AuthUser };

@Controller('playlists')
@UseGuards(AuthGuard)
export class PlaylistsController {
  constructor(private readonly playlists: PlaylistsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreatePlaylistDto) {
    return this.playlists.create(req.user.id, dto);
  }

  @Get()
  findMine(@Req() req: AuthRequest) {
    return this.playlists.findMine(req.user.id);
  }

  // Any logged-in user can open a playlist, e.g. from someone's profile
  @Get(':id')
  findOne(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.playlists.findOne(id, req.user.id);
  }

  // Only the playlist's owner can add to it
  @Post(':id/songs')
  @HttpCode(HttpStatus.OK)
  addSongs(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddPlaylistSongsDto,
  ) {
    return this.playlists.addSongs(req.user.id, id, dto);
  }

  // Toggles: likes the playlist, or unlikes it if you already do
  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  like(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.playlists.toggleLike(req.user.id, id);
  }
}
