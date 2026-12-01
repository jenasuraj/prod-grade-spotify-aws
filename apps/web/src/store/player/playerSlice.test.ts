import { makeStore } from '../index';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { songPlayed } from './playerSlice';

const song = {
  id: 'a',
  title: 'Runaway',
  description: null,
  genres: [],
  createdAt: '2026-11-28T00:00:00.000Z',
  musicUrl: 'https://s3/m',
  imageUrl: null,
  videoUrl: null,
};

describe('player', () => {
  it('logging out clears the playing song, even if the logout request fails', () => {
    const store = makeStore();
    store.dispatch(songPlayed(song));
    store.dispatch(logoutUser.fulfilled(undefined, 'id'));
    expect(store.getState().player.current).toBeNull();
    store.dispatch(songPlayed(song));
    store.dispatch(logoutUser.rejected(null, 'id'));
    expect(store.getState().player.current).toBeNull();
  });

  it('an expired session clears it too', () => {
    const store = makeStore();
    store.dispatch(songPlayed(song));
    store.dispatch(sessionExpired());
    expect(store.getState().player.current).toBeNull();
  });
});
