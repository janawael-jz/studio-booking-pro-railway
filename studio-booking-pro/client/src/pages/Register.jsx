import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { Alert, Field } from '../components/Common';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  const errs = {
    name: f.name.trim().length < 2 ? 'Enter your full name' : '',
    email: /^\S+@\S+\.\S+$/.test(f.email) ? '' : 'Enter a valid email like name@example.com',
    password: f.password.length < 8 ? 'Use at least 8 characters' : !/[A-Za-z]/.test(f.password) ? 'Add a letter' : !/\d/.test(f.password) ? 'Add a number' : '',
  };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const blur = k => () => setTouched({ ...touched, [k]: true });

  async function submit(e) {
    e.preventDefault(); setTouched({ name: true, email: true, password: true });
    if (Object.values(errs).some(Boolean)) return;
    setBusy(true); setError('');
    try { await register(f.name, f.email, f.password); nav('/', { replace: true }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <h1>Create an account</h1>
      <Alert>{error}</Alert>
      {[['name', 'Full name', 'text', 'name'], ['email', 'Email', 'email', 'email'], ['password', 'Password (8+ characters, letter and number)', 'password', 'new-password']].map(([k, label, type, ac]) => (
        <Field key={k} id={k} label={label} error={touched[k] && errs[k]}>
          <input id={k} type={type} autoComplete={ac} value={f[k]} onChange={set(k)} onBlur={blur(k)} aria-invalid={!!(touched[k] && errs[k])} aria-describedby={k + '-err'} />
        </Field>
      ))}
      <button disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p>Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}
