import { AudioLines, X } from 'lucide-react';
import { Link } from 'react-router';
import AudioPlayer from '../../components/songs/AudioPlayer';
import SongActions from '../../components/songs/SongActions';
import { useAppDispatch, useAppSelector } from '../../store';
import { loopToggled, playerClosed, queuePlayed } from '../../store/player/playerSlice';
import { likeSong } from '../../store/search/searchThunks';
import { artworkFor, GUTTER, shareLinkFor } from '../../utils/helpers';
import { useListenTracker } from './useListenTracker';
import { usePlayerStorage } from './usePlayerStorage';

// Fixed to the bottom of every page, so a song keeps playing while you browse
export default function NowPlayingBar() {
  const dispatch = useAppDispatch();
  const {
    current: song,
    queue,
    playlistId,
    loop,
    startAt,
    autoPlay,
  } = useAppSelector((s) => s.player);
  const liked = useAppSelector((s) => s.library.liked);
  const savePosition = usePlayerStorage();
  const handleListen = useListenTracker(song?.id, playlistId);
  if (!song) return null;
  // Previous and next walk the playlist it was played from; a song played on its own still
  // gets them if it's in your Liked Songs. Both wrap at the ends
  const list = queue ?? liked;
  const index = list.findIndex(({ id }) => id === song.id);
  const inList = index !== -1;
  const playAt = (i: number) =>
    dispatch(
      queuePlayed({
        songs: list,
        index: (i + list.length) % list.length,
        playlistId: playlistId ?? undefined,
      }),
    );
  // A finished song moves on to the next one; the list stops after the last
  const handleEnded = () => {
    if (inList && index < list.length - 1) playAt(index + 1);
  };

  return (
    // Same side padding as the navbar and the home panels, so all three line up
    <div
      className={`fixed inset-x-0 bottom-0 z-50 grid h-20 grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] items-center gap-4 border-t border-white/[0.06] bg-black/95 backdrop-blur-md sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] ${GUTTER}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {song.imageUrl ? (
          <img
            src={song.imageUrl}
            alt=""
            className="size-8 md:size-14 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <span
            className={`grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br md:size-14 ${artworkFor(song.id)}`}
          >
            <AudioLines className="size-6 text-white/70" />
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{song.title}</p>
          {song.artist && (
            <Link
              to={`/${song.artist}`}
              className="block truncate text-xs text-slate-400 hover:text-white hover:underline"
            >
              {song.artist}
            </Link>
          )}
        </div>
        <SongActions
          title={song.title}
          liked={liked.some(({ id }) => id === song.id)}
          onLike={() => void dispatch(likeSong(song.id))}
          onShare={() => navigator.clipboard.writeText(shareLinkFor(song.id))}
        />
      </div>
      {/* key: a new song remounts the player, so it starts from 0 and plays */}
      <AudioPlayer
        key={song.id}
        src={song.musicUrl}
        title={song.title}
        autoPlay={autoPlay}
        startAt={startAt}
        onSavePosition={savePosition}
        loop={loop}
        onLoopToggle={() => dispatch(loopToggled())}
        onPrevious={inList ? () => playAt(index - 1) : undefined}
        onNext={inList ? () => playAt(index + 1) : undefined}
        onEnded={handleEnded}
        onListen={handleListen}
      />
      <button
        type="button"
        onClick={() => dispatch(playerClosed())}
        aria-label="Close player"
        className="justify-self-end text-slate-400 transition hover:text-white"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
