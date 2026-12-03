import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { Badge, Loading, useAction, useLoad } from '../ui.jsx';

const Opts = ({ items, label = x => x.name }) => items.map(x => <option key={x.id} value={x.id}>{label(x)}</option>);

function ExamRow({ e, d, onDone }) {
  const run = useAction();
  const [v, setV] = useState({ exam_date: e.exam_date, slot_id: e.slot_id, room_id: e.room_id, invigilator_id: e.invigilator_id || '' });
  const set = k => ev => setV({ ...v, [k]: ev.target.value });
  const move = async () => { if (await run(() => api('/exam-entries/' + e.id, { method: 'PUT', body: { period_id: d.period.id, module_id: e.module_id, ...v } }))) onDone(); };
  const remove = async () => { if (await run(() => api('/exam-entries/' + e.id, { method: 'DELETE' }))) onDone(); };
  return <tr><td><b>{e.code}</b><br /><small className="text-muted">{e.class_name}</small></td>
    <td><select className="form-select form-select-sm" value={v.exam_date} onChange={set('exam_date')}>{d.dates.map(x => <option key={x} value={x}>{fmtDate(x)}</option>)}</select></td>
    <td><select className="form-select form-select-sm" value={v.slot_id} onChange={set('slot_id')}><Opts items={d.slots} label={s => s.label} /></select></td>
    <td><select className="form-select form-select-sm" value={v.room_id} onChange={set('room_id')}><Opts items={d.rooms} /></select></td>
    <td><select className="form-select form-select-sm" value={v.invigilator_id} onChange={set('invigilator_id')}><option value="">None</option><Opts items={d.teachers} /></select></td>
    <td className="text-nowrap"><button className="btn btn-sm btn-outline-primary me-1" onClick={move}>Move</button><button className="btn btn-sm btn-outline-danger" onClick={remove}>Remove</button></td></tr>;
}

export default function ExamBuilder() {
  const { id } = useParams(), run = useAction();
  const [d, reload] = useLoad(() => api('/exams/' + id), [id]);
  const [add, setAdd] = useState({ module_id: '', exam_date: '', slot_id: '', room_id: '', invigilator_id: '' });
  if (!d) return <Loading />;
  const { period, entries, unscheduled, dates, slots, rooms, teachers } = d;
  const generate = async () => {
    if (entries.length && !confirm('This replaces all current exams in this period. Continue?')) return;
    await run(() => api(`/exams/${id}/generate`, { method: 'POST' })); reload();
  };
  const publish = async () => { await run(() => api(`/exams/${id}/publish`, { method: 'POST' })); reload(); };
  const submitAdd = async e => {
    e.preventDefault();
    const body = { period_id: period.id, module_id: add.module_id || unscheduled[0]?.id, exam_date: add.exam_date || dates[0], slot_id: add.slot_id || slots[0].id, room_id: add.room_id || rooms[0]?.id, invigilator_id: add.invigilator_id };
    if (await run(() => api('/exam-entries', { method: 'POST', body }))) { setAdd({ ...add, module_id: '' }); reload(); }
  };
  const set = k => e => setAdd({ ...add, [k]: e.target.value });
  return <>
    <h1>{period.name} <small className="text-muted fs-6">{period.academic_year} · Semester {period.semester}</small></h1>
    <div className="d-flex gap-2 mb-3 noprint flex-wrap align-items-center">
      <button className="btn btn-gold" onClick={generate}>Generate exam timetable automatically</button>
      <button className="btn btn-outline-primary" onClick={publish}>{period.status === 'published' ? 'Unpublish' : 'Publish'}</button><Badge status={period.status} />
      <Link to="/exams" className="btn btn-link">All exam periods</Link>
      <a className="btn btn-outline-secondary ms-auto" href={`/api/exam-export?type=all&period=${period.id}`}>Export to Excel (CSV)</a>
      <button className="btn btn-outline-secondary" onClick={() => window.print()}>Print / save as PDF</button></div>
    <div className="table-responsive"><table className="table grid"><thead><tr><th style={{ width: 150 }}>Date</th>{slots.map(s => <th key={s.id}>{s.label}</th>)}</tr></thead><tbody>
      {dates.map(dt => <tr key={dt}><th>{fmtDate(dt)}</th>{slots.map(s => <td key={s.id}>
        {entries.filter(e => e.exam_date === dt && e.slot_id === s.id).map(e => <div className="lesson" key={e.id}><b>{e.code} · {e.class_name}</b><small>{e.room} · {e.invigilator || 'no invigilator'}</small></div>)}</td>)}</tr>)}</tbody></table></div>
    {unscheduled.length > 0 && <div className="alert alert-warning noprint">Not yet scheduled: {unscheduled.map(m => `${m.code} (${m.class_name})`).join(', ')}</div>}
    <div className="row g-4 mt-1 noprint"><div className="col-lg-4"><form onSubmit={submitAdd} className="card p-3"><h5>Add an exam by hand</h5>
      <label className="form-label">Module</label><select className="form-select" required value={add.module_id} onChange={set('module_id')}>
        {!unscheduled.length && <option value="">All modules already scheduled</option>}<Opts items={unscheduled} label={m => `${m.code} · ${m.class_name}`} /></select>
      <label className="form-label mt-2">Date</label><select className="form-select" value={add.exam_date} onChange={set('exam_date')}>{dates.map(x => <option key={x} value={x}>{fmtDate(x)}</option>)}</select>
      <label className="form-label mt-2">Time</label><select className="form-select" value={add.slot_id} onChange={set('slot_id')}><Opts items={slots} label={s => s.label} /></select>
      <label className="form-label mt-2">Room</label><select className="form-select" value={add.room_id} onChange={set('room_id')}><Opts items={rooms} label={r => `${r.name} (${r.capacity})`} /></select>
      <label className="form-label mt-2">Invigilator</label><select className="form-select" value={add.invigilator_id} onChange={set('invigilator_id')}><option value="">None</option><Opts items={teachers} /></select>
      <button className="btn btn-primary mt-3" disabled={!unscheduled.length}>Check and add</button></form></div>
    <div className="col-lg-8"><div className="card"><div className="table-responsive"><table className="table table-sm align-middle mb-0">
      <thead><tr><th>Exam</th><th>Date</th><th>Time</th><th>Room</th><th>Invigilator</th><th /></tr></thead><tbody>
        {!entries.length && <tr><td colSpan="6" className="text-muted p-3">No exams yet. Generate the timetable or add one by hand.</td></tr>}
        {entries.map(e => <ExamRow key={`${e.id}-${e.exam_date}-${e.slot_id}-${e.room_id}-${e.invigilator_id}`} e={e} d={d} onDone={reload} />)}
      </tbody></table></div></div></div></div></>;
}
