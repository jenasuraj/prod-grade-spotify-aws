import { AudioLines, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import PlaylistCover from '../../components/playlists/PlaylistCover';
import SearchRow from '../../components/search/SearchRow';
import SongActions from '../../components/songs/SongActions';
import FormMessage from '../../components/ui/FormMessage';
import { useAppDispatch, useAppSelector } from '../../store';
import { songPlayed } from '../../store/player/playerSlice';
import { followArtist, likeSong, searchAll } from '../../store/search/searchThunks';
import { APP_NAME, artworkFor, countOf, getInitials, shareLinkFor } from '../../utils/helpers';

// Searches only once typing stops for this long, so each keystroke doesn't hit the api
const TYPING_DELAY = 500;

const FILTERS = ['All', 'Songs', 'Artists', 'Playlists'] as const;

type Filter = (typeof FILTERS)[number];

const THUMB = 'size-12 shrink-0 object-cover';

interface SearchResultsProps {
  q: string;
}

// The middle panel while something is typed in the navbar: one list, each row tagged with what it is
export default function SearchResults({ q }: SearchResultsProps) {
  const dispatch = useAppDispatch();
  const { results: songs, artists, playlists, loading, error } = useAppSelector((s) => s.search);
  const playingId = useAppSelector((s) => s.player.current?.id);
  const [filter, setFilter] = useState<Filter>('All');
  useEffect(() => {
    const timer = setTimeout(() => void dispatch(searchAll(q)), TYPING_DELAY);
    return () => clearTimeout(timer);
  }, [dispatch, q]);
  const shows = (kind: Filter) => filter === 'All' || filter === kind;
  const found = {
    Songs: songs.length,
    Artists: artists.length,
    Playlists: playlists.length,
  };
  const count = filter === 'All' ? found.Songs + found.Artists + found.Playlists : found[filter];

  return (
    <section className="space-y-5 p-6">
      <title>{`Search — ${APP_NAME}`}</title>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
        Results for “{q}”
      </h1>
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setFilter(name)}
            aria-pressed={filter === name}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === name ? 'bg-white text-black' : 'bg-white/[0.07] text-white hover:bg-white/[0.12]'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <FormMessage message={error} />
      {loading && !count && (
        <div role="status" aria-label="Searching" className="grid place-items-center py-16">
          <LoaderCircle className="size-5 animate-spin text-neutral-500" />
        </div>
      )}
      {!loading && !count && (
        <p className="py-16 text-center text-sm text-neutral-400">Nothing matches “{q}”.</p>
      )}
      <ul>
        {shows('Songs') &&
          songs.map((song) => (
            <SearchRow
              key={`song-${song.id}`}
              kind="Song"
              title={song.title}
              openLabel={`Play ${song.title}`}
              onOpen={() => dispatch(songPlayed(song))}
              active={song.id === playingId}
              artwork={
                song.imageUrl ? (
                  <img src={song.imageUrl} alt="" className={`${THUMB} rounded`} />
                ) : (
                  <span
                    className={`${THUMB} grid place-items-center rounded bg-linear-to-br ${artworkFor(song.id)}`}
                  >
                    <AudioLines className="size-5 text-white/70" />
                  </span>
                )
              }
              subtitle={
                <Link
                  to={`/${song.artist}`}
                  className="relative z-10 hover:text-white hover:underline"
                >
                  {song.artist}
                </Link>
              }
              actions={
                <SongActions
                  title={song.title}
                  liked={song.liked}
                  following={song.following}
                  onLike={() => void dispatch(likeSong(song.id))}
                  onShare={() => navigator.clipboard.writeText(shareLinkFor(song.id))}
                  onFollow={
                    song.isMine ? undefined : () => void dispatch(followArtist(song.artist))
                  }
                />
              }
            />
          ))}
        {shows('Artists') &&
          artists.map(({ name, displayName, avatarUrl, followers }) => (
            <SearchRow
              key={`artist-${name}`}
              kind="Artist"
              title={displayName ?? name}
              to={`/${name}`}
              artwork={
                avatarUrl ? (
                  <img src={avatarUrl} alt="" className={`${THUMB} rounded-full`} />
                ) : (
                  <span
                    className={`${THUMB} grid place-items-center rounded-full bg-linear-to-br text-sm font-semibold text-white ${artworkFor(name)}`}
                  >
                    {getInitials(displayName ?? name)}
                  </span>
                )
              }
              subtitle={countOf(followers, 'follower')}
            />
          ))}
        {shows('Playlists') &&
          playlists.map(({ id, name, owner, songCount, covers }) => (
            <SearchRow
              key={`playlist-${id}`}
              kind="Playlist"
              title={name}
              to={`/playlist/${id}`}
              artwork={<PlaylistCover id={id} covers={covers} className={`${THUMB} rounded`} />}
              subtitle={`${owner} · ${countOf(songCount, 'song')}`}
            />
          ))}
      </ul>
    </section>
  );
}
