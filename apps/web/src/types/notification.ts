// GET /api/notifications, and each event on /api/notifications/stream
export interface AppNotification {
  id: number;
  type: 'new_song';
  read: boolean;
  createdAt: string;
  actor: { name: string };
  song: { id: string; title: string } | null; // null for kinds that aren't about a song
}

export interface NotificationsResponse {
  items: AppNotification[];
  unread: number;
}
