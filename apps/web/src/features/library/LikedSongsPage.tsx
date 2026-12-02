import { FaHeart, FaPlay } from 'react-icons/fa';
import { LoaderCircle } from 'lucide-react';
import TrackTable from '../../components/songs/TrackTable';
import FormMessage from '../../components/ui/FormMessage';
import { useAppDispatch, useAppSelector } from '../../store';
import { queuePlayed } from '../../store/player/playerSlice';
import { APP_NAME, getInitials, LIKED_ARTWORK } from '../../utils/helpers';


// /collection/tracks, in the middle panel. Layout loads the list once you're logged in
export default function LikedSongsPage() {
  const dispatch = useAppDispatch();
  const me = useAppSelector((s) => s.auth.user);
  const { liked, loading, error } = useAppSelector((s) => s.library);
  const playingId = useAppSelector((s) => s.player.current?.id);
  const handlePlay = (index: number) => dispatch(queuePlayed({ songs: liked, index }));

  return (
    <div className="min-h-full bg-linear-to-b from-indigo-950/70 via-neutral-900 to-neutral-900">
      <title>{`Liked Songs — ${APP_NAME}`}</title>

      <header className="flex flex-col gap-6 bg-linear-to-b from-indigo-700/70 to-indigo-900/40 p-6 pt-14 sm:flex-row sm:items-end">
        <div
          className={`grid size-40 shrink-0 place-items-center rounded-md shadow-2xl shadow-black/50 lg:size-52 ${LIKED_ARTWORK}`}
        >
          <FaHeart className="size-16 text-white lg:size-20" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-white">Playlist</p>
          <h1 className="mt-2 font-display text-5xl font-bold tracking-tight text-white lg:text-7xl xl:text-8xl">
            Liked Songs
          </h1>
          <p className="mt-5 flex items-center gap-2 text-sm text-neutral-200">
            <span className="grid size-6 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-500 text-[10px] font-semibold text-white">
              {getInitials(me?.name ?? '')}
            </span>
            <span className="font-semibold text-white">{me?.name}</span> · {liked.length}{' '}
            {liked.length === 1 ? 'song' : 'songs'}
          </p>
        </div>
      </header>

      <div className="px-2 pb-8 sm:px-4">
        <div className="px-2 py-6">
          <button
            type="button"
            onClick={() => handlePlay(0)}
            disabled={!liked.length}
            aria-label="Play Liked Songs"
            className="grid size-14 place-items-center rounded-full bg-lime-300 text-ink-950 shadow-xl shadow-black/40 transition hover:scale-105 hover:bg-lime-200 disabled:opacity-40 disabled:hover:scale-100"
          >
            <FaPlay className="size-5 translate-x-0.5" />
          </button>
        </div>
        <FormMessage message={error} />
        {loading && !liked.length && (
          <div role="status" aria-label="Loading songs" className="grid place-items-center py-16">
            <LoaderCircle className="size-5 animate-spin text-neutral-500" />
          </div>
        )}
        {!loading && !liked.length && (
          <div className="py-16 text-center">
            <p className="font-display text-2xl font-semibold text-white">
              Songs you like will appear here
            </p>
            <p className="mt-2 text-sm text-neutral-400">
              Search for a song and tap the heart to save it.
            </p>
          </div>
        )}
        {liked.length > 0 && <TrackTable songs={liked} playingId={playingId} onPlay={handlePlay} />}
      </div>
    </div>
  );
}
