import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { fetchNotifications } from '../../store/notifications/notificationsThunks';
import type { AppNotification } from '../../types/notification';
import NotificationBell from './NotificationBell';

const mockNavigate = jest.fn();

// react-router 8 uses import.meta, which Jest can't load in CommonJS mode
jest.mock('react-router', () => ({ useNavigate: () => mockNavigate }));

const notification = (id: number, read: boolean): AppNotification => ({
  id,
  type: 'new_song',
  read,
  createdAt: new Date().toISOString(),
  actor: { name: 'justin' },
  song: { id: `song-${id}`, title: `Song ${id}` },
});

const renderBell = (items: AppNotification[], unread: number) => {
  const store = makeStore();
  store.dispatch(fetchNotifications.fulfilled({ items, unread }, 'r'));
  render(
    <Provider store={store}>
      <NotificationBell />
    </Provider>,
  );
  return store;
};

describe('NotificationBell', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows the unread count, and opening it marks everything read', async () => {
    const patch = jest.spyOn(api, 'patch').mockResolvedValue({ data: {} });
    const store = renderBell([notification(2, false), notification(1, true)], 1);
    await userEvent.click(screen.getByRole('button', { name: 'Notifications, 1 unread' }));
    expect(patch).toHaveBeenCalledWith('/notifications/read');
    expect(store.getState().notifications.unread).toBe(0);
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toHaveTextContent(
      'justin released Song 2',
    );
  });

  it('a notification opens its song in the player through the share link', async () => {
    jest.spyOn(api, 'patch').mockResolvedValue({ data: {} });
    renderBell([notification(2, false)], 1);
    await userEvent.click(screen.getByRole('button', { name: /Notifications/ }));
    await userEvent.click(screen.getByRole('button', { name: /justin released Song 2/ }));
    expect(mockNavigate).toHaveBeenCalledWith('/?shareId=song-2');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('with nothing yet, it says what will show up', async () => {
    const patch = jest.spyOn(api, 'patch');
    renderBell([], 0);
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText(/New songs from artists you follow/)).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });
});
