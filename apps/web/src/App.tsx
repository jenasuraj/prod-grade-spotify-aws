import { useState } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, type RouteObject } from 'react-router';
import AuthPage from './features/auth/AuthPage';
import GuestRoute from './features/auth/GuestRoute';
import ProtectedRoute from './features/auth/ProtectedRoute';
import DummyPage from './features/dummy/DummyPage';
import HealthPage from './features/health/HealthPage';
import HomePage from './features/home/HomePage';
import LikedSongsPage from './features/library/LikedSongsPage';
import CreatePlaylistPage from './features/playlists/CreatePlaylistPage';
import PlaylistPage from './features/playlists/PlaylistPage';
import ProfilePage from './features/profile/ProfilePage';
import UploadSongPage from './features/songs/UploadSongPage';
import Layout from './layouts/Layout';
import PanelLayout from './layouts/PanelLayout';


const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { element: <GuestRoute />, children: [{ path: '/login', element: <AuthPage /> }] },
      {
        element: <ProtectedRoute />,
        children: [
          // Library and now playing panels around these pages
          {
            element: <PanelLayout />,
            children: [
              { path: '/', element: <HomePage /> },
              { path: '/collection/tracks', element: <LikedSongsPage /> },
              { path: '/playlist/new', element: <CreatePlaylistPage /> },
              { path: '/playlist/:id', element: <PlaylistPage /> },
            ],
          },
          { path: '/health', element: <HealthPage /> },
          { path: '/songs/new', element: <UploadSongPage /> },
        ],
      },
      // Public, for practising git conflicts
      { path: '/dummy', element: <DummyPage /> },
      // Public: a profile, e.g. /suraj. Fixed paths above win over this one
      { path: '/:name', element: <ProfilePage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export default function App() {
  const [router] = useState(() => createBrowserRouter(routes));
  return <RouterProvider router={router} />;
}