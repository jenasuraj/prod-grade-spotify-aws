import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { ProfileResponse } from '../../types/profile';
import type { ListenPayload } from '../../types/chart';
import type { NowPlaying, SavedPlayer } from '../../types/song';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

// The playing song's artist, for their picture in the now playing panel
export const fetchArtist = thunk('player/artist', async (name: string, { rejectWithValue }) => {
  try {
    const { data } = await api.get<ProfileResponse>(`/profile/${name}`);
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// A song from a shared link or a notification, with fresh play urls
export const playSharedSong = thunk('player/shared', async (id: string, { rejectWithValue }) => {
  try {
    const { data } = await api.get<NowPlaying>(`/songs/${id}`);
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// The saved urls may have expired (they last 1h), so the song is fetched fresh before it's shown
export const restoreSong = thunk(
  'player/restore',
  async ({ id }: SavedPlayer, { rejectWithValue }) => {
    try {
      const { data } = await api.get<NowPlaying>(`/songs/${id}`);
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

// Listening time for the charts. Nothing waits on it, and a lost minute isn't worth an error
export const recordListen = thunk(
  'player/listen',
  async ({ songId, seconds, playlistId }: ListenPayload, { rejectWithValue }) => {
    try {
      // undefined leaves playlistId out of the body
      const body = { seconds, playlistId: playlistId ?? undefined };
      const { data } = await api.post<{ message: string }>(`/songs/${songId}/listen`, body);
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
