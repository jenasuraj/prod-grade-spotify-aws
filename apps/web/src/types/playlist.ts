import type { TrackSong } from './song';

// One tile of the cover collage; no image falls back to the song's gradient
export interface PlaylistCover {
  id: string;
  imageUrl: string | null;
}

// GET /api/playlists, GET /api/profile/:name/playlists
export interface PlaylistSummary {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  owner: string;
  songCount: number;
  covers: PlaylistCover[];
}

// GET /api/playlists/:id
export interface Playlist extends PlaylistSummary {
  songs: TrackSong[];
  liked: boolean;
}

export interface CreatePlaylistPayload {
  name: string;
  description: string;
  songIds: string[];
}

export interface AddPlaylistSongsPayload {
  id: string;
  songIds: string[];
}
