import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { fetchLikedSongs } from '../../store/library/libraryThunks';
import { queuePlayed, songPlayed } from '../../store/player/playerSlice';
import NowPlayingBar from './NowPlayingBar';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode; Link is all we need
jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const song = {
  id: 'a',
  title: 'Night owl',
  description: null,
  genres: [],
  createdAt: '2026-11-28T00:00:00.000Z',
  musicUrl: 'https://s3/m',
  imageUrl: null,
  videoUrl: null,
  artist: 'riya',
};

describe('NowPlayingBar', () => {
  beforeEach(() => {
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('shows nothing until a song is played, then its title, artist and player', async () => {
    const store = makeStore();
    render(
      <Provider store={store}>
        <NowPlayingBar />
      </Provider>,
    );
    expect(screen.queryByText('Night owl')).not.toBeInTheDocument();
    store.dispatch(songPlayed(song));
    expect(await screen.findByText('Night owl')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'riya' })).toHaveAttribute('href', '/riya');
    expect(screen.getByRole('button', { name: 'Play Night owl' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close player' }));
    expect(screen.queryByText('Night owl')).not.toBeInTheDocument();
  });

  const likedSong = (id: string) => ({ ...song, id, title: `Song ${id}`, addedAt: song.createdAt });

  const renderPlaying = (playing: typeof song) => {
    const store = makeStore();
    store.dispatch(fetchLikedSongs.fulfilled(['a', 'b', 'c'].map(likedSong), 'id'));
    store.dispatch(songPlayed(playing));
    const view = render(
      <Provider store={store}>
        <NowPlayingBar />
      </Provider>,
    );
    return { store, audio: view.container.querySelector('audio')! };
  };

  it('a liked song gets previous and next, which walk the Liked Songs order and wrap', async () => {
    const { store } = renderPlaying(likedSong('a'));
    await userEvent.click(screen.getByRole('button', { name: 'Next song' }));
    expect(store.getState().player.current?.id).toBe('b');
    await userEvent.click(screen.getByRole('button', { name: 'Previous song' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous song' }));
    expect(store.getState().player.current?.id).toBe('c');
  });

  it('a song that is not liked has no previous or next', () => {
    renderPlaying({ ...song, id: 'other' });
    expect(screen.queryByRole('button', { name: 'Next song' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Previous song' })).not.toBeInTheDocument();
  });

  it('a finished liked song moves on, and the playlist stops after the last one', () => {
    const { store } = renderPlaying(likedSong('b'));
    // The player remounts for each song, so look the audio element up again each time
    const ended = () => fireEvent.ended(document.querySelector('audio')!);
    ended();
    expect(store.getState().player.current?.id).toBe('c');
    ended();
    expect(store.getState().player.current?.id).toBe('c');
  });

  it('repeat turns on the audio loop for the current song', async () => {
    const { audio } = renderPlaying({ ...song, id: 'other' });
    const repeat = screen.getByRole('button', { name: 'Repeat this song' });
    await userEvent.click(repeat);
    expect(repeat).toHaveAttribute('aria-pressed', 'true');
    expect(audio.loop).toBe(true);
  });

  it('playing from a playlist walks that playlist, not Liked Songs', async () => {
    const store = makeStore();
    store.dispatch(fetchLikedSongs.fulfilled(['a', 'b'].map(likedSong), 'id'));
    const playlist = ['x', 'y', 'z'].map(likedSong);
    store.dispatch(queuePlayed({ songs: playlist, index: 1 }));
    render(
      <Provider store={store}>
        <NowPlayingBar />
      </Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Next song' }));
    expect(store.getState().player.current?.id).toBe('z');
    await userEvent.click(screen.getByRole('button', { name: 'Next song' }));
    expect(store.getState().player.current?.id).toBe('x');
  });

  it('the heart shows whether the song is liked, and likes it from the player', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { liked: true } });
    jest.spyOn(api, 'get').mockResolvedValue({ data: [likedSong('other')] });
    renderPlaying({ ...song, id: 'other', title: 'Other' });
    await userEvent.click(screen.getByRole('button', { name: 'Like Other' }));
    expect(post).toHaveBeenCalledWith('/songs/other/like');
    expect(await screen.findByRole('button', { name: 'Unlike Other' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it("the share button copies the song's link, and says so", async () => {
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPlaying(likedSong('a'));
    await userEvent.click(screen.getByRole('button', { name: 'Share Song a' }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?shareId=a`);
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument();
  });
});
