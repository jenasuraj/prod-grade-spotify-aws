import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { fetchLikedSongs } from '../../store/library/libraryThunks';
import type { LikedSong } from '../../types/song';
import CreatePlaylistPage from './CreatePlaylistPage';

const navigate = jest.fn();

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode
jest.mock('react-router', () => ({ useNavigate: () => navigate }));

const liked = (id: string, title: string): LikedSong => ({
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

describe('CreatePlaylistPage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('adds liked songs in the order picked, creates the playlist and opens it', async () => {
    const post = jest
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { id: 'new-id', name: 'Gym', songs: [], covers: [] } });
    jest.spyOn(api, 'get').mockResolvedValue({ data: [] });
    const store = makeStore();
    store.dispatch(fetchLikedSongs.fulfilled([liked('a', 'Runaway'), liked('b', 'Om')], 'id'));
    render(
      <Provider store={store}>
        <CreatePlaylistPage />
      </Provider>,
    );
    const create = screen.getByRole('button', { name: 'Create playlist' });
    expect(create).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Playlist name' }), 'Gym');
    await userEvent.click(screen.getByRole('button', { name: 'Add Om' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Runaway' }));
    expect(screen.getByText('2 songs added')).toBeInTheDocument();
    // A picked song also shows under "In this playlist", where it can be taken out again
    expect(screen.getAllByRole('button', { name: 'Remove Om' })).toHaveLength(2);
    await userEvent.click(create);
    expect(post).toHaveBeenCalledWith('/playlists', {
      name: 'Gym',
      description: '',
      songIds: ['b', 'a'],
    });
    expect(navigate).toHaveBeenCalledWith('/playlist/new-id');
  });
});
