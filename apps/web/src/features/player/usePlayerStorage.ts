import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { restoreSong } from '../../store/player/playerThunks';
import type { SavedPlayer } from '../../types/song';

// One key for the whole player: replaced on every song change, removed when the player closes
export const PLAYER_KEY = 'player';

// Storage can be blocked (private mode, cleared site data); the player then just isn't remembered
const read = (): SavedPlayer | null => {
  try {
    const raw = localStorage.getItem(PLAYER_KEY);
    return raw ? (JSON.parse(raw) as SavedPlayer) : null;
  } catch {
    return null;
  }
};

const write = (saved: SavedPlayer | null) => {
  try {
    if (saved) localStorage.setItem(PLAYER_KEY, JSON.stringify(saved));
    else localStorage.removeItem(PLAYER_KEY);
  } catch {
    // Same as read: nothing is remembered
  }
};

/** Keeps the player bar's song across reloads. Returns the function that saves the position */
export const usePlayerStorage = () => {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.auth.status);
  const { current, loop, startAt } = useAppSelector((s) => s.player);
  const restored = useRef(false);
  // Once the session is known: logged in brings the saved song back, logged out forgets it
  useEffect(() => {
    if (status === 'loading' || restored.current) return;
    restored.current = true;
    const saved = read();
    if (!saved) return;
    if (status === 'unauthenticated') return write(null);
    void dispatch(restoreSong(saved)).then((result) => {
      if (restoreSong.rejected.match(result)) write(null);
    });
  }, [dispatch, status]);
  // A new song replaces the key, the same song keeps its saved position, no song removes it
  useEffect(() => {
    if (!restored.current) return;
    if (!current) return write(null);
    const saved = read();
    const position = saved?.id === current.id ? saved.position : startAt;
    write({ id: current.id, position, loop });
  }, [current, loop, startAt]);
  return useCallback((position: number) => {
    const saved = read();
    if (saved) write({ ...saved, position });
  }, []);
};
