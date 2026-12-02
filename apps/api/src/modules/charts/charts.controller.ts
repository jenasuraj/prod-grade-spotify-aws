import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { ChartsService } from './charts.service.js';
import { ChartPageDto } from './dto/chart-page.dto.js';

// Every chart answers { items, nextPage }; nextPage is null on the last page
@Controller('charts')
@UseGuards(AuthGuard)
export class ChartsController {
  constructor(private readonly charts: ChartsService) {}

  @Get('songs')
  songs(@Query() { page }: ChartPageDto) {
    return this.charts.topSongs(page);
  }

  // Also answers which genre it is
  @Get('genre')
  genre(@Query() { page }: ChartPageDto) {
    return this.charts.topGenre(page);
  }

  @Get('playlists')
  playlists(@Query() { page }: ChartPageDto) {
    return this.charts.topPlaylists(page);
  }

  @Get('artists')
  artists(@Query() { page }: ChartPageDto) {
    return this.charts.topArtists(page);
  }
}
