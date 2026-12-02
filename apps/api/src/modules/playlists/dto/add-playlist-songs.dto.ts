import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

// POST /api/playlists/:id/songs, added in this order after the playlist's last song
export class AddPlaylistSongsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  songIds: string[];
}
