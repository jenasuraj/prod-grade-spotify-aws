import { useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  FaInfoCircle,
  FaMusic,
  FaPause,
  FaPlay,
  FaRegCalendarAlt,
  FaTags,
  FaVideo,
} from 'react-icons/fa';
import { Link } from 'react-router';
import type { ProfileResponse } from '../../types/profile';
import type { NowPlaying } from '../../types/song';
import { artworkFor, getInitials } from '../../utils/helpers';

interface NowPlayingPanelProps {
  song: NowPlaying | null;
  artist: ProfileResponse | null; // the maker's profile, for their picture
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

interface MediaProps {
  song: NowPlaying;
  videoRef: RefObject<HTMLVideoElement | null>;
  onVideoPaused: (paused: boolean) => void;
}

// The video loops silently like Spotify's Canvas; the song itself plays in the bottom bar
const Media = ({
  song: { id, title, imageUrl, videoUrl },
  videoRef,
  onVideoPaused,
}: MediaProps) => {
  if (videoUrl)
    return (
      <video
        key={id}
        ref={videoRef}
        src={videoUrl}
        autoPlay
        muted
        loop
        playsInline
        onPlay={() => onVideoPaused(false)}
        onPause={() => onVideoPaused(true)}
        className="size-full object-cover"
      />
    );
  if (imageUrl) return <img src={imageUrl} alt={title} className="size-full object-cover" />;
  return (
    <div className={`grid size-full place-items-center bg-linear-to-br ${artworkFor(id)}`}>
      <FaMusic className="size-14 text-white/60" />
    </div>
  );
};

interface CardProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

const Card = ({ icon, title, children }: CardProps) => (
  <div className="rounded-md bg-white/[0.06] p-4">
    <p className="flex items-center gap-2 text-sm font-semibold text-white">
      {icon} {title}
    </p>
    <div className="mt-3">{children}</div>
  </div>
);

// Right side of the home page: what's playing, its video, its maker and details
export default function NowPlayingPanel({ song, artist }: NowPlayingPanelProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [videoPaused, setVideoPaused] = useState(false);
  const handleVideoToggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => null);
    else el.pause();
  };
  if (!song)
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div>
          <FaMusic className="mx-auto size-9 text-neutral-600" />
          <p className="mt-4 font-display text-lg font-semibold text-white">Nothing playing</p>
          <p className="mt-1 text-sm text-neutral-400">
            Play a song and its video and details show up here.
          </p>
        </div>
      </div>
    );

  return (
    <div>
      <div className="relative aspect-[9/14] w-full overflow-hidden">
        <Media song={song} videoRef={video} onVideoPaused={setVideoPaused} />
        <div className="absolute inset-0 bg-linear-to-b from-black/60 via-transparent to-neutral-900" />
        <p className="absolute top-4 left-4 truncate pr-4 font-semibold text-white">{song.title}</p>
        <div className="absolute inset-x-4 bottom-4 flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-3xl font-semibold tracking-tight text-white">
              {song.title}
            </p>
            {song.artist && (
              <Link
                to={`/${song.artist}`}
                className="mt-2 flex items-center gap-2 text-sm text-neutral-200 hover:text-white hover:underline"
              >
                {artist?.avatarUrl ? (
                  <img
                    src={artist.avatarUrl}
                    alt=""
                    className="size-7 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-full bg-linear-to-br text-[10px] font-semibold text-white ${artworkFor(song.artist)}`}
                  >
                    {getInitials(artist?.profile?.displayName ?? song.artist)}
                  </span>
                )}
                <span className="truncate">{artist?.profile?.displayName ?? song.artist}</span>
              </Link>
            )}
          </div>
          {song.videoUrl && (
            <button
              type="button"
              onClick={handleVideoToggle}
              aria-label={videoPaused ? 'Resume video' : 'Pause video'}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:scale-105 hover:bg-black/70"
            >
              {videoPaused ? (
                <FaPlay className="size-3.5 translate-x-px" />
              ) : (
                <FaPause className="size-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
      <div className="space-y-3 p-4">
        {song.description && (
          <Card icon={<FaInfoCircle className="text-lime-300" />} title="About this track">
            <p className="text-sm leading-relaxed text-neutral-300">{song.description}</p>
          </Card>
        )}
        <Card icon={<FaRegCalendarAlt className="text-lime-300" />} title="Details">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="flex items-center gap-2 text-neutral-400">
                <FaRegCalendarAlt className="size-3.5" /> Released
              </dt>
              <dd className="text-neutral-200">{formatDate(song.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="flex items-center gap-2 text-neutral-400">
                <FaVideo className="size-3.5" /> Video
              </dt>
              <dd className="text-neutral-200">{song.videoUrl ? 'Yes' : 'No'}</dd>
            </div>
          </dl>
        </Card>
        {song.genres.length > 0 && (
          <Card icon={<FaTags className="text-lime-300" />} title="Genres">
            <ul className="flex flex-wrap gap-1.5">
              {song.genres.map((genre) => (
                <li
                  key={genre}
                  className="rounded bg-white/[0.08] px-2.5 py-1 text-xs font-medium text-neutral-200"
                >
                  {genre}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
