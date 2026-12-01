import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { fetchLikedSongs } from '../../store/library/libraryThunks';
import type { LikedSong } from '../../types/song';
import LikedSongsPage from './LikedSongsPage';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode; Link is all we need
jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const song = (id: string, title: string, artist: string): LikedSong => ({
  id,
  title,
  artist,
  description: null,
  genres: ['Indie'],
  createdAt: '2026-11-01T00:00:00.000Z',
  addedAt: new Date().toISOString(),
  musicUrl: `https://s3/${id}`,
  imageUrl: null,
  videoUrl: null,
});

describe('LikedSongsPage', () => {
  it('lists liked songs in order and plays the one you pick', async () => {
    const store = makeStore();
    store.dispatch(
      fetchLikedSongs.fulfilled([song('a', 'Runaway', 'aurora'), song('b', 'Om', 'kd')], 'id'),
    );
    render(
      <Provider store={store}>
        <LikedSongsPage />
      </Provider>,
    );
    expect(screen.getByRole('heading', { name: 'Liked Songs' })).toBeInTheDocument();
    expect(screen.getByText(/2 songs/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'aurora' })).toHaveAttribute('href', '/aurora');
    expect(screen.getAllByText('today')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Play Om' }));
    expect(store.getState().player.current?.id).toBe('b');
    await userEvent.click(screen.getByRole('button', { name: 'Play Liked Songs' }));
    expect(store.getState().player.current?.id).toBe('a');
  });

  it('says how to fill an empty list', () => {
    const store = makeStore();
    store.dispatch(fetchLikedSongs.fulfilled([], 'id'));
    render(
      <Provider store={store}>
        <LikedSongsPage />
      </Provider>,
    );
    expect(screen.getByText('Songs you like will appear here')).toBeInTheDocument();
  });
});
