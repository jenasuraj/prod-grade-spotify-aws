import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type {
  AddPlaylistSongsPayload,
  CreatePlaylistPayload,
  Playlist,
  PlaylistSummary,
} from '../../types/playlist';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

// Yours, for the sidebar
export const fetchMyPlaylists = thunk('playlists/mine', async (_: void, { rejectWithValue }) => {
  try {
    const { data } = await api.get<PlaylistSummary[]>('/playlists');
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

export const fetchPlaylist = thunk('playlists/one', async (id: string, { rejectWithValue }) => {
  try {
    const { data } = await api.get<Playlist>(`/playlists/${id}`);
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// Resolves with the new playlist, so the page can open it
export const createPlaylist = thunk(
  'playlists/create',
  async (payload: CreatePlaylistPayload, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await api.post<Playlist>('/playlists', payload);
      void dispatch(fetchMyPlaylists());
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

// Toggles on the server; the answer says where it landed
export const likePlaylist = thunk('playlists/like', async (id: string, { rejectWithValue }) => {
  try {
    const { data } = await api.post<{ liked: boolean }>(`/playlists/${id}/like`);
    return { id, liked: data.liked };
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// Only works on your own playlists; the server checks that too
export const addPlaylistSongs = thunk(
  'playlists/addSongs',
  async ({ id, songIds }: AddPlaylistSongsPayload, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await api.post<Playlist>(`/playlists/${id}/songs`, { songIds });
      // The sidebar shows its song count and cover
      void dispatch(fetchMyPlaylists());
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
