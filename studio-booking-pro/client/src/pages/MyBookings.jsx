import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtHour, money } from '../api';
import { Alert, Pagination } from '../components/Common';

export default function MyBookings() {
  const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [res, setRes] = useState(null); const [msg, setMsg] = useState({ kind: '', text: '' });
  const load = useCallback(() => api('/bookings/mine', { query: { status, page, limit: 8 } }).then(setRes).catch(e => setMsg({ kind: 'err', text: e.message })), [status, page]);
  useEffect(() => { load(); }, [load]);

  async function cancel(b) {
    if (!window.confirm(`Cancel ${b.studio.name} on ${b.date} at ${fmtHour(b.hour)}?`)) return;
    try { await api(`/bookings/${b._id}/cancel`, { method: 'PATCH' }); setMsg({ kind: 'ok', text: 'Booking cancelled.' }); load(); }
    catch (e) { setMsg({ kind: 'err', text: e.message }); }
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <h1>My bookings</h1>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <label htmlFor="st">Show</label>
      <select id="st" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} style={{ maxWidth: 200 }}>
        <option value="">All bookings</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select>
      {!res && <p className="empty" role="status">Loading…</p>}
      {res && res.total === 0 && <p className="empty">No bookings yet. <Link to="/">Book your first slot</Link>.</p>}
      {res && res.total > 0 && (
        <div className="table-wrap"><table>
          <caption className="sr">Your bookings</caption>
          <thead><tr><th>Studio</th><th>Date</th><th>Time</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{res.data.map(b => (
            <tr key={b._id}><td>{b.studio?.name}</td><td>{b.date}</td><td>{fmtHour(b.hour)}–{fmtHour(b.hour + 1)}</td><td>{money(b.price)}</td>
              <td><span className={'badge ' + b.status}>{b.status}</span></td>
              <td>{b.status === 'confirmed' && b.date >= today ? <button className="danger" onClick={() => cancel(b)}>Cancel booking</button> : '—'}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {res && <Pagination page={res.page} pages={res.pages} total={res.total} onPage={setPage} />}
    </>
  );
}
