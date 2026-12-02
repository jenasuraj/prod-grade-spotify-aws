import type { ChartArtist } from './chart';
import type { PlaylistSummary } from './playlist';
import type { SearchSong } from './song';

// What a search row is: its tag, and where clicking it goes
export type SearchKind = 'Song' | 'Artist' | 'Playlist';

// GET /api/search?q=
export interface SearchResponse {
  songs: SearchSong[];
  artists: ChartArtist[];
  playlists: PlaylistSummary[];
}
