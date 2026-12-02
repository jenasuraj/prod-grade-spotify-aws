import { useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import SongPickRow from '../../components/playlists/SongPickRow';
import FormMessage from '../../components/ui/FormMessage';
import { useAppDispatch, useAppSelector } from '../../store';
import { addPlaylistSongs } from '../../store/playlists/playlistsThunks';
import type { Playlist } from '../../types/playlist';
import type { NowPlaying } from '../../types/song';
import { useSongSearch } from './useSongSearch';

interface AddSongsPanelProps {
  playlist: Playlist;
}

// Under your own playlist: find songs (or pick from Liked Songs) and add them to the end
export default function AddSongsPanel({ playlist }: AddSongsPanelProps) {
  const dispatch = useAppDispatch();
  const liked = useAppSelector((s) => s.library.liked);
  const error = useAppSelector((s) => s.playlists.error);
  const [query, setQuery] = useState('');
  const results = useSongSearch(query);
  const inPlaylist = new Set(playlist.songs.map(({ id }) => id));
  // A song already in the playlist shows as added and can't be added twice
  const renderRows = (songs: NowPlaying[]) => (
    <ul>
      {songs.map((song) => (
        <SongPickRow
          key={song.id}
          song={song}
          picked={inPlaylist.has(song.id)}
          onToggle={
            inPlaylist.has(song.id)
              ? undefined
              : () => void dispatch(addPlaylistSongs({ id: playlist.id, songIds: [song.id] }))
          }
        />
      ))}
    </ul>
  );

  return (
    <section aria-label="Add songs" className="space-y-8 border-t border-white/[0.06] px-2 pt-8">
      <div>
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
        <FormMessage message={error} />
        {results.length > 0 && <div className="mt-3">{renderRows(results)}</div>}
      </div>
      {liked.length > 0 && (
        <div>
          <h2 className="mb-3 font-display text-xl font-semibold text-white">
            From your Liked Songs
          </h2>
          {renderRows(liked)}
        </div>
      )}
    </section>
  );
}
