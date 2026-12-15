// API client. The short-lived access token lives only in memory (not localStorage), so XSS cannot steal a long-lived credential.
// The refresh token is an HTTP-only cookie; when the access token expires we silently refresh and retry once.
let accessToken = null;
let refreshing = null;
export const getToken = () => accessToken;
export const setToken = t => { accessToken = t; };

export async function refreshSession() {
  if (!refreshing) {
    refreshing = fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin' })
      .then(async r => { if (!r.ok) { accessToken = null; return null; } const d = await r.json(); accessToken = d.accessToken; return d; })
      .catch(() => null)
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function api(path, { method = 'GET', body, form, query, raw } = {}) {
  const params = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)) : '';
  const send = () => fetch('/api/v1' + path + params, {
    method, credentials: 'same-origin',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  let res = await send();
  if (res.status === 401 && !path.startsWith('/auth/') && (await refreshSession())) res = await send();
  if (raw) { if (!res.ok) throw new Error('Request failed'); return res; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status });
  return data;
}

export const fmtHour = h => String(h).padStart(2, '0') + ':00';
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const money = n => `${Number(n || 0).toLocaleString()} EGP`;
