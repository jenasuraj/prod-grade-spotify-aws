import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch } from '../../store';
import { recordListen } from '../../store/player/playerThunks';

// Sent a minute at a time, so a 3:40 song makes 4 calls: 60 + 60 + 60 + 40
const SEND_EVERY = 60;

/** Counts the seconds the song really plays (not paused, not skipped over) and sends them for the charts */
export const useListenTracker = (songId: string | undefined, playlistId: string | null) => {
  const dispatch = useAppDispatch();
  // A ref, not state: it changes several times a second and nothing on screen shows it
  const heard = useRef(0);
  const send = useCallback(
    (id: string, from: string | null) => {
      const seconds = Math.round(heard.current);
      heard.current = 0;
      if (seconds >= 1) void dispatch(recordListen({ songId: id, seconds, playlistId: from }));
    },
    [dispatch],
  );
  // When the song changes or the player closes, whatever is left of the last minute is sent too
  useEffect(() => {
    if (!songId) return;
    heard.current = 0;
    return () => send(songId, playlistId);
  }, [songId, playlistId, send]);
  return useCallback(
    (seconds: number) => {
      heard.current += seconds;
      if (songId && heard.current >= SEND_EVERY) send(songId, playlistId);
    },
    [songId, playlistId, send],
  );
};
