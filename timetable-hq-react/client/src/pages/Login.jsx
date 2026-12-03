import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ui.jsx';

export default function Login() {
  const { setUser, flash, notify } = useApp();
  const [f, setF] = useState({ username: '', password: '' });
  const submit = async e => {
    e.preventDefault();
    try { setUser((await api('/login', { method: 'POST', body: f })).user); } catch (err) { notify('danger', err.message); }
  };
  return <main className="main"><div className="login">
    <h1 className="text-center mb-3">Timetable<span style={{ color: 'var(--gold)' }}>HQ</span></h1>
    {flash && <div className={`alert alert-${flash.t}`}>{flash.m}</div>}
    <form onSubmit={submit} className="card p-3">
      <label className="form-label">Username</label><input className="form-control" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} required autoFocus />
      <label className="form-label mt-2">Password</label><input type="password" className="form-control" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required />
      <button className="btn btn-primary mt-3">Log in</button></form></div></main>;
}
