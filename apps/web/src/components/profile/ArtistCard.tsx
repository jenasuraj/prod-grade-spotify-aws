import { Link } from 'react-router';
import type { Person } from '../../types/profile';
import { artworkFor, getInitials } from '../../utils/helpers';

interface ArtistCardProps {
  person: Person;
  caption?: string; // under the name, e.g. their follower count
}

// A round photo and a name, opening their profile, like Spotify's artist row
export default function ArtistCard({
  person: { name, displayName, avatarUrl },
  caption = 'Artist',
}: ArtistCardProps) {
  return (
    <Link
      to={`/${name}`}
      className="block w-44 shrink-0 rounded-md p-3 transition hover:bg-white/[0.06]"
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="aspect-square w-full rounded-full object-cover shadow-xl shadow-black/40"
        />
      ) : (
        <span
          className={`grid aspect-square w-full place-items-center rounded-full bg-linear-to-br font-display text-4xl font-semibold text-white shadow-xl shadow-black/40 ${artworkFor(name)}`}
        >
          {getInitials(displayName ?? name)}
        </span>
      )}
      <p className="mt-3 truncate font-semibold text-white">{displayName ?? name}</p>
      <p className="text-sm text-neutral-400">{caption}</p>
    </Link>
  );
}
