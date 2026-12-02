import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { Playlist, PlaylistSummary } from '../../types/playlist';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import {
  addPlaylistSongs,
  createPlaylist,
  fetchMyPlaylists,
  fetchPlaylist,
  likePlaylist,
} from './playlistsThunks';

interface PlaylistsState {
  mine: PlaylistSummary[];
  current: Playlist | null; // the one open in the middle panel
  loading: boolean;
  creating: boolean;
  error: string;
}

const initialState: PlaylistsState = {
  mine: [],
  current: null,
  loading: false,
  creating: false,
  error: '',
};

const playlistsSlice = createSlice({
  name: 'playlists',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyPlaylists.fulfilled, (state, { payload }) => {
        state.mine = payload;
      })
      .addCase(fetchPlaylist.pending, (state) => {
        state.current = null;
        state.loading = true;
        state.error = '';
      })
      .addCase(fetchPlaylist.fulfilled, (state, { payload }) => {
        state.current = payload;
        state.loading = false;
      })
      .addCase(fetchPlaylist.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? 'Something went wrong';
      })
      .addCase(likePlaylist.fulfilled, (state, { payload }) => {
        if (state.current?.id === payload.id) state.current.liked = payload.liked;
      })
      .addCase(addPlaylistSongs.pending, (state) => {
        state.error = '';
      })
      .addCase(addPlaylistSongs.fulfilled, (state, { payload }) => {
        if (state.current?.id === payload.id) state.current = payload;
      })
      .addCase(addPlaylistSongs.rejected, (state, { payload }) => {
        state.error = payload ?? 'Something went wrong';
      })
      .addCase(createPlaylist.pending, (state) => {
        state.creating = true;
        state.error = '';
      })
      .addCase(createPlaylist.fulfilled, (state, { payload }) => {
        state.current = payload;
        state.creating = false;
      })
      .addCase(createPlaylist.rejected, (state, { payload }) => {
        state.creating = false;
        state.error = payload ?? 'Something went wrong';
      })
      // The next person to log in must not see these
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export default playlistsSlice.reducer;
