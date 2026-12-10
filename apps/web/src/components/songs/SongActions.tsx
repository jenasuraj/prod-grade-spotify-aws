import { Check, Heart, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';

// How long the share button shows its tick after copying
const COPIED_MS = 2000;

interface SongActionsProps {
  title: string;
  liked: boolean;
  following?: boolean;
  onLike: () => void;
  onFollow?: () => void; // no follow button without it, e.g. on your own songs or in the player
  onShare?: () => Promise<void>; // copies the song's link; no share button without it
}

// Follow the artist (for someone else's song), like the song, and copy its link
export default function SongActions({
  title,
  liked,
  following,
  onLike,
  onFollow,
  onShare,
}: SongActionsProps) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  // The tick shows only if the copy worked (the clipboard can be blocked)
  const handleShare = () =>
    void onShare?.().then(
      () => setCopied(true),
      () => setCopied(false),
    );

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
      {onShare && (
        <button
          type="button"
          onClick={handleShare}
          aria-label={copied ? 'Link copied' : `Share ${title}`}
          className="shrink-0 text-slate-400 transition hover:scale-110 hover:text-white"
        >
          {copied ? <Check className="size-5 text-lime-300" /> : <Share2 className="size-5" />}
        </button>
      )}
    </>
  );
}
