import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { Badge, Loading, useAction, useLoad } from '../ui.jsx';

export default function Exams() {
  const run = useAction(), nav = useNavigate();
  const [d, reload] = useLoad(() => api('/exams'), []);
  const [f, setF] = useState({ name: '', academic_year: '2026/2027', semester: '1', start_date: '', end_date: '' });
  if (!d) return <Loading />;
  const create = async e => { e.preventDefault(); const r = await run(() => api('/exams', { method: 'POST', body: f })); if (r && r.id) nav('/exams/' + r.id); };
  const del = async p => { if (confirm('Delete this exam period and all its exams?') && await run(() => api('/exams/' + p.id, { method: 'DELETE' }))) reload(); };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <>
    <h1>Exam Timetables</h1>
    <div className="row g-4"><div className="col-lg-4"><form onSubmit={create} className="card p-3"><h5>New exam period</h5>
      <label className="form-label mt-2">Name (e.g. End of Semester 1 Exams)</label><input className="form-control" required value={f.name} onChange={set('name')} />
      <label className="form-label mt-2">Academic year</label><input className="form-control" required value={f.academic_year} onChange={set('academic_year')} />
      <label className="form-label mt-2">Semester</label><select className="form-select" value={f.semester} onChange={set('semester')}><option value="1">Semester 1</option><option value="2">Semester 2</option></select>
      <label className="form-label mt-2">First exam day</label><input type="date" className="form-control" required value={f.start_date} onChange={set('start_date')} />
      <label className="form-label mt-2">Last exam day</label><input type="date" className="form-control" required value={f.end_date} onChange={set('end_date')} />
      <div className="form-text">Exams are placed on weekdays only. Every module of the chosen semester gets one exam.</div>
      <div className="mt-3"><button className="btn btn-primary">Create exam period</button></div></form></div>
    <div className="col-lg-8"><div className="card"><div className="table-responsive"><table className="table table-sm align-middle mb-0">
      <thead><tr><th>Exam period</th><th>Dates</th><th>Scheduled</th><th>Status</th><th /></tr></thead><tbody>
        {!d.periods.length && <tr><td colSpan="5" className="text-muted p-3">No exam periods yet. Create one with the form.</td></tr>}
        {d.periods.map(p => <tr key={p.id}><td><Link to={'/exams/' + p.id}><b>{p.name}</b></Link><br /><small className="text-muted">{p.academic_year} · Sem {p.semester}</small></td>
          <td>{fmtDate(p.start_date)}<br />– {fmtDate(p.end_date)}</td><td>{p.scheduled} of {p.total}</td><td><Badge status={p.status} /></td>
          <td className="text-end text-nowrap"><Link className="btn btn-sm btn-outline-primary me-1" to={'/exams/' + p.id}>Open</Link><button className="btn btn-sm btn-outline-danger" onClick={() => del(p)}>Delete</button></td></tr>)}
      </tbody></table></div></div></div></div></>;
}
