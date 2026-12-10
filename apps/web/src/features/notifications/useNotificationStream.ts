import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { notificationReceived } from '../../store/notifications/notificationsSlice';
import { fetchNotifications } from '../../store/notifications/notificationsThunks';
import type { AppNotification } from '../../types/notification';

// Server-sent events: one long-lived request the server pushes new notifications down.
// It's a stream, not a request/response, so it uses the browser's EventSource rather than axios
const STREAM_URL = '/api/notifications/stream';

/** While logged in, keeps the bell up to date: live pushes, plus a catch-up on every (re)connect */
export const useNotificationStream = () => {
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector((s) => s.auth.status === 'authenticated');
  useEffect(() => {
    if (!authenticated) return;
    const source = new EventSource(STREAM_URL, { withCredentials: true });
    // Also after a dropped connection: anything sent meanwhile is in the database
    source.onopen = () => void dispatch(fetchNotifications());
    source.onmessage = ({ data }: MessageEvent<string>) =>
      dispatch(notificationReceived(JSON.parse(data) as AppNotification));
    return () => source.close();
  }, [dispatch, authenticated]);
};
