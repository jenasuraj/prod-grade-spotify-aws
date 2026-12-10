import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { NotificationsResponse } from '../../types/notification';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

export const fetchNotifications = thunk(
  'notifications/fetch',
  async (_: void, { rejectWithValue }) => {
    try {
      const { data } = await api.get<NotificationsResponse>('/notifications');
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

export const markNotificationsRead = thunk(
  'notifications/markRead',
  async (_: void, { rejectWithValue }) => {
    try {
      await api.patch('/notifications/read');
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
