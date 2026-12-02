import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, type AuthUser } from '../auth/auth.guard.js';
import { SearchSongsDto } from '../songs/dto/search-songs.dto.js';
import { SearchService } from './search.service.js';

type AuthRequest = Request & { user: AuthUser };

// GET /api/search?q=: one search box for songs, artists and playlists
@Controller('search')
@UseGuards(AuthGuard)
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  find(@Req() req: AuthRequest, @Query() { q }: SearchSongsDto) {
    return this.search.find(req.user.id, q);
  }
}
