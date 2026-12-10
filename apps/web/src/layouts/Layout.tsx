import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useSessionCheck } from '../features/auth/useSessionCheck';
import Navbar from '../features/navbar/Navbar';
import { useNotificationStream } from '../features/notifications/useNotificationStream';
import NowPlayingBar from '../features/player/NowPlayingBar';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchLikedSongs } from '../store/library/libraryThunks';
import { fetchMyPlaylists } from '../store/playlists/playlistsThunks';

export default function Layout() {
  useSessionCheck();
  useNotificationStream();
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector((s) => s.auth.status === 'authenticated');
  const playing = useAppSelector((s) => !!s.player.current);
  // Loaded once per login for the sidebar, the Liked Songs page and the player's next/previous

  useEffect(() => {
    if (!authenticated) return;
    void dispatch(fetchLikedSongs());
    void dispatch(fetchMyPlaylists());
  }, [dispatch, authenticated]);

  return (
    <>
      <Navbar />
      {/* Room at the bottom so the player bar never covers the end of a page */}
      <main className={`min-h-screen overflow-x-clip pt-16 ${playing ? 'pb-20' : ''}`}>
        <Outlet />
      </main>
      <NowPlayingBar />
    </>
  );
}
