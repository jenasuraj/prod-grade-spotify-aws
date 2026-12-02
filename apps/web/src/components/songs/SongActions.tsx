import { Heart } from 'lucide-react';

interface SongActionsProps {
  title: string;
  liked: boolean;
  following?: boolean;
  onLike: () => void;
  onFollow?: () => void; // no follow button without it, e.g. on your own songs or in the player
}

// Follow the artist (for someone else's song) and like the song
export default function SongActions({
  title,
  liked,
  following,
  onLike,
  onFollow,
}: SongActionsProps) {
  return (
    <>
      {onFollow && (
        <button
          type="button"
          onClick={onFollow}
          aria-pressed={following}
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${following ? 'border-white/15 text-slate-300 hover:border-white/30' : 'border-lime-300/50 text-lime-300 hover:bg-lime-300/10'}`}
        >
          {following ? 'Following' : 'Follow'}
        </button>
      )}
      <button
        type="button"
        onClick={onLike}
        aria-pressed={liked}
        aria-label={`${liked ? 'Unlike' : 'Like'} ${title}`}
        className="shrink-0 text-slate-400 transition hover:scale-110 hover:text-white"
      >
        <Heart className={`size-5 ${liked ? 'fill-lime-300 text-lime-300' : ''}`} />
      </button>
    </>
  );
}
