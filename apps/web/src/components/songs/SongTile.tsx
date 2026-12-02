import { AudioLines } from 'lucide-react';
import { FaHeadphones, FaHeart, FaPlay } from 'react-icons/fa';
import { Link } from 'react-router';
import type { ChartSong } from '../../types/chart';
import { artworkFor, formatMinutes } from '../../utils/helpers';

interface SongTileProps {
  song: ChartSong;
  playing: boolean;
  onPlay: () => void;
}

// A square card for a row of songs: artwork with a play button on hover, then its likes and time played
export default function SongTile({
  song: { id, title, artist, imageUrl, likes, listenSeconds },
  playing,
  onPlay,
}: SongTileProps) {
  return (
    <div className="group w-44 shrink-0 rounded-md p-3 transition hover:bg-white/[0.06]">
      <div className="relative">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="aspect-square w-full rounded-md object-cover shadow-xl shadow-black/40"
          />
        ) : (
          <span
            className={`grid aspect-square w-full place-items-center rounded-md bg-linear-to-br shadow-xl shadow-black/40 ${artworkFor(id)}`}
          >
            <AudioLines className="size-10 text-white/70" />
          </span>
        )}
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Play ${title}`}
          className={`absolute right-2 bottom-2 grid size-11 place-items-center rounded-full bg-lime-300 text-ink-950 shadow-xl shadow-black/50 transition group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 focus-visible:translate-y-0 focus-visible:opacity-100 ${playing ? '' : 'translate-y-2 opacity-0'}`}
        >
          <FaPlay className="size-4 translate-x-px" />
        </button>
      </div>
      <p className={`mt-3 truncate font-semibold ${playing ? 'text-lime-300' : 'text-white'}`}>
        {title}
      </p>
      <Link
        to={`/${artist}`}
        className="block truncate text-sm text-neutral-400 hover:text-white hover:underline"
      >
        {artist}
      </Link>
      <p className="mt-1 flex items-center gap-3 text-xs text-neutral-500">
        <span className="flex items-center gap-1" aria-label={`${likes} likes`}>
          <FaHeart className="size-3" /> {likes}
        </span>
        <span
          className="flex items-center gap-1"
          aria-label={`${formatMinutes(listenSeconds)} played`}
        >
          <FaHeadphones className="size-3" /> {formatMinutes(listenSeconds)}
        </span>
      </p>
    </div>
  );
}
