import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { api, DAYS } from './api.js';
import TeacherAlerts from './TeacherAlerts.jsx';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);
export const Badge = ({ status }) => <span className={`badge text-bg-${status === 'published' ? 'success' : 'secondary'}`}>{status}</span>;
export const Loading = () => <p className="text-muted">Loading…</p>;

// Runs an API action and shows its message (or error) in the banner. Returns the result, or null on failure.
export function useAction() {
  const { notify } = useApp();
  return async (fn, successType = 'success') => {
    try { const r = await fn(); if (r && r.message) notify(r.type || successType, r.message); return r || true; }
    catch (e) { notify('danger', e.message); return null; }
  };
}

export function Layout() {
  const { user, setUser, flash } = useApp();
  const st = ['hod', 'admin'].includes(user.role);
  const nav = st ? [['/', 'Dashboard'], ['/classes', 'Classes'], ['/modules', 'Courses & Modules'], ['/teachers', 'Teachers'], ['/rooms', 'Rooms & Labs'],
    ['/timetable', 'Timetable Builder'], ['/view', 'View & Export'], ['/exams', 'Exam Timetables'], ['/exam-view', 'View Exams']]
    : [['/view', 'My timetable'], ['/exam-view', 'My exams']];
  if (user.role === 'admin') nav.push(['/users', 'Users']);
  const logout = async e => { e.preventDefault(); await api('/logout', { method: 'POST' }); setUser(null); };
  return <div className="shell"><aside className="side"><div className="brand">Timetable<span>HQ</span></div>
    {nav.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'on' : ''}>{label}</NavLink>)}
    <div className="who">{user.name} ({user.role})<br /><a href="/logout" onClick={logout} style={{ padding: '.4rem 0', border: 0 }}>Log out</a></div></aside>
    <main className="main">{flash && <div className={`alert alert-${flash.t} noprint`}>{flash.m}</div>}
      {user.role === 'teacher' && <TeacherAlerts />}<Outlet /></main></div>;
}

// Weekly lesson grid (days x time slots)
export function Grid({ entries, slots, mode }) {
  return <div className="table-responsive"><table className="table grid"><thead><tr><th style={{ width: 110 }}>Time</th>{DAYS.map(d => <th key={d[0]}>{d[1]}</th>)}</tr></thead><tbody>
    {slots.map(s => <tr key={s.id}><th>{s.label}</th>{DAYS.map(d => <td key={d[0]}>
      {entries.filter(e => e.day == d[0] && e.slot_id == s.id).map(e => <div className="lesson" key={e.id}><b>{e.code}</b>
        <small>{mode === 'class' ? `${e.teacher} · ${e.room}` : mode === 'teacher' ? `${e.class_name} · ${e.room}` : `${e.class_name} · ${e.teacher}`}</small></div>)}</td>)}</tr>)}
  </tbody></table></div>;
}

export function useLoad(fn, deps) {
  const { notify } = useApp();
  const [data, setData] = useState(null);
  const reload = async () => { try { setData(await fn()); } catch (e) { notify('danger', e.message); } };
  useEffect(() => { reload(); }, deps); // eslint-disable-line
  return [data, reload];
}
