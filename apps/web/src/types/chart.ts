import type { PlaylistSummary } from './playlist';
import type { Person } from './profile';
import type { Song } from './song';

export interface ChartSong extends Song {
  artist: string;
  likes: number;
  listenSeconds: number;
}

export interface ChartArtist extends Person {
  followers: number;
}

// What each chart lists: songs and genre are songs, the other two their own cards
export interface ChartItems {
  songs: ChartSong;
  genre: ChartSong;
  playlists: PlaylistSummary;
  artists: ChartArtist;
}

export type ChartName = keyof ChartItems;

export type ChartItem = ChartItems[ChartName];

// GET /api/charts/<name>?page=. nextPage is null on the last page; only the genre chart has genre
export interface ChartPage {
  items: ChartItem[];
  nextPage: number | null;
  genre?: string | null;
}

// POST /api/songs/:id/listen
export interface ListenPayload {
  songId: string;
  seconds: number;
  playlistId: string | null;
}
