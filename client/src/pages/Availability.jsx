import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, DAYS } from '../api.js';
import { Loading, useAction, useLoad } from '../ui.jsx';

export default function Availability() {
  const { id } = useParams(), nav = useNavigate(), run = useAction();
  const [d] = useLoad(() => api(`/teachers/${id}/availability`), [id]);
  const [off, setOff] = useState(new Set());
  useEffect(() => { if (d) setOff(new Set(d.off)); }, [d]);
  if (!d) return <Loading />;
  const toggle = k => setOff(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const save = async e => { e.preventDefault(); if (await run(() => api(`/teachers/${id}/availability`, { method: 'PUT', body: { off: [...off] } }))) nav('/teachers'); };
  return <>
    <h1>Availability: {d.teacher.name}</h1>
    <form onSubmit={save} className="card p-3"><p>Tick the periods when {d.teacher.name} is <b>not</b> available. The scheduler will never place a lesson there.</p>
      <div className="table-responsive"><table className="table table-bordered text-center"><thead><tr><th />{DAYS.map(x => <th key={x[0]}>{x[1]}</th>)}</tr></thead><tbody>
        {d.slots.map(s => <tr key={s.id}><th>{s.label}</th>{DAYS.map(x => { const k = x[0] + '|' + s.id;
          return <td key={k}><input type="checkbox" className="form-check-input" checked={off.has(k)} onChange={() => toggle(k)} /></td>; })}</tr>)}</tbody></table></div>
      <div><button className="btn btn-primary">Save availability</button> <Link to="/teachers" className="btn btn-link">Back</Link></div></form></>;
}
