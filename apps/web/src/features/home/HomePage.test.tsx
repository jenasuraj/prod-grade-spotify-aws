import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { validateSession } from '../../store/auth/authThunks';
import { termChanged } from '../../store/search/searchSlice';
import type { ValidateResponse } from '../../types/auth';
import HomePage from './HomePage';

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode; Link is all we need
const mockParams = { current: new URLSearchParams() };

const mockSetParams = jest.fn();

jest.mock('react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useSearchParams: () => [mockParams.current, mockSetParams],
}));

const signedIn: ValidateResponse = {
  authenticated: true,
  user: { id: 1, name: 'suraj', email: 'suraj@example.com', premium: false },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
};

const EMPTY_CHART = { items: [], nextPage: null };

// Each url answers its own data; a chart not given is empty
const mockApi = (data: Record<string, unknown>) =>
  jest
    .spyOn(api, 'get')
    .mockImplementation((url: string) =>
      Promise.resolve({ data: url in data ? data[url] : EMPTY_CHART }),
    );

const chartSong = (id: string, title: string) => ({
  id,
  title,
  description: null,
  genres: ['Rock'],
  createdAt: '2026-11-28T00:00:00.000Z',
  musicUrl: `https://s3/${id}`,
  imageUrl: null,
  videoUrl: null,
  artist: 'riya',
  likes: 3,
  listenSeconds: 600,
});

const renderWith = (session?: ValidateResponse, term = '') => {
  const store = makeStore();
  store.dispatch(termChanged(term));
  store.dispatch(validateSession.pending('id'));
  if (session) store.dispatch(validateSession.fulfilled(session, 'id'));
  render(
    <Provider store={store}>
      <HomePage />
    </Provider>,
  );
  return store;
};

describe('HomePage', () => {
  beforeEach(() => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: { status: 'ok', db: 'up', redis: 'up' } });
  });

  afterEach(() => jest.restoreAllMocks());

  it("searches what's typed: songs, artists and playlists in one list, each tagged", async () => {
    const song = {
      description: null,
      genres: [],
      createdAt: '2026-11-28T00:00:00.000Z',
      musicUrl: 'https://s3/m',
      imageUrl: null,
      videoUrl: null,
      liked: false,
      following: false,
    };
    const get = mockApi({
      '/search?q=night%20owl': {
        songs: [
          { ...song, id: 'a', title: 'Night drive', artist: 'suraj', isMine: true },
          { ...song, id: 'b', title: 'Night owl', artist: 'riya', isMine: false },
        ],
        artists: [{ name: 'nightowl', displayName: 'Night Owl', avatarUrl: null, followers: 1 }],
        playlists: [
          {
            id: 'p',
            name: 'Night owls',
            description: null,
            createdAt: '',
            owner: 'amit',
            songCount: 3,
            covers: [],
          },
        ],
      },
    });
    renderWith(signedIn, 'night owl');
    expect(await screen.findByRole('button', { name: 'Play Night owl' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/search?q=night%20owl');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getAllByText('Song')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'riya' })).toHaveAttribute('href', '/riya');
    expect(screen.getAllByRole('button', { name: /like/i })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Night Owl' })).toHaveAttribute('href', '/nightowl');
    expect(screen.getByText('1 follower')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Night owls' })).toHaveAttribute('href', '/playlist/p');
    expect(screen.getByText('amit · 3 songs')).toBeInTheDocument();
  });

  it('the filter buttons narrow the list to one kind', async () => {
    mockApi({
      '/search?q=gym': {
        songs: [],
        artists: [{ name: 'gymbro', displayName: null, avatarUrl: null, followers: 0 }],
        playlists: [],
      },
    });
    renderWith(signedIn, 'gym');
    expect(await screen.findByText('Artist')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Playlists' }));
    expect(screen.queryByText('Artist')).not.toBeInTheDocument();
    expect(screen.getByText('Nothing matches “gym”.')).toBeInTheDocument();
  });

  it('without a search it lists the artists you follow, each opening their profile', async () => {
    mockApi({
      '/profile/suraj/follows': {
        following: [
          { name: 'riya', displayName: 'Riya', avatarUrl: 'https://img/riya' },
          { name: 'amit', displayName: null, avatarUrl: null },
        ],
      },
    });
    renderWith(signedIn);
    expect(await screen.findByRole('link', { name: /Riya/ })).toHaveAttribute('href', '/riya');
    expect(screen.getByRole('link', { name: /amit/ })).toHaveAttribute('href', '/amit');
    expect(api.get).toHaveBeenCalledWith('/profile/suraj/follows');
  });

  it('says how to fill the row when you follow nobody', async () => {
    mockApi({ '/profile/suraj/follows': { following: [] } });
    renderWith(signedIn);
    expect(await screen.findByText(/Follow artists from search/)).toBeInTheDocument();
  });

  it('shows the four charts, each with its own kind of card', async () => {
    mockApi({
      '/profile/suraj/follows': { following: [] },
      '/charts/songs': { items: [chartSong('a', 'Faded')], nextPage: null },
      '/charts/genre': { genre: 'Rock', items: [chartSong('b', 'Runway')], nextPage: null },
      '/charts/playlists': {
        items: [
          {
            id: 'p',
            name: 'Gym',
            description: null,
            createdAt: '',
            owner: 'suraj',
            songCount: 2,
            covers: [],
          },
        ],
        nextPage: null,
      },
      '/charts/artists': {
        items: [{ name: 'riya', displayName: 'Riya', avatarUrl: null, followers: 2 }],
        nextPage: null,
      },
    });
    renderWith(signedIn);
    expect(await screen.findByRole('region', { name: 'Most loved songs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play Faded' })).toBeInTheDocument();
    expect(screen.getAllByLabelText('10 min played')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Best of Rock' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Gym/ })).toHaveAttribute('href', '/playlist/p');
    expect(screen.getByText('2 followers')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/charts/songs', { params: { page: 1 } });
  });

  it('a chart with nothing in it is not shown', async () => {
    mockApi({ '/profile/suraj/follows': { following: [] } });
    renderWith(signedIn);
    expect(await screen.findByText(/Follow artists from search/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Most loved songs' })).not.toBeInTheDocument();
  });

  it("scrolling to a row's end loads its next page", async () => {
    const seen: IntersectionObserverCallback[] = [];
    window.IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
      seen.push(callback);
      return { observe: jest.fn(), disconnect: jest.fn() };
    }) as unknown as typeof IntersectionObserver;
    const get = mockApi({
      '/profile/suraj/follows': { following: [] },
      '/charts/songs': { items: [chartSong('a', 'Faded')], nextPage: 2 },
    });
    renderWith(signedIn);
    expect(await screen.findByText('Faded')).toBeInTheDocument();
    get.mockResolvedValueOnce({ data: { items: [chartSong('b', 'Runway')], nextPage: null } });
    act(() => seen.at(-1)!([{ isIntersecting: true } as IntersectionObserverEntry], {} as never));
    expect(await screen.findByText('Runway')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/charts/songs', { params: { page: 2 } });
  });

  it('a shared link (/?shareId=…) puts that song in the player, then leaves the url', async () => {
    mockParams.current = new URLSearchParams({ shareId: 'a' });
    const get = mockApi({
      '/profile/suraj/follows': { following: [] },
      '/songs/a': { ...chartSong('a', 'Faded') },
    });
    const store = renderWith(signedIn);
    await waitFor(() => expect(store.getState().player.current?.title).toBe('Faded'));
    expect(get).toHaveBeenCalledWith('/songs/a');
    expect(store.getState().player.autoPlay).toBe(true);
    const [update] = mockSetParams.mock.calls[0] as [(p: URLSearchParams) => URLSearchParams];
    expect(update(new URLSearchParams({ shareId: 'a' })).has('shareId')).toBe(false);
    mockParams.current = new URLSearchParams();
  });
});
