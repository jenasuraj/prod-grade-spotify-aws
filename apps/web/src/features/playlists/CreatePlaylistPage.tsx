import { useEffect, useState, type FormEvent } from 'react';
import { FaSearch } from 'react-icons/fa';
import { useNavigate } from 'react-router';
import PlaylistCover from '../../components/playlists/PlaylistCover';
import SongPickRow from '../../components/playlists/SongPickRow';
import FormMessage from '../../components/ui/FormMessage';
import { useAppDispatch, useAppSelector } from '../../store';
import { createPlaylist } from '../../store/playlists/playlistsThunks';
import { searchSongs } from '../../store/search/searchThunks';
import type { NowPlaying } from '../../types/song';
import { APP_NAME } from '../../utils/helpers';

// Searches only once typing stops for this long, so each keystroke doesn't hit the api
const TYPING_DELAY = 500;

// /playlist/new: name it, then add songs from search or your Liked Songs
export default function CreatePlaylistPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const liked = useAppSelector((s) => s.library.liked);
  const results = useAppSelector((s) => s.search.results);
  const { creating, error } = useAppSelector((s) => s.playlists);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<NowPlaying[]>([]);
  const needle = query.trim();
  const pickedIds = new Set(picked.map(({ id }) => id));
  useEffect(() => {
    if (!needle) return;
    const timer = setTimeout(() => void dispatch(searchSongs(needle)), TYPING_DELAY);
    return () => clearTimeout(timer);
  }, [dispatch, needle]);
  const handleToggle = (song: NowPlaying) =>
    setPicked(
      pickedIds.has(song.id) ? picked.filter(({ id }) => id !== song.id) : [...picked, song],
    );
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const songIds = picked.map(({ id }) => id);
    const result = await dispatch(createPlaylist({ name, description, songIds }));
    if (createPlaylist.fulfilled.match(result)) void navigate(`/playlist/${result.payload.id}`);
  };
  const renderRows = (songs: NowPlaying[]) => (
    <ul>
      {songs.map((song) => (
        <SongPickRow
          key={song.id}
          song={song}
          picked={pickedIds.has(song.id)}
          onToggle={() => handleToggle(song)}
        />
      ))}
    </ul>
  );

  return (
    <form onSubmit={handleSubmit} className="min-h-full">
      <title>{`New playlist — ${APP_NAME}`}</title>

      <header className="flex flex-col gap-6 bg-linear-to-b from-white/[0.10] to-transparent p-6 pt-14 sm:flex-row sm:items-end">
        <PlaylistCover
          id="new"
          covers={picked.slice(0, 4).map(({ id, imageUrl }) => ({ id, imageUrl }))}
          className="size-40 shrink-0 rounded-md shadow-2xl shadow-black/50 lg:size-52"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">Playlist</p>
          <input
            aria-label="Playlist name"
            placeholder="My playlist"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full border-0 bg-transparent p-0 font-display text-4xl font-bold tracking-tight text-white placeholder:text-white/25 focus:outline-none lg:text-6xl"
          />
          <textarea
            aria-label="Description"
            placeholder="Add an optional description"
            rows={2}
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-3 w-full resize-none border-0 bg-transparent p-0 text-sm text-neutral-300 placeholder:text-neutral-500 focus:outline-none"
          />
        </div>
      </header>

      <div className="space-y-10 px-4 pb-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="rounded-full bg-lime-300 px-6 py-3 text-sm font-bold text-ink-950 transition hover:bg-lime-200 active:scale-[0.98] disabled:opacity-40"
          >
            {creating ? 'Creating…' : 'Create playlist'}
          </button>
          <p className="text-sm text-neutral-400">
            {picked.length} {picked.length === 1 ? 'song' : 'songs'} added
          </p>
        </div>
        <FormMessage message={error} />

        {picked.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-xl font-semibold text-white">In this playlist</h2>
            {renderRows(picked)}
          </section>
        )}

        <section>
          <h2 className="mb-3 font-display text-xl font-semibold text-white">
            Let's find something for your playlist
          </h2>
          <label className="flex h-11 max-w-md items-center gap-3 rounded-md bg-white/[0.07] px-3 focus-within:ring-2 focus-within:ring-white/30">
            <FaSearch className="size-4 shrink-0 text-neutral-400" />
            <input
              type="search"
              aria-label="Search for songs"
              placeholder="Search for songs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none"
            />
          </label>
          {needle && <div className="mt-3">{renderRows(results)}</div>}
        </section>

        <section>
          <h2 className="mb-3 font-display text-xl font-semibold text-white">
            From your Liked Songs
          </h2>
          {liked.length ? (
            renderRows(liked)
          ) : (
            <p className="text-sm text-neutral-400">Songs you like show up here.</p>
          )}
        </section>
      </div>
    </form>
  );
}
