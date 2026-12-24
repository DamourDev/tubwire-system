/**
 * NotificationsPage — in-app notifications inside AppShell.
 * Mark one / all read, delete, clear all, and open the referenced issue
 * (citizens and admins: /issue/:id, leaders: /leader?issue=:id).
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { SkeletonCard } from '../../components/common/Skeleton';
import { getRoleType } from '../../components/layout/navConfig';
import { errorMessage } from '../../utils/apiErrors';

const TYPE_META = {
  status_update: { icon: 'update', colour: 'text-blue-700 bg-blue-50 border-blue-200' },
  new_note: { icon: 'forum', colour: 'text-brand bg-brand-soft border-brand/20' },
  escalation: { icon: 'arrow_upward', colour: 'text-purple-700 bg-purple-50 border-purple-200' },
  system: { icon: 'warning', colour: 'text-amber-700 bg-amber-50 border-amber-200' },
};
const DEFAULT_META = { icon: 'notifications', colour: 'text-on-surface-variant bg-surface border-outline-variant' };

function timeAgo(dateString, t) {
  const secs = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (secs < 60) return t('notif.justNow');
  const mins = Math.floor(secs / 60);
  if (mins < 60) return t('notif.minutes', '{n}m ago', { n: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('notif.hours', '{n}h ago', { n: hrs });
  return t('notif.days', '{n}d ago', { n: Math.floor(hrs / 24) });
}

function NotificationCard({ notification, onOpen, onRead, onDelete, t }) {
  const { icon, colour } = TYPE_META[notification.type] ?? DEFAULT_META;
  const linked = Boolean(notification.issueId);
  return (
    <li className={`relative flex items-start gap-2 overflow-hidden rounded-2xl border p-3 ${notification.read ? 'border-outline-variant bg-white' : 'border-navy/30 bg-navy-soft/50 shadow-card'}`}>
      {!notification.read && <span className="absolute inset-y-0 left-0 w-1 bg-navy" aria-hidden="true" />}
      <button
        type="button"
        onClick={() => onOpen(notification)}
        disabled={!linked && notification.read}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left disabled:cursor-default"
        aria-label={`${notification.title}. ${linked ? t('notif.open') : ''}`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${colour}`}>
          <span className="material-symbols-outlined icon-fill" aria-hidden="true">{icon}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className={`break-words text-sm leading-snug ${notification.read ? 'font-medium text-on-surface' : 'font-bold text-on-background'}`}>{notification.title}</span>
            <span className="shrink-0 text-xs text-on-surface-variant">{timeAgo(notification.createdAt, t)}</span>
          </span>
          <span className="mt-0.5 block break-words text-sm text-on-surface-variant">{notification.message}</span>
        </span>
      </button>
      <div className="flex shrink-0 flex-col">
        {!notification.read && (
          <button type="button" onClick={() => onRead(notification._id)} aria-label={t('notif.markRead')} title={t('notif.markRead')} className="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">done</span>
          </button>
        )}
        <button type="button" onClick={() => onDelete(notification._id)} aria-label={t('notif.delete')} title={t('notif.delete')} className="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-danger-container hover:text-danger">
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">delete</span>
        </button>
      </div>
    </li>
  );
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const socket = useSocket();
  const navigate = useNavigate();
  const [state, setState] = useState({ key: 0, list: [], failed: false });
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get('/notifications')
      .then(({ data }) => { if (!cancelled) setState({ key: tick, list: data?.data?.notifications ?? [], failed: false }); })
      .catch(() => { if (!cancelled) setState({ key: tick, list: [], failed: true }); });
    return () => { cancelled = true; };
  }, [tick]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (notification) => setState((s) => ({ ...s, list: [notification, ...s.list] }));
    socket.on('new_notification', onNew);
    return () => socket.off('new_notification', onNew);
  }, [socket]);

  const loading = state.key !== tick;
  const list = state.list;
  const unread = list.filter((n) => !n.read).length;
  const patchList = useCallback((fn) => setState((s) => ({ ...s, list: fn(s.list) })), []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      patchList((l) => l.map((n) => (n._id === id ? { ...n, read: true } : n)));
    } catch (err) {
      toast.error(errorMessage(err, t('notif.failed')));
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await api.patch('/notifications/read-all');
      patchList((l) => l.map((n) => ({ ...n, read: true })));
    } catch (err) {
      toast.error(errorMessage(err, t('notif.failed')));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      patchList((l) => l.filter((n) => n._id !== id));
    } catch (err) {
      toast.error(errorMessage(err, t('notif.failed')));
    }
  };

  const clearAll = async () => {
    setBusy(true);
    try {
      await api.delete('/notifications');
      patchList(() => []);
      toast.success(t('notif.cleared'));
    } catch (err) {
      toast.error(errorMessage(err, t('notif.failed')));
    } finally {
      setBusy(false);
      setConfirmClear(false);
    }
  };

  const open = async (notification) => {
    if (!notification.read) markRead(notification._id);
    const id = notification.issueId?._id ?? notification.issueId;
    if (!id) return;
    navigate(getRoleType(user?.role) === 'leader' ? `/leader?issue=${id}` : `/issue/${id}`);
  };

  return (
    <AppShell title={t('nav.notifications')}>
      <div className="mx-auto max-w-3xl space-y-4">
        {list.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-on-surface-variant" data-testid="unread-count">
              {unread > 0 ? t('notif.unread', '{n} unread', { n: unread }) : t('notif.allCaughtUp')}
            </p>
            <div className="flex gap-2">
              {unread > 0 && (
                <button type="button" onClick={markAll} disabled={busy} className="btn-secondary min-h-10">
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">done_all</span>{t('notif.markAll')}
                </button>
              )}
              <button type="button" onClick={() => setConfirmClear(true)} disabled={busy} className="btn-secondary min-h-10 text-danger">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">delete_sweep</span>{t('notif.clearAll')}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
        ) : state.failed ? (
          <EmptyState icon="cloud_off" title={t('notif.loadFailed')} actionLabel={t('common.retry')} onAction={() => setTick((n) => n + 1)} />
        ) : list.length === 0 ? (
          <EmptyState icon="notifications_off" title={t('notif.empty.title')} description={t('notif.empty.body')} />
        ) : (
          <ul className="space-y-2" data-testid="notification-list">
            {list.map((n) => <NotificationCard key={n._id} notification={n} onOpen={open} onRead={markRead} onDelete={remove} t={t} />)}
          </ul>
        )}
      </div>

      {confirmClear && (
        <ConfirmDialog
          title={t('notif.clearTitle')}
          message={t('notif.clearBody')}
          confirmLabel={t('notif.clearAll')}
          danger
          busy={busy}
          onConfirm={clearAll}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </AppShell>
  );
}
