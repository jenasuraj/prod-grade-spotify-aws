import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { ProfileResponse } from '../../types/profile';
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
