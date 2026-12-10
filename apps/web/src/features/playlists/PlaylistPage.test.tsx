import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { validateSession } from '../../store/auth/authThunks';
import { fetchLikedSongs } from '../../store/library/libraryThunks';
import type { ValidateResponse } from '../../types/auth';
import type { Playlist } from '../../types/playlist';
import type { LikedSong } from '../../types/song';
import PlaylistPage from './PlaylistPage';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode
jest.mock('react-router', () => ({
  useParams: () => ({ id: 'p1' }),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const signedIn: ValidateResponse = {
  authenticated: true,
  user: { id: 1, name: 'suraj', email: 'suraj@example.com', premium: false },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
};

const track = (id: string, title: string): LikedSong => ({
  id,
  title,
  artist: 'riya',
  description: null,
  genres: [],
  createdAt: '2026-11-01T00:00:00.000Z',
  addedAt: '2026-11-30T00:00:00.000Z',
  musicUrl: `https://s3/${id}`,
  imageUrl: null,
  videoUrl: null,
});

const playlist = (owner: string, songs: LikedSong[]): Playlist => ({
  id: 'p1',
  name: 'Gym',
  description: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  owner,
  songCount: songs.length,
  covers: [],
  songs,
  liked: false,
});

const renderPage = (owner: string) => {
  jest
    .spyOn(api, 'get')
    .mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/playlists/p1' ? playlist(owner, [track('a', 'Om')]) : [] }),
    );
  const store = makeStore();
  store.dispatch(validateSession.pending('id'));
  store.dispatch(validateSession.fulfilled(signedIn, 'id'));
  store.dispatch(fetchLikedSongs.fulfilled([track('a', 'Om'), track('b', 'Runaway')], 'id'));
  render(
    <Provider store={store}>
      <PlaylistPage />
    </Provider>,
  );
};

describe('PlaylistPage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('on your own playlist you can add songs; one already in it shows as added', async () => {
    const post = jest
      .spyOn(api, 'post')
      .mockResolvedValue({ data: playlist('suraj', [track('a', 'Om'), track('b', 'Runaway')]) });
    renderPage('suraj');
    expect(await screen.findByRole('region', { name: 'Add songs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Om is added' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Add Runaway' }));
    expect(post).toHaveBeenCalledWith('/playlists/p1/songs', { songIds: ['b'] });
    expect(await screen.findByRole('button', { name: 'Runaway is added' })).toBeDisabled();
    expect(screen.getByText(/2 songs/)).toBeInTheDocument();
  });

  it("someone else's playlist has no way to add songs", async () => {
    renderPage('riya');
    expect(await screen.findByRole('heading', { name: 'Gym' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Add songs' })).not.toBeInTheDocument();
  });
});
