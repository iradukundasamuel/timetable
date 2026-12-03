import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarCheck } from 'lucide-react';
import { api } from '../api.js';
import { useApp } from '../ui.jsx';

export default function Login() {
  const { setUser, flash, notify } = useApp();
  const [f, setF] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try { setUser((await api('/login', { method: 'POST', body: f })).user); }
    catch (err) { notify('danger', err.message); setBusy(false); }
  };
  return <main className="lp lp-login"><div className="lp-login-box">
    <Link to="/" className="lp-logo" aria-label="Timetable HQ home"><CalendarCheck size={24} aria-hidden="true" />Timetable<b>HQ</b></Link>
    <form onSubmit={submit} className="lp-login-card">
      <h1>Welcome back</h1>
      <p>Log in with the account your administrator gave you.</p>
      {flash && <div className="lp-login-alert" role="alert">{flash.m}</div>}
      <label htmlFor="u">Username</label>
      <input id="u" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} autoComplete="username" required autoFocus />
      <label htmlFor="p">Password</label>
      <input id="p" type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} autoComplete="current-password" required />
      <button className="lp-btn lp-btn-gold lp-btn-lg" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      <p className="lp-login-note">No account? Ask your administrator to create one.</p>
    </form>
    <Link to="/" className="lp-back"><ArrowLeft size={16} aria-hidden="true" /> Back to home</Link>
  </div></main>;
}
