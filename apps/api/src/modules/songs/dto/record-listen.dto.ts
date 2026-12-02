import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

// POST /api/songs/:id/listen
export class RecordListenDto {
  // The player sends at most a minute at a time; the cap stops one call from topping the charts
  @IsInt()
  @Min(1)
  @Max(90)
  seconds: number;

  // Set when the song was played from a playlist, so the playlist gets the time too
  @IsOptional()
  @IsUUID()
  playlistId?: string;
}
