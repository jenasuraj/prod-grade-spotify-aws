import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import type { ProfileResponse } from '../../types/profile';
import type { NowPlaying, SavedPlayer } from '../../types/song';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { fetchArtist, playSharedSong, restoreSong } from './playerThunks';

interface PlayerState {
  current: NowPlaying | null;
  queue: NowPlaying[] | null; // the list it was played from, for previous/next
  playlistId: string | null; // set when that list is a playlist, so it gets the listening time too
  loop: boolean; // repeat the current song; stays on when the song changes
  startAt: number; // seconds; set when a saved song is restored after a reload
  autoPlay: boolean; // false for a restored song: the browser won't play without a click anyway
  artist: ProfileResponse | null;
}

const initialState: PlayerState = {
  current: null,
  queue: null,
  playlistId: null,
  loop: false,
  startAt: 0,
  autoPlay: true,
  artist: null,
};

const startFresh = (state: PlayerState) => {
  state.startAt = 0;
  state.autoPlay = true;
};

const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    songPlayed: (state, { payload }: PayloadAction<NowPlaying>) => {
      state.current = payload;
      state.queue = null;
      state.playlistId = null;
      startFresh(state);
    },
    // Playing from a playlist or Liked Songs keeps a copy of the list, so it survives leaving the page
    queuePlayed: (
      state,
      { payload }: PayloadAction<{ songs: NowPlaying[]; index: number; playlistId?: string }>,
    ) => {
      state.current = payload.songs[payload.index];
      state.queue = payload.songs;
      state.playlistId = payload.playlistId ?? null;
      startFresh(state);
    },
    playerClosed: () => initialState,
    loopToggled: (state) => {
      state.loop = !state.loop;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(playSharedSong.fulfilled, (state, { payload }) => {
        state.current = payload;
        state.queue = null;
        state.playlistId = null;
        startFresh(state);
      })
      // A shared song opened on the same page load wins over the one saved from last time
      .addCase(restoreSong.fulfilled, (state, { payload, meta }) => {
        if (state.current) return;
        const { position, loop }: SavedPlayer = meta.arg;
        state.current = payload;
        state.queue = null;
        state.playlistId = null;
        state.loop = loop;
        state.startAt = position;
        state.autoPlay = false;
      })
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
