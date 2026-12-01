import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { CreatePlaylistPayload, Playlist, PlaylistSummary } from '../../types/playlist';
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
