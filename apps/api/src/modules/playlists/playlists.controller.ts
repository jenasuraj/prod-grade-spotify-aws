import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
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
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.playlists.findOne(id);
  }
}
