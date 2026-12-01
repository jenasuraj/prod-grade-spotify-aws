import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import type { ProfileResponse } from '../../types/profile';
import type { NowPlaying } from '../../types/song';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { fetchArtist } from './playerThunks';

interface PlayerState {
  current: NowPlaying | null;
  queue: NowPlaying[] | null; // the list it was played from, for previous/next
  loop: boolean; // repeat the current song; stays on when the song changes
  artist: ProfileResponse | null;
}

const initialState: PlayerState = { current: null, queue: null, loop: false, artist: null };

const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    songPlayed: (state, { payload }: PayloadAction<NowPlaying>) => {
      state.current = payload;
      state.queue = null;
    },
    // Playing from a playlist or Liked Songs keeps a copy of the list, so it survives leaving the page
    queuePlayed: (state, { payload }: PayloadAction<{ songs: NowPlaying[]; index: number }>) => {
      state.current = payload.songs[payload.index];
      state.queue = payload.songs;
    },
    playerClosed: () => initialState,
    loopToggled: (state) => {
      state.loop = !state.loop;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchArtist.pending, (state) => {
        state.artist = null;
      })
      // A slow answer for the previous song's artist is ignored
      .addCase(fetchArtist.fulfilled, (state, { payload }) => {
        if (payload.name === state.current?.artist) state.artist = payload;
      })
      // Signing out (or the session running out) stops the music and hides the player
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export const { songPlayed, queuePlayed, playerClosed, loopToggled } = playerSlice.actions;
export default playerSlice.reducer;
