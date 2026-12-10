import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import type { AppNotification } from '../../types/notification';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { fetchNotifications, markNotificationsRead } from './notificationsThunks';

interface NotificationsState {
  items: AppNotification[];
  unread: number;
  error: string;
}

const initialState: NotificationsState = { items: [], unread: 0, error: '' };

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    // Pushed live by the server; a reconnect's catch-up fetch may already have it
    notificationReceived: (state, { payload }: PayloadAction<AppNotification>) => {
      if (state.items.some(({ id }) => id === payload.id)) return;
      state.items.unshift(payload);
      state.unread += 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.fulfilled, (state, { payload }) => {
        state.items = payload.items;
        state.unread = payload.unread;
        state.error = '';
      })
      .addCase(fetchNotifications.rejected, (state, { payload }) => {
        state.error = payload ?? 'Something went wrong';
      })
      // Cleared right away; the request only has to catch up
      .addCase(markNotificationsRead.pending, (state) => {
        state.unread = 0;
        for (const item of state.items) item.read = true;
      })
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export const { notificationReceived } = notificationsSlice.actions;
export default notificationsSlice.reducer;
