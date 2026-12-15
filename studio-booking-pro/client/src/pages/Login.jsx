import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { Alert, Field } from '../components/Common';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate(); const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  // Real-time form validation: errors appear as you type / leave a field
  const errs = {
    email: !f.email ? 'Enter your email' : /^\S+@\S+\.\S+$/.test(f.email) ? '' : 'Enter a valid email like name@example.com',
    password: f.password ? '' : 'Enter your password',
  };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const blur = k => () => setTouched({ ...touched, [k]: true });

  async function submit(e) {
    e.preventDefault(); setTouched({ email: true, password: true });
    if (errs.email || errs.password) return;
    setBusy(true); setError('');
    try { await login(f.email, f.password); nav(loc.state?.from || '/', { replace: true }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <h1>Log in</h1>
      <Alert>{error}</Alert>
      <Field id="email" label="Email" error={touched.email && errs.email}>
        <input id="email" type="email" autoComplete="username" value={f.email} onChange={set('email')} onBlur={blur('email')} aria-invalid={!!(touched.email && errs.email)} aria-describedby="email-err" />
      </Field>
      <Field id="password" label="Password" error={touched.password && errs.password}>
        <input id="password" type="password" autoComplete="current-password" value={f.password} onChange={set('password')} onBlur={blur('password')} aria-invalid={!!(touched.password && errs.password)} aria-describedby="password-err" />
      </Field>
      <button disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p>No account yet? <Link to="/register">Create one</Link></p>
    </form>
  );
}
