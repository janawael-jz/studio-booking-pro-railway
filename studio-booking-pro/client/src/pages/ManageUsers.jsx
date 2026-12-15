import { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { Alert, Pagination, useDebounced } from '../components/Common';

export default function ManageUsers() {
  const { user: me } = useAuth();
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [page, setPage] = useState(1);
  const [res, setRes] = useState(null); const [msg, setMsg] = useState({ kind: '', text: '' });
  const dq = useDebounced(q);
  useEffect(() => { setPage(1); }, [dq, role]);
  const load = useCallback(() => api('/admin/users', { query: { q: dq, role, page, limit: 10 } }).then(setRes).catch(e => setMsg({ kind: 'err', text: e.message })), [dq, role, page]);
  useEffect(() => { load(); }, [load]);

  async function patch(u, body, text) {
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body }); setMsg({ kind: 'ok', text }); load(); }
    catch (e) { setMsg({ kind: 'err', text: e.message }); }
  }
  return (
    <>
      <h1>Users</h1>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <form className="filters card" onSubmit={e => e.preventDefault()}>
        <div><label htmlFor="uq">Search name or email</label><input id="uq" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div><label htmlFor="ur">Role</label><select id="ur" value={role} onChange={e => setRole(e.target.value)}><option value="">All roles</option><option value="user">User</option><option value="staff">Staff</option><option value="admin">Admin</option></select></div>
      </form>
      {!res && <p className="empty" role="status">Loading…</p>}
      {res && res.total === 0 && <p className="empty">No users found.</p>}
      {res && res.total > 0 && (
        <div className="table-wrap"><table>
          <caption className="sr">Users</caption>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{res.data.map(u => (
            <tr key={u.id}><td>{u.name}</td><td>{u.email}</td>
              <td><label className="sr" htmlFor={'r' + u.id}>Role for {u.name}</label>
                <select id={'r' + u.id} value={u.role} disabled={u.id === me.id} onChange={e => patch(u, { role: e.target.value }, `${u.name} is now ${e.target.value}.`)}>
                  <option value="user">User</option><option value="staff">Staff</option><option value="admin">Admin</option></select></td>
              <td><span className={'badge ' + (u.active ? 'confirmed' : 'cancelled')}>{u.active ? 'active' : 'disabled'}</span></td>
              <td>{u.id !== me.id && <button className={u.active ? 'danger' : ''} onClick={() => patch(u, { active: !u.active }, `${u.name} ${u.active ? 'disabled' : 'enabled'}.`)}>{u.active ? 'Disable' : 'Enable'}</button>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {res && <Pagination page={res.page} pages={res.pages} total={res.total} onPage={setPage} />}
    </>
  );
}
