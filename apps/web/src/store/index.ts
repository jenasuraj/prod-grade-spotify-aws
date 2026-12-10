import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import authReducer from './auth/authSlice';
import chartsReducer from './charts/chartsSlice';
import healthReducer from './health/healthSlice';
import libraryReducer from './library/librarySlice';
import notificationsReducer from './notifications/notificationsSlice';
import paymentsReducer from './payments/paymentsSlice';
import playerReducer from './player/playerSlice';
import playlistsReducer from './playlists/playlistsSlice';
import profileReducer from './profile/profileSlice';
import searchReducer from './search/searchSlice';
import songsReducer from './songs/songsSlice';

export const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      charts: chartsReducer,
      health: healthReducer,
      library: libraryReducer,
      notifications: notificationsReducer,
      payments: paymentsReducer,
      player: playerReducer,
      playlists: playlistsReducer,
      profile: profileReducer,
      search: searchReducer,
      songs: songsReducer,
    },
  });

export const store = makeStore();

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
