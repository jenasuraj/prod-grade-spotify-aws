import { isAxiosError } from 'axios';
import { ZodError } from 'zod';

export const APP_NAME = 'Spotify';

// The api enforces this too; here it only shapes the upload page
export const FREE_SONG_LIMIT = 5;

// Side padding shared by the navbar and full-width pages, so their edges line up
export const GUTTER = 'px-4 sm:px-6 lg:px-10 2xl:px-16';

export const scrollToSection = (id: string) => {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
};

export const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
};

const COMPACT = new Intl.NumberFormat(undefined, { notation: 'compact' });

// Listening time as whole minutes: "12 min", "1.2K min"
export const formatMinutes = (seconds: number) => `${COMPACT.format(Math.floor(seconds / 60))} min`;

// "1 song", "3 songs"
export const countOf = (count: number, noun: string) =>
  `${count} ${count === 1 ? noun : `${noun}s`}`;

// Opens the song in the player for whoever follows it (they log in first if needed)
export const shareLinkFor = (songId: string) => `${window.location.origin}/?shareId=${songId}`;

export const getInitials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Fallback artwork: the same song always gets the same gradient
const ARTWORK = [
  'from-lime-300 via-emerald-500 to-teal-900',
  'from-cyan-300 via-sky-600 to-indigo-950',
  'from-fuchsia-400 via-purple-700 to-indigo-950',
  'from-amber-300 via-orange-500 to-rose-900',
  'from-teal-200 via-teal-600 to-slate-900',
];

// The Liked Songs playlist always has this artwork
export const LIKED_ARTWORK = 'bg-linear-to-br from-indigo-600 via-violet-400 to-emerald-100';

const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

// "3 days ago" within the last month, a date after that
export const timeAgo = (iso: string) => {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days < 30) return RELATIVE.format(-days, 'day');
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const artworkFor = (seed: string) =>
  ARTWORK[[...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % ARTWORK.length];

export const getErrorMessage = (error: unknown) => {
  if (error instanceof ZodError) return 'The server sent an unexpected response.';
  if (isAxiosError<{ message?: string | string[] }>(error)) {
    if (!error.response) return 'Cannot reach the server. Is the backend running?';
    const message = error.response.data?.message;
    if (Array.isArray(message)) return message[0];
    if (message) return message;
  }
  return 'Something went wrong. Please try again.';
};
