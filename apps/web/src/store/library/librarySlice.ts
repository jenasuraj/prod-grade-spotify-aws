import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { Person } from '../../types/profile';
import type { LikedSong } from '../../types/song';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { fetchFollowing, fetchLikedSongs } from './libraryThunks';

interface LibraryState {
  liked: LikedSong[];
  following: Person[] | null; // null until loaded
  loading: boolean;
  error: string;
}

const initialState: LibraryState = { liked: [], following: null, loading: false, error: '' };

const librarySlice = createSlice({
  name: 'library',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLikedSongs.pending, (state) => {
        state.loading = true;
        state.error = '';
      })
      .addCase(fetchLikedSongs.fulfilled, (state, { payload }) => {
        state.liked = payload;
        state.loading = false;
      })
      .addCase(fetchLikedSongs.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? 'Something went wrong';
      })
      .addCase(fetchFollowing.fulfilled, (state, { payload }) => {
        state.following = payload;
      })
      // The next person to log in must not see these
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export default librarySlice.reducer;
