import { useEffect, useState, useCallback } from 'react';
import { api, money } from '../api';
import { useAuth } from '../AuthContext';
import { Alert, Field } from '../components/Common';

const blank = { name: '', category: '', pricePerHour: '', description: '', amenities: [], active: true };

export default function ManageStudios() {
  const { user } = useAuth();
  const [list, setList] = useState([]); const [cats, setCats] = useState([]); const [ams, setAms] = useState([]);
  const [f, setF] = useState(blank); const [editing, setEditing] = useState(null); const [touched, setTouched] = useState(false);
  const [msg, setMsg] = useState({ kind: '', text: '' });

  const load = useCallback(() => api('/studios/manage/all').then(setList).catch(e => setMsg({ kind: 'err', text: e.message })), []);
  useEffect(() => { load(); api('/categories').then(setCats); api('/amenities').then(setAms); }, [load]);

  const errs = {
    name: f.name.trim().length < 2 ? 'Enter a name' : '',
    category: f.category ? '' : 'Choose a category',
    pricePerHour: f.pricePerHour === '' || Number(f.pricePerHour) < 0 || isNaN(Number(f.pricePerHour)) ? 'Enter a price of 0 or more' : '',
  };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const toggleAm = id => setF({ ...f, amenities: f.amenities.includes(id) ? f.amenities.filter(x => x !== id) : [...f.amenities, id] });

  async function save(e) {
    e.preventDefault(); setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    const body = { name: f.name, category: f.category, description: f.description, pricePerHour: Number(f.pricePerHour), amenities: f.amenities, active: f.active };
    try {
      await api(editing ? `/studios/${editing}` : '/studios', { method: editing ? 'PUT' : 'POST', body });
      setMsg({ kind: 'ok', text: editing ? 'Studio updated.' : 'Studio added.' }); setF(blank); setEditing(null); setTouched(false); load();
    } catch (err) { setMsg({ kind: 'err', text: err.message }); }
  }
  const edit = s => { setEditing(s._id); setTouched(false); setF({ name: s.name, category: s.category?._id || '', pricePerHour: s.pricePerHour, description: s.description || '', amenities: s.amenities.map(a => a._id), active: s.active }); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  async function upload(s, file) {
    if (!file) return;
    const form = new FormData(); form.append('image', file);
    try { await api(`/studios/${s._id}/image`, { method: 'POST', form }); setMsg({ kind: 'ok', text: `Image uploaded for ${s.name}.` }); load(); }
    catch (err) { setMsg({ kind: 'err', text: err.message }); }
  }
  async function remove(s) {
    if (!window.confirm(`Delete ${s.name}? Studios with bookings are deactivated instead.`)) return;
    try { const d = await api(`/studios/${s._id}`, { method: 'DELETE' }); setMsg({ kind: 'ok', text: d.message }); load(); }
    catch (err) { setMsg({ kind: 'err', text: err.message }); }
  }

  return (
    <>
      <h1>Studios</h1>
      <Alert kind={msg.kind}>{msg.text}</Alert>
      <form className="card" onSubmit={save} noValidate>
        <h2>{editing ? 'Edit studio' : 'Add a studio or court'}</h2>
        <div className="two">
          <Field id="sn" label="Name" error={touched && errs.name}><input id="sn" value={f.name} onChange={set('name')} /></Field>
          <Field id="sc" label="Category" error={touched && errs.category}><select id="sc" value={f.category} onChange={set('category')}><option value="">Choose…</option>{cats.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
          <Field id="sp" label="Price per hour (EGP)" error={touched && errs.pricePerHour}><input id="sp" type="number" min="0" value={f.pricePerHour} onChange={set('pricePerHour')} /></Field>
          <Field id="sd" label="Description"><input id="sd" value={f.description} onChange={set('description')} maxLength="600" /></Field>
        </div>
        <fieldset><legend>Amenities</legend>{ams.map(a => <label key={a._id} className="check"><input type="checkbox" checked={f.amenities.includes(a._id)} onChange={() => toggleAm(a._id)} /> {a.name}</label>)}</fieldset>
        {editing && <label className="check"><input type="checkbox" checked={f.active} onChange={e => setF({ ...f, active: e.target.checked })} /> Active (visible to members)</label>}
        <button>{editing ? 'Save changes' : 'Add studio'}</button>{' '}
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setF(blank); }}>Cancel edit</button>}
      </form>

      <div className="table-wrap"><table>
        <caption className="sr">All studios</caption>
        <thead><tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{list.map(s => (
          <tr key={s._id}>
            <td>{s.imageUrl ? <img className="thumb" src={s.imageUrl} alt="" /> : '—'}</td>
            <td>{s.name}</td><td>{s.category?.name}</td><td>{money(s.pricePerHour)}</td>
            <td><span className={'badge ' + (s.active ? 'confirmed' : 'cancelled')}>{s.active ? 'active' : 'inactive'}</span></td>
            <td className="actions">
              <button className="ghost" onClick={() => edit(s)}>Edit</button>
              <label className="btn ghost small">Upload image<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(s, e.target.files[0])} /></label>
              {user.role === 'admin' && <button className="danger" onClick={() => remove(s)}>Delete</button>}
            </td>
          </tr>))}</tbody>
      </table></div>
    </>
  );
}
