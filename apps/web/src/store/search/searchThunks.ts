import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { SearchResponse } from '../../types/search';
import type { SearchSong } from '../../types/song';
import { getErrorMessage } from '../../utils/helpers';
import { fetchFollowing, fetchLikedSongs } from '../library/libraryThunks';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

// encodeURIComponent sends spaces as %20 (axios params would send them as +)
// The navbar search: songs, artists and playlists at once
export const searchAll = thunk('search/all', async (q: string, { rejectWithValue }) => {
  try {
    const { data } = await api.get<SearchResponse>(`/search?q=${encodeURIComponent(q)}`);
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// Songs only, for picking songs to put in a playlist
export const searchSongs = thunk('search/songs', async (q: string, { rejectWithValue }) => {
  try {
    const { data } = await api.get<SearchSong[]>(`/songs/search?q=${encodeURIComponent(q)}`);
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// Toggles on the server; the answer says where it landed
export const likeSong = thunk('search/like', async (id: string, { dispatch, rejectWithValue }) => {
  try {
    const { data } = await api.post<{ liked: boolean }>(`/songs/${id}/like`);
    // Keeps Liked Songs in the sidebar in step
    void dispatch(fetchLikedSongs());
    return { id, liked: data.liked };
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

export const followArtist = thunk(
  'search/follow',
  async (name: string, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await api.post<{ following: boolean }>(`/profile/${name}/follow`);
      // Keeps the home page's followed artists in step
      void dispatch(fetchFollowing());
      return { name, following: data.following };
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
