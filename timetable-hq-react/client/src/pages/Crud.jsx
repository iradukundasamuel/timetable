import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Loading, useAction, useLoad } from '../ui.jsx';

// One page for teachers, classes, rooms, modules and users: list + add/edit form, driven by the server's field config.
export default function Crud({ entity }) {
  const run = useAction();
  const [d, reload] = useLoad(() => api('/crud/' + entity), [entity]);
  const [editing, setEditing] = useState(null), [form, setForm] = useState({});
  const blank = fields => Object.fromEntries(fields.map(f => [f.n, f.def ?? (f.t === 'select' && f.req && f.options[0] ? f.options[0][0] : '')]));
  useEffect(() => { if (d) { setEditing(null); setForm(blank(d.fields)); } }, [d && d.title, entity]); // eslint-disable-line
  if (!d) return <Loading />;
  const edit = row => { setEditing(row); setForm(Object.fromEntries(d.fields.map(f => [f.n, f.t === 'password' ? '' : row[f.n] ?? '']))); };
  const cancel = () => { setEditing(null); setForm(blank(d.fields)); };
  const save = async e => {
    e.preventDefault();
    const ok = await run(() => api(editing ? `/crud/${entity}/${editing.id}` : '/crud/' + entity, { method: editing ? 'PUT' : 'POST', body: form }));
    if (ok) { cancel(); reload(); }
  };
  const del = async r => { if (confirm(`Delete this ${d.title.toLowerCase()}?`) && await run(() => api(`/crud/${entity}/${r.id}`, { method: 'DELETE' }))) reload(); };
  return <>
    <h1>{d.title}s</h1>
    <div className="row g-4"><div className="col-lg-4"><form onSubmit={save} className="card p-3">
      <h5>{editing ? 'Edit' : 'Add'} {d.title.toLowerCase()}</h5>
      {d.fields.map(f => <div key={f.n}><label className="form-label mt-2">{f.l}</label>
        {f.t === 'select'
          ? <select className="form-select" value={form[f.n] ?? ''} required={!!f.req} onChange={e => setForm({ ...form, [f.n]: e.target.value })}>
            {!f.req && <option value="">None</option>}{f.options.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
          : <input className="form-control" type={f.t} value={form[f.n] ?? ''} required={!!f.req} onChange={e => setForm({ ...form, [f.n]: e.target.value })} />}</div>)}
      <div className="mt-3"><button className="btn btn-primary">{editing ? 'Save changes' : 'Add ' + d.title.toLowerCase()}</button>
        {editing && <button type="button" className="btn btn-link" onClick={cancel}>Cancel</button>}</div></form></div>
    <div className="col-lg-8"><div className="card"><div className="table-responsive"><table className="table table-sm align-middle mb-0">
      <thead><tr>{d.cols.map(c => <th key={c[0]}>{c[1]}</th>)}<th /></tr></thead><tbody>
        {!d.rows.length && <tr><td colSpan="9" className="text-muted p-3">Nothing here yet. Use the form to add the first one.</td></tr>}
        {d.rows.map(r => <tr key={r.id}>{d.cols.map(c => <td key={c[0]}>{r[c[0]] ?? '—'}</td>)}
          <td className="text-end text-nowrap">
            {d.avail && <Link className="btn btn-sm btn-outline-secondary me-1" to={`/teachers/${r.id}/availability`}>Availability</Link>}
            {!d.noEdit && <button className="btn btn-sm btn-outline-primary me-1" onClick={() => edit(r)}>Edit</button>}
            <button className="btn btn-sm btn-outline-danger" onClick={() => del(r)}>Delete</button></td></tr>)}
      </tbody></table></div></div></div></div></>;
}
