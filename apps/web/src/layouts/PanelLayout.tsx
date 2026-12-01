import { useEffect } from 'react';
import { Outlet } from 'react-router';
import NowPlayingPanel from '../components/songs/NowPlayingPanel';
import LibrarySidebar from '../features/library/LibrarySidebar';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchArtist } from '../store/player/playerThunks';
import { GUTTER } from '../utils/helpers';

const PANEL = 'no-scrollbar min-h-0 overflow-y-auto rounded-md bg-neutral-900';

// Spotify-style shell: library on the left and now playing on the right stay put,
// the middle panel shows the current route
export default function PanelLayout() {
  const dispatch = useAppDispatch();
  const { current: playing, artist } = useAppSelector((s) => s.player);
  const artistName = playing?.artist;
  useEffect(() => {
    if (artistName) void dispatch(fetchArtist(artistName));
  }, [dispatch, artistName]);

  return (
    // Fills the screen between the navbar and the player bar, with the navbar's side padding
    <div
      className={`grid gap-2 bg-black py-2 ${GUTTER} md:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)_22rem] ${playing ? 'h-[calc(100dvh-9rem)]' : 'h-[calc(100dvh-4rem)]'}`}
    >
      <aside className={`hidden md:block ${PANEL}`}>
        <LibrarySidebar />
      </aside>

      <section aria-label="Main" className={PANEL}>
        <Outlet />
      </section>

      <aside aria-label="Now playing" className={`hidden xl:block ${PANEL}`}>
        <NowPlayingPanel song={playing} artist={artist} />
      </aside>
    </div>
  );
}
