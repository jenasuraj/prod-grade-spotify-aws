import { Bell } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../store';
import { markNotificationsRead } from '../../store/notifications/notificationsThunks';
import { artworkFor, getInitials, timeAgo } from '../../utils/helpers';
import { useDismiss } from '../navbar/useDismiss';

// The navbar bell: a badge with the unread count, and the latest notifications under it
export default function NotificationBell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { items, unread } = useAppSelector((s) => s.notifications);
  const [open, setOpen] = useState(false);
  // Opening marks everything read, so the ones that were new are remembered for highlighting
  const [fresh, setFresh] = useState<number[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const handleToggle = () => {
    if (!open && unread) {
      setFresh(items.filter(({ read }) => !read).map(({ id }) => id));
      void dispatch(markNotificationsRead());
    }
    setOpen(!open);
  };
  // The same link as sharing a song: the player picks it up from the url
  const handleOpen = (songId: string) => {
    close();
    void navigate(`/?shareId=${songId}`);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative grid size-8 place-items-center text-zinc-400 transition-colors hover:text-white"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-lime-300 px-1 text-[10px] font-bold text-ink-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute top-full right-0 mt-2 w-80 rounded-md bg-zinc-800 p-1 shadow-2xl shadow-black/60"
        >
          {items.length ? (
            <ul className="no-scrollbar max-h-96 overflow-y-auto">
              {items.map(({ id, actor, song, createdAt }) => (
                <li key={id}>
                  <button
                    type="button"
                    disabled={!song}
                    onClick={() => song && handleOpen(song.id)}
                    className={`flex w-full items-start gap-3 rounded-sm px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/10 ${fresh.includes(id) ? 'bg-white/[0.06]' : ''}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full bg-linear-to-br text-[11px] font-semibold text-white ${artworkFor(actor.name)}`}
                    >
                      {getInitials(actor.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="font-semibold text-white">{actor.name}</span> released{' '}
                      <span className="font-semibold text-white">{song?.title ?? 'a song'}</span>
                      <span className="block text-xs text-zinc-400">{timeAgo(createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-sm text-zinc-400">
              New songs from artists you follow show up here.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
