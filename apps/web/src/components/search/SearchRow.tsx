import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { SearchKind } from '../../types/search';

const TAG: Record<SearchKind, string> = {
  Song: 'bg-lime-300/15 text-lime-300',
  Artist: 'bg-sky-400/15 text-sky-300',
  Playlist: 'bg-fuchsia-400/15 text-fuchsia-300',
};

// Stretched over the whole row, so a click anywhere opens it; links and buttons inside sit above
const OPEN = "after:absolute after:inset-0 after:content-[''] focus-visible:outline-none";

interface SearchRowProps {
  kind: SearchKind;
  title: string;
  subtitle: ReactNode; // a link in it needs `relative z-10` to stay clickable
  artwork: ReactNode;
  to?: string; // opens this page...
  onOpen?: () => void; // ...or does this, e.g. plays the song
  openLabel?: string;
  active?: boolean; // e.g. the song playing now
  actions?: ReactNode; // buttons on the right
}

// One result per line: artwork, title, what it is, then any actions
export default function SearchRow({
  kind,
  title,
  subtitle,
  artwork,
  to,
  onOpen,
  openLabel,
  active,
  actions,
}: SearchRowProps) {
  const name = (
    <span className={`block truncate font-semibold ${active ? 'text-lime-300' : 'text-white'}`}>
      {title}
    </span>
  );

  return (
    <li className="relative flex items-center gap-4 rounded-md p-2 transition focus-within:bg-white/[0.06] hover:bg-white/[0.06]">
      {artwork}
      <div className="min-w-0 flex-1">
        {to ? (
          <Link to={to} aria-label={openLabel} className={OPEN}>
            {name}
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            aria-label={openLabel}
            className={`${OPEN} max-w-full text-left`}
          >
            {name}
          </button>
        )}
        <div className="truncate text-sm text-neutral-400">{subtitle}</div>
      </div>
      <span
        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TAG[kind]}`}
      >
        {kind}
      </span>
      {actions && <div className="relative z-10 flex shrink-0 items-center gap-3">{actions}</div>}
    </li>
  );
}
