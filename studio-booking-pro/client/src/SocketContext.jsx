import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getToken, api } from './api';

const Ctx = createContext({ socket: null, unread: 0, toast: null, refreshUnread: () => {} });
export const useRealtime = () => useContext(Ctx);

// One WebSocket connection per logged-in user. Pushes live notifications (bell counter + toast).
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const timer = useRef();

  const refreshUnread = () => api('/notifications', { query: { limit: 1 } }).then(d => setUnread(d.unread)).catch(() => {});

  useEffect(() => {
    if (!user) { setSocket(null); setUnread(0); return; }
    refreshUnread();
    const s = io({ auth: cb => cb({ token: getToken() }) });
    s.on('notification', n => {
      setUnread(u => u + 1); setToast(n.message);
      clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 6000);
    });
    setSocket(s);
    return () => { s.disconnect(); };
  }, [user && user.id]);   // eslint-disable-line

  return (
    <Ctx.Provider value={{ socket, unread, setUnread, toast, refreshUnread }}>
      {children}
      <div aria-live="polite" className="toast-region">{toast && <div className="toast">{toast}</div>}</div>
    </Ctx.Provider>
  );
}
