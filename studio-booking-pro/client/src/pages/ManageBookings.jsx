import { useEffect, useState, useCallback } from 'react';
import { api, fmtHour, money } from '../api';
import { Alert, Pagination, useDebounced } from '../components/Common';

const empty = { status: '', studio: '', from: '', to: '', q: '', sort: 'date_desc' };

export default function ManageBookings() {
  const [f, setF] = useState(empty); const [page, setPage] = useState(1);
  const [studios, setStudios] = useState([]); const [res, setRes] = useState(null);
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const q = useDebounced(f.q);
  useEffect(() => { api('/studios/manage/all').then(setStudios).catch(() => {}); }, []);
  useEffect(() => { setPage(1); }, [q, f.status, f.studio, f.from, f.to, f.sort]);

  const query = { status: f.status, studio: f.studio, from: f.from, to: f.to, q, sort: f.sort };
  const load = useCallback(() => api('/bookings', { query: { ...query, page, limit: 10 } }).then(setRes).catch(e => setMsg({ kind: 'err', text: e.message })),
    [q, f.status, f.studio, f.from, f.to, f.sort, page]);   // eslint-disable-line
  useEffect(() => { load(); }, [load]);

  async function cancel(b) {
    if (!window.confirm(`Cancel booking for ${b.user?.name} (${b.studio?.name}, ${b.date} ${fmtHour(b.hour)})? The user will be notified.`)) return;
    try { await api(`/bookings/${b._id}/cancel`, { method: 'PATCH' }); setMsg({ kind: 'ok', text: 'Booking cancelled and user notified.' }); load(); }
    catch (e) { setMsg({ kind: 'err', text: e.message }); }
  }
  async function exportCsv() {
    try {
      const r = await api('/bookings/export/csv', { query, raw: true });
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: 'bookings.csv' }); a.click(); URL.revokeObjectURL(url);
    } catch (e) { setMsg({ kind: 'err', text: e.message }); }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <h1>All bookings</h1>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <form className="filters card" onSubmit={e => e.preventDefault()} aria-label="Filter bookings">
        <div><label htmlFor="fq">Member name or email</label><input id="fq" value={f.q} onChange={set('q')} /></div>
        <div><label htmlFor="fs">Studio</label><select id="fs" value={f.studio} onChange={set('studio')}><option value="">All studios</option>{studios.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></div>
        <div><label htmlFor="fst">Status</label><select id="fst" value={f.status} onChange={set('status')}><option value="">Any</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select></div>
        <div><label htmlFor="ff">From date</label><input id="ff" type="date" value={f.from} onChange={set('from')} /></div>
        <div><label htmlFor="ft">To date</label><input id="ft" type="date" value={f.to} onChange={set('to')} /></div>
        <div><label htmlFor="fo">Sort</label><select id="fo" value={f.sort} onChange={set('sort')}><option value="date_desc">Newest first</option><option value="date_asc">Oldest first</option><option value="price_desc">Highest price</option></select></div>
        <div className="row-end"><button type="button" className="ghost" onClick={() => setF(empty)}>Clear filters</button> <button type="button" onClick={exportCsv}>Export CSV</button></div>
      </form>
      {!res && <p className="empty" role="status">Loading…</p>}
      {res && res.total === 0 && <p className="empty">No bookings match these filters.</p>}
      {res && res.total > 0 && (
        <div className="table-wrap"><table>
          <caption className="sr">Bookings</caption>
          <thead><tr><th>Member</th><th>Studio</th><th>Date</th><th>Time</th><th>Price</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{res.data.map(b => (
            <tr key={b._id}><td>{b.user?.name}<br /><small className="muted">{b.user?.email}</small></td><td>{b.studio?.name}</td><td>{b.date}</td><td>{fmtHour(b.hour)}</td><td>{money(b.price)}</td>
              <td><span className={'badge ' + b.status}>{b.status}</span></td>
              <td>{b.status === 'confirmed' && b.date >= today ? <button className="danger" onClick={() => cancel(b)}>Cancel</button> : '—'}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {res && <Pagination page={res.page} pages={res.pages} total={res.total} onPage={setPage} />}
    </>
  );
}
