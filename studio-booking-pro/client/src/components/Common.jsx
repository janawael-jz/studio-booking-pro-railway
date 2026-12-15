import { useState, useEffect } from 'react';

export const Alert = ({ kind = 'err', children }) => children ? <div className={`msg ${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{children}</div> : null;

export function Pagination({ page, pages, total, onPage }) {
  if (!total) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages} ({total} results)</span>
      <button className="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export const Field = ({ label, error, children, id }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
    <p className="field-error" id={id + '-err'}>{error}</p>
  </div>
);

// Debounce a value (used for search boxes so we don't call the API on every keystroke)
export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// Stars
export const Stars = ({ value, count }) => (
  <span className="stars" aria-label={`Rated ${value} out of 5${count ? ` from ${count} reviews` : ''}`}>
    {count ? `★ ${value.toFixed(1)} (${count})` : 'No reviews yet'}
  </span>
);
