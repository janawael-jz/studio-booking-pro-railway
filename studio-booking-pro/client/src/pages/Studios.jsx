import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { Alert, Pagination, useDebounced, Stars } from '../components/Common';

export default function Studios() {
  const [cats, setCats] = useState([]);
  const [f, setF] = useState({ q: '', category: '', maxPrice: '', sort: 'name' });
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null); const [error, setError] = useState('');
  const q = useDebounced(f.q); const maxPrice = useDebounced(f.maxPrice);

  useEffect(() => { api('/categories').then(setCats).catch(() => {}); }, []);
  useEffect(() => { setPage(1); }, [q, f.category, maxPrice, f.sort]);
  useEffect(() => {
    setError('');
    api('/studios', { query: { q, category: f.category, maxPrice, sort: f.sort, page, limit: 6 } }).then(setRes).catch(e => setError(e.message));
  }, [q, f.category, maxPrice, f.sort, page]);

  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <h1>Book a studio or court</h1>
      <form className="filters card" onSubmit={e => e.preventDefault()} aria-label="Filter studios">
        <div><label htmlFor="q">Search</label><input id="q" value={f.q} onChange={set('q')} placeholder="Name…" /></div>
        <div><label htmlFor="cat">Category</label>
          <select id="cat" value={f.category} onChange={set('category')}><option value="">All</option>{cats.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
        <div><label htmlFor="mp">Max price per hour</label><input id="mp" type="number" min="0" value={f.maxPrice} onChange={set('maxPrice')} placeholder="EGP" /></div>
        <div><label htmlFor="sort">Sort by</label>
          <select id="sort" value={f.sort} onChange={set('sort')}><option value="name">Name</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="rating">Top rated</option></select></div>
      </form>
      <Alert>{error}</Alert>
      {!res && !error && <p className="empty" role="status">Loading studios…</p>}
      {res && res.total === 0 && <p className="empty">No studios match those filters. Try clearing the search.</p>}
      <div className="grid">
        {res && res.data.map(s => (
          <Link key={s._id} to={`/studios/${s._id}`} className="studio card">
            {s.imageUrl ? <img src={s.imageUrl} alt="" loading="lazy" /> : <div className="ph" aria-hidden="true">{s.category?.name}</div>}
            <h2>{s.name}</h2>
            <p className="muted">{s.category?.name} · <Stars value={s.ratingAvg} count={s.ratingCount} /></p>
            <p>{s.description}</p>
            <p className="price">{money(s.pricePerHour)} per hour</p>
          </Link>
        ))}
      </div>
      {res && <Pagination page={res.page} pages={res.pages} total={res.total} onPage={setPage} />}
    </>
  );
}
