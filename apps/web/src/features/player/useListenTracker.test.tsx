import { act, fireEvent, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { queuePlayed, songPlayed } from '../../store/player/playerSlice';
import NowPlayingBar from './NowPlayingBar';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode; Link is all we need
jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const song = (id: string) => ({
  id,
  title: `Song ${id}`,
  description: null,
  genres: [],
  createdAt: '2026-11-28T00:00:00.000Z',
  musicUrl: `https://s3/${id}`,
  imageUrl: null,
  videoUrl: null,
  artist: 'riya',
});

// The audio reports its time as it plays; one second per update here
const playThrough = (from: number, to: number) => {
  const audio = document.querySelector('audio')!;
  for (let time = from; time <= to; time++) {
    audio.currentTime = time;
    fireEvent.timeUpdate(audio);
  }
};

const renderBar = () => {
  const store = makeStore();
  render(
    <Provider store={store}>
      <NowPlayingBar />
    </Provider>,
  );
  return store;
};

describe('listening time', () => {
  beforeEach(() => {
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('sends each full minute played, crediting the playlist it was played from', () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} });
    const store = renderBar();
    act(() => void store.dispatch(queuePlayed({ songs: [song('a')], index: 0, playlistId: 'p1' })));
    playThrough(1, 59);
    expect(post).not.toHaveBeenCalled();
    playThrough(60, 60);
    expect(post).toHaveBeenCalledWith('/songs/a/listen', { seconds: 60, playlistId: 'p1' });
  });

  it('skipping ahead is not listening, and a new song sends what was left of the last one', () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} });
    const store = renderBar();
    act(() => void store.dispatch(songPlayed(song('a'))));
    playThrough(1, 10);
    playThrough(150, 160);
    act(() => void store.dispatch(songPlayed(song('b'))));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/songs/a/listen', { seconds: 20, playlistId: undefined });
  });

  it('a song closed before a second played sends nothing', () => {
    const post = jest.spyOn(api, 'post');
    const store = renderBar();
    act(() => void store.dispatch(songPlayed(song('a'))));
    act(() => void store.dispatch(songPlayed(song('b'))));
    expect(post).not.toHaveBeenCalled();
  });
});
