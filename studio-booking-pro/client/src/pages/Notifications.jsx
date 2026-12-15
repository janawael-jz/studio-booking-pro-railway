import { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { useRealtime } from '../SocketContext';
import { Alert, Pagination } from '../components/Common';

export default function Notifications() {
  const { setUnread, socket } = useRealtime();
  const [page, setPage] = useState(1); const [res, setRes] = useState(null); const [error, setError] = useState('');
  const load = useCallback(() => api('/notifications', { query: { page, limit: 10 } }).then(d => { setRes(d); setUnread(d.unread); }).catch(e => setError(e.message)), [page, setUnread]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!socket) return; socket.on('notification', load); return () => socket.off('notification', load); }, [socket, load]);

  const readAll = async () => { await api('/notifications/read-all', { method: 'PATCH' }); load(); };
  const readOne = async n => { if (!n.read) { await api(`/notifications/${n._id}/read`, { method: 'PATCH' }); load(); } };
  return (
    <>
      <h1>Notifications</h1>
      <Alert>{error}</Alert>
      {res && res.unread > 0 && <button className="ghost" onClick={readAll}>Mark all as read ({res.unread})</button>}
      {!res && <p className="empty" role="status">Loading…</p>}
      {res && res.total === 0 && <p className="empty">Nothing yet. Booking updates and reminders appear here.</p>}
      <ul className="notes">{res && res.data.map(n => (
        <li key={n._id} className={n.read ? '' : 'unread'}>
          <button className="linklike" onClick={() => readOne(n)}>{n.message}</button>
          <small className="muted">{new Date(n.createdAt).toLocaleString()}</small>
        </li>))}</ul>
      {res && <Pagination page={res.page} pages={res.pages} total={res.total} onPage={setPage} />}
    </>
  );
}
