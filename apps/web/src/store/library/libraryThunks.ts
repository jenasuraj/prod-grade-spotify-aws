import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { FollowsResponse } from '../../types/profile';
import type { LikedSong } from '../../types/song';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

export const fetchLikedSongs = thunk('library/liked', async (_: void, { rejectWithValue }) => {
  try {
    const { data } = await api.get<LikedSong[]>('/songs/liked');
    return data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err));
  }
});

// The people you follow, for the home page
export const fetchFollowing = thunk(
  'library/following',
  async (_: void, { getState, rejectWithValue }) => {
    try {
      const name = getState().auth.user?.name ?? '';
      const { data } = await api.get<FollowsResponse>(`/profile/${name}/follows`);
      return data.following;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
