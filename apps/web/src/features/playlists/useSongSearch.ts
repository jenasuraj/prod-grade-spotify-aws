import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { searchSongs } from '../../store/search/searchThunks';

// Searches only once typing stops for this long, so each keystroke doesn't hit the api
const TYPING_DELAY = 500;

/** Songs matching what's typed, for picking songs to put in a playlist. Nothing typed, no results */
export const useSongSearch = (query: string) => {
  const dispatch = useAppDispatch();
  const results = useAppSelector((s) => s.search.results);
  const needle = query.trim();
  useEffect(() => {
    if (!needle) return;
    const timer = setTimeout(() => void dispatch(searchSongs(needle)), TYPING_DELAY);
    return () => clearTimeout(timer);
  }, [dispatch, needle]);
  return needle ? results : [];
};
