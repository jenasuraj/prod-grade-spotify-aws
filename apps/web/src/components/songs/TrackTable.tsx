import { FaPlay, FaRegClock } from 'react-icons/fa';
import { Link } from 'react-router';
import type { TrackSong } from '../../types/song';
import { artworkFor, timeAgo } from '../../utils/helpers';

interface TrackTableProps {
  songs: TrackSong[];
  playingId?: string;
  onPlay: (index: number) => void;
}

const COLUMNS =
  'grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-4 px-4 md:grid-cols-[2rem_minmax(0,4fr)_minmax(0,2fr)_minmax(0,2fr)]';

// Numbered rows like a Spotify playlist; hovering a row swaps its number for a play button
export default function TrackTable({ songs, playingId, onPlay }: TrackTableProps) {
  return (
    <div className="text-sm">
      <div
        className={`${COLUMNS} h-9 border-b border-white/[0.08] text-xs font-medium text-neutral-400`}
      >
        <span className="text-center">#</span>
        <span>Title</span>
        <span className="hidden md:block">Genres</span>
        <span className="hidden items-center gap-2 md:flex">
          <FaRegClock className="size-3.5" /> Date added
        </span>
      </div>
      <ol className="mt-2">
        {songs.map((song, i) => {
          const playing = song.id === playingId;
          return (
            <li
              key={song.id}
              onDoubleClick={() => onPlay(i)}
              className={`group/row ${COLUMNS} h-14 rounded-md transition hover:bg-white/[0.07] ${playing ? 'bg-white/[0.05]' : ''}`}
            >
              <span className="grid place-items-center text-neutral-400">
                <span
                  className={`tabular-nums group-hover/row:hidden ${playing ? 'text-lime-300' : ''}`}
                >
                  {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onPlay(i)}
                  aria-label={`Play ${song.title}`}
                  className="hidden text-white group-hover/row:block"
                >
                  <FaPlay className="size-3" />
                </button>
              </span>
              <span className="flex min-w-0 items-center gap-3">
                {song.imageUrl ? (
                  <img
                    src={song.imageUrl}
                    alt=""
                    className="size-10 shrink-0 rounded object-cover"
                  />
                ) : (
                  <span
                    className={`size-10 shrink-0 rounded bg-linear-to-br ${artworkFor(song.id)}`}
                  />
                )}
                <span className="min-w-0">
                  <span
                    className={`block truncate text-base ${playing ? 'text-lime-300' : 'text-white'}`}
                  >
                    {song.title}
                  </span>
                  <Link
                    to={`/${song.artist}`}
                    className="block truncate text-neutral-400 hover:text-white hover:underline"
                  >
                    {song.artist}
                  </Link>
                </span>
              </span>
              <span className="hidden truncate text-neutral-400 md:block">
                {song.genres.join(', ') || '—'}
              </span>
              <span className="hidden text-neutral-400 md:block">{timeAgo(song.addedAt)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
