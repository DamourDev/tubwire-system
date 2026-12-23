import { createContext, useContext, useEffect, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getApiOrigin } from '../services/api';

const SocketContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();

  const socket = useMemo(() => {
    if (!isAuthenticated || !token) return null;
    return io(import.meta.env.VITE_SOCKET_URL || getApiOrigin(), {
      auth: { token },
      autoConnect: false,
    });
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [socket]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
