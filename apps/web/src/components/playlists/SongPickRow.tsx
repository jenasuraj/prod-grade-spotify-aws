import { FaCheck, FaPlus } from 'react-icons/fa';
import type { NowPlaying } from '../../types/song';
import { artworkFor } from '../../utils/helpers';

interface SongPickRowProps {
  song: NowPlaying;
  picked: boolean;
  onToggle?: () => void; // without it a picked song can't be taken out, e.g. one already saved
}

const labelFor = (title: string, picked: boolean, canRemove: boolean) => {
  if (!picked) return `Add ${title}`;
  return canRemove ? `Remove ${title}` : `${title} is added`;
};

// A song you can add to (or take out of) the playlist being made
export default function SongPickRow({ song, picked, onToggle }: SongPickRowProps) {
  return (
    <li className="flex items-center gap-3 rounded-md p-2 transition hover:bg-white/[0.06]">
      {song.imageUrl ? (
        <img src={song.imageUrl} alt="" className="size-10 shrink-0 rounded object-cover" />
      ) : (
        <span className={`size-10 shrink-0 rounded bg-linear-to-br ${artworkFor(song.id)}`} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-white">{song.title}</span>
        {song.artist && (
          <span className="block truncate text-sm text-neutral-400">{song.artist}</span>
        )}
      </span>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={picked}
        disabled={!onToggle}
        aria-label={labelFor(song.title, picked, !!onToggle)}
        className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${picked ? 'border-lime-300 bg-lime-300 text-ink-950 hover:bg-lime-200 disabled:hover:bg-lime-300' : 'border-white/25 text-white hover:border-white'}`}
      >
        {picked ? <FaCheck className="size-3" /> : <FaPlus className="size-3" />}
        {picked ? 'Added' : 'Add'}
      </button>
    </li>
  );
}
