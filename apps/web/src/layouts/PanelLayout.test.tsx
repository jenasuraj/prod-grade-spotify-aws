import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../store';
import { fetchLikedSongs } from '../store/library/libraryThunks';
import { songPlayed } from '../store/player/playerSlice';
import type { LikedSong } from '../types/song';
import PanelLayout from './PanelLayout';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode
jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  NavLink: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: React.ReactNode;
    className: (state: { isActive: boolean }) => string;
  }) => (
    <a href={to} className={className({ isActive: false })}>
      {children}
    </a>
  ),
  Outlet: () => <p>page content</p>,
}));

const liked = (id: string): LikedSong => ({
  id,
  title: id,
  artist: 'riya',
  description: null,
  genres: [],
  createdAt: '2026-11-28T00:00:00.000Z',
  addedAt: '2026-11-30T00:00:00.000Z',
  musicUrl: `https://s3/${id}`,
  imageUrl: null,
  videoUrl: null,
});

const renderLayout = (store = makeStore()) =>
  render(
    <Provider store={store}>
      <PanelLayout />
    </Provider>,
  );

describe('PanelLayout', () => {
  it('has the library on the left, the route in the middle and an empty now playing panel', () => {
    const store = makeStore();
    store.dispatch(fetchLikedSongs.fulfilled([liked('a'), liked('b')], 'id'));
    renderLayout(store);
    expect(screen.getByText('page content')).toBeInTheDocument();
    expect(screen.getByText('Nothing playing')).toBeInTheDocument();
    const likedSongs = screen.getByRole('link', { name: /Liked Songs/ });
    expect(likedSongs).toHaveAttribute('href', '/collection/tracks');
    expect(screen.getByText(/2 songs/)).toBeInTheDocument();
  });

  it('the right panel shows the playing song with its details', () => {
    const store = makeStore();
    store.dispatch(
      songPlayed({
        id: 'a',
        title: 'Runaway',
        description: 'A quiet one',
        genres: ['Indie'],
        createdAt: '2026-11-28T00:00:00.000Z',
        musicUrl: 'https://s3/m',
        imageUrl: null,
        videoUrl: null,
        artist: 'aurora',
      }),
    );
    renderLayout(store);
    const panel = screen.getByRole('complementary', { name: 'Now playing' });
    expect(panel).toHaveTextContent('A quiet one');
    expect(panel).toHaveTextContent('Indie');
  });
});
