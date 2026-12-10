import type { AppNotification } from '../../types/notification';
import { makeStore } from '../index';
import { notificationReceived } from './notificationsSlice';
import { fetchNotifications, markNotificationsRead } from './notificationsThunks';

const notification = (id: number, read = false): AppNotification => ({
  id,
  type: 'new_song',
  read,
  createdAt: '2026-12-10T10:00:00.000Z',
  actor: { name: 'justin' },
  song: { id: `song-${id}`, title: `Song ${id}` },
});

describe('notifications slice', () => {
  it('a live notification goes on top and counts as unread', () => {
    const store = makeStore();
    store.dispatch(
      fetchNotifications.fulfilled({ items: [notification(1, true)], unread: 0 }, 'r'),
    );
    store.dispatch(notificationReceived(notification(2)));
    const { items, unread } = store.getState().notifications;
    expect(items.map(({ id }) => id)).toEqual([2, 1]);
    expect(unread).toBe(1);
  });

  it('one already loaded by a catch-up fetch is not counted twice', () => {
    const store = makeStore();
    store.dispatch(fetchNotifications.fulfilled({ items: [notification(2)], unread: 1 }, 'r'));
    store.dispatch(notificationReceived(notification(2)));
    expect(store.getState().notifications).toMatchObject({ unread: 1 });
    expect(store.getState().notifications.items).toHaveLength(1);
  });

  it('marking read clears the count straight away', () => {
    const store = makeStore();
    store.dispatch(fetchNotifications.fulfilled({ items: [notification(1)], unread: 1 }, 'r'));
    store.dispatch(markNotificationsRead.pending('r'));
    expect(store.getState().notifications.unread).toBe(0);
    expect(store.getState().notifications.items[0].read).toBe(true);
  });
});
