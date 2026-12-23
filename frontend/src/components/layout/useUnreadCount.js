import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';

/** Live unread-notification count: fetched on navigation, polled, bumped by socket events. */
export default function useUnreadCount(enabled = true) {
  const [count, setCount] = useState(0);
  const socket = useSocket();
  const { pathname } = useLocation();

  const refresh = useCallback(() => {
    api.get('/notifications')
      .then(({ data }) => {
        const list = data?.data?.notifications ?? [];
        setCount(list.filter((n) => n.read === false).length);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [enabled, refresh, pathname]);

  useEffect(() => {
    if (!enabled || !socket) return undefined;
    const bump = () => setCount((c) => c + 1);
    socket.on('new_notification', bump);
    return () => socket.off('new_notification', bump);
  }, [enabled, socket]);

  return count;
}
