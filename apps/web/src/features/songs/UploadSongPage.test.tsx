import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { validateSession } from '../../store/auth/authThunks';
import UploadSongPage from './UploadSongPage';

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
});

const renderStudio = async (premium: boolean, songCount: number) => {
  jest
    .spyOn(api, 'get')
    .mockResolvedValue({ data: Array.from({ length: songCount }, (_, i) => song(`s${i}`)) });
  const store = makeStore();
  store.dispatch(validateSession.pending('id'));
  store.dispatch(
    validateSession.fulfilled(
      {
        authenticated: true,
        user: { id: 1, name: 'suraj', email: 'suraj@example.com', premium },
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      },
      'id',
    ),
  );
  render(
    <Provider store={store}>
      <UploadSongPage />
    </Provider>,
  );
  await screen.findByText('Song s0');
};

describe('UploadSongPage limits', () => {
  afterEach(() => jest.restoreAllMocks());

  it('a free account with 5 songs is told to go Premium, and cannot save a 6th', async () => {
    await renderStudio(false, 5);
    expect(screen.getByText('5 of 5 free tracks used')).toBeInTheDocument();
    expect(screen.getByText(/You've used all 5 free tracks/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go Premium to upload more' })).toHaveAttribute(
      'href',
      '/premium',
    );
    expect(screen.getByRole('button', { name: /Save track/ })).toBeDisabled();
  });

  it('a free account under the limit can upload, but videos stay Premium only', async () => {
    await renderStudio(false, 2);
    expect(screen.getByText('2 of 5 free tracks used')).toBeInTheDocument();
    expect(screen.queryByText(/You've used all/)).not.toBeInTheDocument();
    expect(screen.getByText('Videos are a Premium feature')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Go Premium to add videos/ })).toBeInTheDocument();
  });

  it('Premium has no counter and no locks', async () => {
    await renderStudio(true, 5);
    expect(screen.getByText('5 tracks in your library')).toBeInTheDocument();
    expect(screen.queryByText(/free tracks/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Go Premium/ })).not.toBeInTheDocument();
  });
});
