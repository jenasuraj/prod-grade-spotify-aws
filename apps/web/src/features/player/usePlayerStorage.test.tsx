import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { validateSession } from '../../store/auth/authThunks';
import { songPlayed } from '../../store/player/playerSlice';
import type { ValidateResponse } from '../../types/auth';
import NowPlayingBar from './NowPlayingBar';
import { PLAYER_KEY } from './usePlayerStorage';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode; Link is all we need
jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const signedIn: ValidateResponse = {
  authenticated: true,
  user: { id: 1, name: 'suraj', email: 'suraj@example.com', premium: false },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
};

const song = (id: string) => ({
  id,
  title: `Song ${id}`,
  description: null,
  genres: [],
  createdAt: '2026-11-28T00:00:00.000Z',
  musicUrl: `https://s3/${id}?fresh`,
  imageUrl: null,
  videoUrl: null,
  artist: 'riya',
});

const saved = () => JSON.parse(localStorage.getItem(PLAYER_KEY) ?? 'null') as unknown;

const renderBar = (session: ValidateResponse) => {
  const store = makeStore();
  store.dispatch(validateSession.pending('id'));
  render(
    <Provider store={store}>
      <NowPlayingBar />
    </Provider>,
  );
  act(() => void store.dispatch(validateSession.fulfilled(session, 'id')));
  return store;
};

describe('the player across reloads', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('brings the saved song back paused, with fresh urls, at the saved time', async () => {
    localStorage.setItem(PLAYER_KEY, JSON.stringify({ id: 'a', position: 42, loop: true }));
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: song('a') });
    renderBar(signedIn);
    expect(await screen.findByText('Song a')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/songs/a');
    const audio = document.querySelector('audio')!;
    expect(audio).toHaveAttribute('src', 'https://s3/a?fresh');
    expect(audio.autoplay).toBe(false);
    expect(audio.loop).toBe(true);
    Object.defineProperty(audio, 'duration', { value: 200 });
    fireEvent.loadedMetadata(audio);
    expect(audio.currentTime).toBe(42);
    expect(saved()).toEqual({ id: 'a', position: 42, loop: true });
  });

  it('a new song replaces the key, pausing saves the time, and closing removes the key', async () => {
    const store = renderBar(signedIn);
    act(() => void store.dispatch(songPlayed(song('a'))));
    act(() => void store.dispatch(songPlayed(song('b'))));
    expect(saved()).toEqual({ id: 'b', position: 0, loop: false });
    const audio = document.querySelector('audio')!;
    audio.currentTime = 73;
    fireEvent.pause(audio);
    expect(saved()).toEqual({ id: 'b', position: 73, loop: false });
    await userEvent.click(screen.getByRole('button', { name: 'Close player' }));
    expect(localStorage.getItem(PLAYER_KEY)).toBeNull();
  });

  it('saves the time when the tab is closed or reloaded', () => {
    const store = renderBar(signedIn);
    act(() => void store.dispatch(songPlayed(song('a'))));
    document.querySelector('audio')!.currentTime = 15;
    fireEvent(window, new Event('pagehide'));
    expect(saved()).toEqual({ id: 'a', position: 15, loop: false });
  });

  it('a logged-out visitor does not get it, and the key is dropped', () => {
    localStorage.setItem(PLAYER_KEY, JSON.stringify({ id: 'a', position: 42, loop: false }));
    const get = jest.spyOn(api, 'get');
    renderBar({ authenticated: false });
    expect(get).not.toHaveBeenCalled();
    expect(localStorage.getItem(PLAYER_KEY)).toBeNull();
  });
});
