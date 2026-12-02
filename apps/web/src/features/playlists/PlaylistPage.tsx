import { Heart, LoaderCircle } from 'lucide-react';
import { useEffect } from 'react';
import { FaPlay } from 'react-icons/fa';
import { Link, useParams } from 'react-router';
import PlaylistCover from '../../components/playlists/PlaylistCover';
import TrackTable from '../../components/songs/TrackTable';
import FormMessage from '../../components/ui/FormMessage';
import { useAppDispatch, useAppSelector } from '../../store';
import { queuePlayed } from '../../store/player/playerSlice';
import { fetchPlaylist, likePlaylist } from '../../store/playlists/playlistsThunks';
import { APP_NAME, artworkFor, getInitials } from '../../utils/helpers';
import AddSongsPanel from './AddSongsPanel';

// /playlist/:id in the middle panel; playing from here gives the player previous/next in this order
export default function PlaylistPage() {
  const { id = '' } = useParams();
  const dispatch = useAppDispatch();
  const { current: playlist, loading, error } = useAppSelector((s) => s.playlists);
  const playingId = useAppSelector((s) => s.player.current?.id);
  const me = useAppSelector((s) => s.auth.user?.name);
  useEffect(() => {
    void dispatch(fetchPlaylist(id));
  }, [dispatch, id]);
  if (loading || (!playlist && !error))
    return (
      <div role="status" aria-label="Loading playlist" className="grid h-full place-items-center">
        <LoaderCircle className="size-6 animate-spin text-neutral-500" />
      </div>
    );
  if (!playlist)
    return (
      <div className="p-6">
        <FormMessage message={error} />
      </div>
    );
  const { songs, name, description, owner, songCount, covers, liked } = playlist;
  const handlePlay = (index: number) =>
    dispatch(queuePlayed({ songs, index, playlistId: playlist.id }));

  return (
    <div className="relative isolate min-h-full">
      <title>{`${name} — ${APP_NAME}`}</title>
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 -z-10 h-96 bg-linear-to-br opacity-30 ${artworkFor(playlist.id)}`}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-96 bg-linear-to-b from-transparent to-neutral-900"
      />

      <header className="flex flex-col gap-6 p-6 pt-14 sm:flex-row sm:items-end">
        <PlaylistCover
          id={playlist.id}
          covers={covers}
          className="size-40 shrink-0 rounded-md shadow-2xl shadow-black/50 lg:size-52"
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-white">Playlist</p>
          <h1 className="mt-2 truncate font-display text-5xl font-bold tracking-tight text-white lg:text-7xl">
            {name}
          </h1>
          {description && <p className="mt-3 text-sm text-neutral-300">{description}</p>}
          <p className="mt-4 flex items-center gap-2 text-sm text-neutral-200">
            <span
              className={`grid size-6 place-items-center rounded-full bg-linear-to-br text-[10px] font-semibold text-white ${artworkFor(owner)}`}
            >
              {getInitials(owner)}
            </span>
            <Link to={`/${owner}`} className="font-semibold text-white hover:underline">
              {owner}
            </Link>
            · {songCount} {songCount === 1 ? 'song' : 'songs'}
          </p>
        </div>
      </header>

      <div className="px-2 pb-8 sm:px-4">
        <div className="flex items-center gap-6 px-2 py-6">
          <button
            type="button"
            onClick={() => handlePlay(0)}
            disabled={!songs.length}
            aria-label={`Play ${name}`}
            className="grid size-14 place-items-center rounded-full bg-lime-300 text-ink-950 shadow-xl shadow-black/40 transition hover:scale-105 hover:bg-lime-200 disabled:opacity-40 disabled:hover:scale-100"
          >
            <FaPlay className="size-5 translate-x-0.5" />
          </button>
          <button
            type="button"
            onClick={() => void dispatch(likePlaylist(playlist.id))}
            aria-pressed={liked}
            aria-label={`${liked ? 'Unlike' : 'Like'} ${name}`}
            className="text-neutral-400 transition hover:scale-105 hover:text-white"
          >
            <Heart className={`size-8 ${liked ? 'fill-lime-300 text-lime-300' : ''}`} />
          </button>
        </div>
        {songs.length ? (
          <TrackTable songs={songs} playingId={playingId} onPlay={handlePlay} />
        ) : (
          <p className="py-16 text-center text-sm text-neutral-400">This playlist is empty.</p>
        )}
        {/* Only the owner can add songs; the server refuses anyone else too */}
        {owner === me && <AddSongsPanel playlist={playlist} />}
      </div>
    </div>
  );
}
