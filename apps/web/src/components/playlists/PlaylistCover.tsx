import { FaMusic } from 'react-icons/fa';
import type { PlaylistCover as Cover } from '../../types/playlist';
import { artworkFor } from '../../utils/helpers';

interface PlaylistCoverProps {
  id: string; // picks the gradient while the playlist is empty
  covers: Cover[]; // the first songs' artwork, at most 4
  className?: string; // size and rounding
}

// 1 cover fills the square, 2 split it, 3 are one tall plus two stacked, 4 make a 2x2 grid
const GRID = [
  '',
  'grid-cols-1',
  'grid-cols-2',
  'grid-cols-2 grid-rows-2',
  'grid-cols-2 grid-rows-2',
];

const Tile = ({ id, imageUrl }: Cover) =>
  imageUrl ? (
    <img src={imageUrl} alt="" className="size-full object-cover" />
  ) : (
    <span className={`block size-full bg-linear-to-br ${artworkFor(id)}`} />
  );

export default function PlaylistCover({ id, covers, className = '' }: PlaylistCoverProps) {
  if (!covers.length)
    return (
      <div className={`grid place-items-center bg-linear-to-br ${artworkFor(id)} ${className}`}>
        <FaMusic className="size-1/3 text-white/70" />
      </div>
    );

  return (
    <div className={`grid overflow-hidden ${GRID[covers.length]} ${className}`}>
      {covers.map((cover, i) => (
        <div
          key={cover.id}
          className={`min-h-0 ${covers.length === 3 && i === 0 ? 'row-span-2' : ''}`}
        >
          <Tile {...cover} />
        </div>
      ))}
    </div>
  );
}
