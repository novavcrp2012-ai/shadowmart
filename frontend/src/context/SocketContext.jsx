import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

/**
 * Socket.IO is a self-hosted-only nice-to-have (see hooks/usePolling.js
 * for why). On Vercel there's no persistent server to connect to, so
 * this is intentionally capped to a handful of quiet retries instead of
 * reconnecting forever — pages fall back to polling regardless.
 */
export function SocketProvider({ children }) {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const s = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      reconnectionAttempts: 3,
      timeout: 4000,
    });
    s.on('connect_error', () => {
      // Expected on Vercel (no persistent Socket.IO server) — safe to ignore, polling covers it
    });
    setSocket(s);
    return () => s.disconnect();
  }, []);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
