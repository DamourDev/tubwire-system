/**
 * NotificationsPage — dynamic in-app notifications
 *
 * - Fetches notifications from GET /api/notifications
 * - Polls every 30 seconds for new notifications
 * - Supports: mark all read, mark single read, dismiss single, clear all
 * - Shows loading skeletons and empty state
 */

import { useState, useEffect, useCallback } from 'react';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';

/* ── Relative time helper ─────────────────────────────── */
function timeAgo(dateString) {
  const diff = Date.now() - new Date(dateString).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60)  return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* ── Icon / colour per notification type ──────────────── */
const TYPE_META = {
  status_update: { icon: 'update',       colour: 'text-blue-600 bg-blue-50 border-blue-200' },
  new_note:      { icon: 'forum',        colour: 'text-brand bg-brand-soft border-brand/20' },
  escalation:    { icon: 'arrow_upward', colour: 'text-purple-600 bg-purple-50 border-purple-200' },
  system:        { icon: 'warning',      colour: 'text-amber-600 bg-amber-50 border-amber-200' },
};
const DEFAULT_META = { icon: 'notifications', colour: 'text-on-surface-variant bg-surface border-outline-variant' };

/* ── Skeleton card ────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-outline-variant/50 bg-surface p-5 flex gap-4 animate-pulse">
      <div className="w-12 h-12 rounded-full bg-surface-container shrink-0" />
      <div className="flex-1 space-y-2 pt-1">
        <div className="h-4 bg-surface-container rounded w-1/2" />
        <div className="h-3 bg-surface-container rounded w-full" />
        <div className="h-3 bg-surface-container rounded w-2/3" />
      </div>
    </div>
  );
}

/* ── Single notification card ─────────────────────────── */
function NotificationCard({ notification, onRead, onDismiss }) {
  const { icon, colour } = TYPE_META[notification.type] ?? DEFAULT_META;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-5 transition-all hover:shadow-md
        ${notification.read ? 'bg-surface border-outline-variant/50' : 'bg-card border-brand/30 shadow-sm'}`}
    >
      {/* Unread indicator stripe */}
      {!notification.read && (
        <div className="absolute top-0 bottom-0 left-0 w-1 bg-brand rounded-l-2xl" />
      )}

      <div className="flex gap-4 items-start">
        {/* Icon */}
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${colour}`}>
          <span className="material-symbols-outlined icon-fill">{icon}</span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className={`font-semibold leading-snug ${notification.read ? 'text-on-surface' : 'text-on-background'}`}>
              {notification.title}
            </h3>
            <span className="text-xs text-on-surface-variant whitespace-nowrap shrink-0">
              {timeAgo(notification.createdAt)}
            </span>
          </div>
          <p className={`text-sm leading-relaxed ${notification.read ? 'text-on-surface-variant' : 'text-on-surface'}`}>
            {notification.message}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-1 shrink-0">
          {!notification.read && (
            <button
              onClick={() => onRead(notification._id)}
              title="Mark as read"
              className="w-11 h-11 flex items-center justify-center rounded-full
                         text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>done</span>
            </button>
          )}
          <button
            onClick={() => onDismiss(notification._id)}
            title="Dismiss"
            className="w-11 h-11 flex items-center justify-center rounded-full
                       text-on-surface-variant hover:bg-error-container hover:text-error transition-colors"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main page ────────────────────────────────────────── */
export default function NotificationsPage() {
  const socket = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError]                 = useState('');
  const [sidebarOpen, setSidebarOpen]     = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      const list = data?.data?.notifications ?? [];
      setNotifications(list);
      setError('');
    } catch (err) {
      setError('Could not load notifications. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!socket) return;
    
    const handleNewNotification = (notification) => {
      setNotifications(prev => [notification, ...prev]);
    };

    socket.on('new_notification', handleNewNotification);
    
    return () => {
      socket.off('new_notification', handleNewNotification);
    };
  }, [socket]);

  const handleMarkAllRead = async () => {
    setActionLoading(true);
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      /* silent */
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkOneRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
    } catch { /* silent */ }
  };
  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans">
      <AppHeader variant="subpage" title="Notifications" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="max-w-3xl mx-auto py-6 px-4 sm:px-6">

        {/* ── Header bar ──────────────────────────────── */}
        {notifications.length > 0 && (
          <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
            <p className="text-label-md text-on-surface-variant">
              {unreadCount > 0 ? (
                <span className="font-semibold text-on-background">{unreadCount} unread</span>
              ) : (
                'All caught up!'
              )}
            </p>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  disabled={actionLoading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold
                             bg-surface-container text-on-surface hover:bg-surface-variant
                             transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>done_all</span>
                  Mark all read
                </button>
              )}
              <button
                onClick={handleClearAll}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold
                           bg-error-container text-error hover:bg-error hover:text-on-error
                           transition-colors disabled:opacity-50"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>delete_sweep</span>
                Clear all
              </button>
            </div>
          </div>
        )}

        {/* ── Error state ──────────────────────────────── */}
        {error && (
          <div className="flex items-center gap-2 bg-error-container text-on-error-container
                          rounded-xl px-md py-sm text-body-md mb-4 animate-fade-in">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>error</span>
            {error}
            <button
              onClick={fetchNotifications}
              className="ml-auto text-label-md font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── Loading skeletons ────────────────────────── */}
        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : notifications.length === 0 ? (
          /* ── Empty state ──────────────────────────────── */
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="bg-surface-container text-on-surface-variant h-20 w-20 rounded-full
                            flex items-center justify-center mb-6 shadow-inner">
              <span className="material-symbols-outlined" style={{ fontSize: '40px' }}>notifications_off</span>
            </div>
            <h2 className="text-lg font-semibold mb-2">No notifications</h2>
            <p className="text-on-surface-variant max-w-xs">
              You'll be notified here when there are updates to your reports or new activity.
            </p>
          </div>
        ) : (
          /* ── Notification list ────────────────────────── */
          <div className="space-y-3">
            {notifications.map((notification) => (
              <NotificationCard
                key={notification._id}
                notification={notification}
                onRead={handleMarkOneRead}
                onDismiss={handleDismiss}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
