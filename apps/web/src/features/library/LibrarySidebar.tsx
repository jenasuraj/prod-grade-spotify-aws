import { FaHeart, FaPlus, FaThumbtack } from 'react-icons/fa';
import { VscLibrary } from 'react-icons/vsc';
import { Link, NavLink } from 'react-router';
import PlaylistCover from '../../components/playlists/PlaylistCover';
import { useAppSelector } from '../../store';
import { LIKED_ARTWORK } from '../../utils/helpers';



const ITEM = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md p-2 transition hover:bg-white/[0.06] ${isActive ? 'bg-white/[0.08]' : ''}`;

const songs = (count: number) => `${count} ${count === 1 ? 'song' : 'songs'}`;



// Left panel of the panel layout: Liked Songs pinned first, then your playlists, like on Spotify
export default function LibrarySidebar() {
  
  const likedCount = useAppSelector((s) => s.library.liked.length);
  const playlists = useAppSelector((s) => s.playlists.mine);

  return (
    <nav aria-label="Your library" className="p-2">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <h2 className="flex items-center gap-2.5 font-display font-semibold text-white">
          <VscLibrary className="size-5" /> Your Library
        </h2>
        <Link
          to="/playlist/new"
          className="flex items-center gap-2 rounded-full bg-white/[0.08] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.14]"
        >
          <FaPlus className="size-3" /> Create
        </Link>
      </div>
      <NavLink to="/collection/tracks" className={(state) => `mt-10 ${ITEM(state)}`}>
        <span className={`grid size-12 shrink-0 place-items-center rounded ${LIKED_ARTWORK}`}>
          <FaHeart className="size-4 text-white" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium text-white">Liked Songs</span>
          <span className="flex items-center gap-1.5 text-sm text-neutral-400">
            <FaThumbtack className="size-3 rotate-45 text-lime-300" /> Playlist ·{' '}
            {songs(likedCount)}
          </span>
        </span>
      </NavLink>
      {playlists.map(({ id, name, songCount, covers }) => (
        <NavLink key={id} to={`/playlist/${id}`} className={ITEM}>
          <PlaylistCover id={id} covers={covers} className="size-12 shrink-0 rounded" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-white">{name}</span>
            <span className="block truncate text-sm text-neutral-400">
              Playlist · {songs(songCount)}
            </span>
          </span>
        </NavLink>
      ))}
    </nav>
  );
}