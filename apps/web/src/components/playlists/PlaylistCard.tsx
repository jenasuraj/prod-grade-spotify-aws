import { Link } from 'react-router';
import type { PlaylistSummary } from '../../types/playlist';
import PlaylistCover from './PlaylistCover';

interface PlaylistCardProps {
  playlist: PlaylistSummary;
}

// Opens the playlist in the home layout, where it can be played
export default function PlaylistCard({
  playlist: { id, name, songCount, covers },
}: PlaylistCardProps) {
  return (
    <Link
      to={`/playlist/${id}`}
      className="group block rounded-md p-3 transition hover:bg-white/[0.06]"
    >
      <PlaylistCover
        id={id}
        covers={covers}
        className="aspect-square w-full rounded-md shadow-xl shadow-black/40"
      />
      <p className="mt-3 truncate font-semibold text-white">{name}</p>
      <p className="text-sm text-neutral-400">
        {songCount} {songCount === 1 ? 'song' : 'songs'}
      </p>
    </Link>
  );
}
