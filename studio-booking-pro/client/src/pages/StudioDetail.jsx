import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, fmtHour, localDate, money } from '../api';
import { useAuth } from '../AuthContext';
import { useRealtime } from '../SocketContext';
import { Alert, Pagination, Stars } from '../components/Common';

export default function StudioDetail() {
  const { id } = useParams();
  const { user } = useAuth(); const { socket } = useRealtime(); const nav = useNavigate();
  const [studio, setStudio] = useState(null);
  const [date, setDate] = useState(localDate());
  const [slots, setSlots] = useState([]);
  const [hour, setHour] = useState(null);
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [reviews, setReviews] = useState(null); const [rpage, setRpage] = useState(1);
  const [rf, setRf] = useState({ rating: 5, comment: '' });

  const loadStudio = useCallback(() => api('/studios/' + id).then(setStudio).catch(e => setMsg({ kind: 'err', text: e.message })), [id]);
  const loadSlots = useCallback(() => api(`/studios/${id}/slots`, { query: { date } }).then(d => setSlots(d.slots)).catch(e => setMsg({ kind: 'err', text: e.message })), [id, date]);
  const loadReviews = useCallback(() => api(`/studios/${id}/reviews`, { query: { page: rpage } }).then(setReviews).catch(() => {}), [id, rpage]);
  useEffect(() => { loadStudio(); }, [loadStudio]);
  useEffect(() => { setHour(null); loadSlots(); }, [loadSlots]);
  useEffect(() => { loadReviews(); }, [loadReviews]);

  // LIVE slot updates over WebSocket: when someone else books/cancels, the grid changes without a refresh
  useEffect(() => {
    if (!socket) return;
    socket.emit('studio:watch', id);
    const onUpdate = u => { if (u.studioId === id && u.date === date) { setSlots(s => s.map(x => x.hour === u.hour ? { ...x, available: u.available, booked: !u.available } : x)); if (!u.available) setHour(h => (h === u.hour ? null : h)); } };
    socket.on('slot:update', onUpdate);
    return () => { socket.emit('studio:unwatch', id); socket.off('slot:update', onUpdate); };
  }, [socket, id, date]);

  async function book() {
    if (!user) return nav('/login', { state: { from: `/studios/${id}` } });
    setBusy(true); setMsg({ kind: '', text: '' });
    try {
      await api('/bookings', { method: 'POST', body: { studioId: id, date, hour } });
      setMsg({ kind: 'ok', text: `Booked ${studio.name} on ${date}, ${fmtHour(hour)}–${fmtHour(hour + 1)}.` }); setHour(null);
    } catch (e) { setMsg({ kind: 'err', text: e.message }); }
    finally { setBusy(false); loadSlots(); }
  }

  async function review(e) {
    e.preventDefault(); setMsg({ kind: '', text: '' });
    try { await api(`/studios/${id}/reviews`, { method: 'POST', body: { rating: Number(rf.rating), comment: rf.comment } }); setRf({ rating: 5, comment: '' }); setMsg({ kind: 'ok', text: 'Thanks, your review is saved.' }); loadReviews(); loadStudio(); }
    catch (err) { setMsg({ kind: 'err', text: err.message }); }
  }

  if (!studio) return <><Alert>{msg.kind === 'err' && msg.text}</Alert><p className="empty" role="status">Loading…</p></>;
  return (
    <>
      <p><Link to="/">← All studios</Link></p>
      <div className="detail">
        {studio.imageUrl ? <img src={studio.imageUrl} alt={studio.name} /> : <div className="ph big" aria-hidden="true">{studio.category?.name}</div>}
        <div>
          <h1>{studio.name}</h1>
          <p className="muted">{studio.category?.name} · <Stars value={studio.ratingAvg} count={studio.ratingCount} /></p>
          <p>{studio.description}</p>
          <p className="price">{money(studio.pricePerHour)} per hour</p>
          {studio.amenities.length > 0 && <ul className="tags" aria-label="Amenities">{studio.amenities.map(a => <li key={a._id}>{a.name}</li>)}</ul>}
        </div>
      </div>

      <section aria-labelledby="sched">
        <h2 id="sched">Pick a date and time</h2>
        <Alert kind={msg.kind}>{msg.text}</Alert>
        <label htmlFor="date">Date</label>
        <input id="date" type="date" min={localDate()} value={date} onChange={e => e.target.value && setDate(e.target.value)} style={{ maxWidth: 220 }} />
        <div className="legend" aria-hidden="true"><span>Outlined = available</span><span>Hatched = booked or past</span></div>
        <div className="slots" role="group" aria-label="Time slots">
          {slots.map(s => (
            <button key={s.hour} type="button" disabled={!s.available} aria-pressed={hour === s.hour}
              className={'slot' + (hour === s.hour ? ' selected' : '') + (!s.available ? ' booked' : '')} onClick={() => setHour(s.hour)}
              aria-label={`${fmtHour(s.hour)}${s.available ? '' : s.past ? ' (past)' : ' (booked)'}`}>{fmtHour(s.hour)}</button>
          ))}
        </div>
        <div className="card">
          <p aria-live="polite">{hour === null ? 'Select a time slot above.' : `${studio.name} · ${date} · ${fmtHour(hour)}–${fmtHour(hour + 1)} · ${money(studio.pricePerHour)}`}</p>
          <button disabled={hour === null || busy} onClick={book}>{user ? (busy ? 'Booking…' : 'Confirm booking') : 'Log in to book'}</button>
        </div>
      </section>

      <section aria-labelledby="rev">
        <h2 id="rev">Reviews</h2>
        {user && (
          <form className="card" onSubmit={review}>
            <label htmlFor="rating">Your rating</label>
            <select id="rating" value={rf.rating} onChange={e => setRf({ ...rf, rating: e.target.value })} style={{ maxWidth: 160 }}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} stars</option>)}</select>
            <label htmlFor="comment">Comment (optional)</label>
            <textarea id="comment" rows="2" maxLength="500" value={rf.comment} onChange={e => setRf({ ...rf, comment: e.target.value })} />
            <button>Save review</button> <small className="muted">You can review a studio after you've booked it.</small>
          </form>
        )}
        {reviews && reviews.total === 0 && <p className="empty">No reviews yet.</p>}
        {reviews && reviews.data.map(r => <div key={r._id} className="review"><strong>{r.user?.name}</strong> <span className="stars">{'★'.repeat(r.rating)}</span><p>{r.comment}</p></div>)}
        {reviews && <Pagination page={reviews.page} pages={reviews.pages} total={reviews.total} onPage={setRpage} />}
      </section>
    </>
  );
}
