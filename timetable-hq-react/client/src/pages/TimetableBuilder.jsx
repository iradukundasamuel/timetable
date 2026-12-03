import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, DAYS, qs } from '../api.js';
import { Badge, Grid, Loading, useAction, useLoad } from '../ui.jsx';

function LessonRow({ e, tt, slots, rooms, onDone }) {
  const run = useAction();
  const [v, setV] = useState({ day: e.day, slot_id: e.slot_id, room_id: e.room_id });
  const set = k => ev => setV({ ...v, [k]: ev.target.value });
  const move = async () => { if (await run(() => api(`/timetable/lesson/${e.id}`, { method: 'PUT', body: { tt_id: tt.id, module_id: e.module_id, ...v } }))) onDone(); };
  const remove = async () => { if (await run(() => api(`/timetable/lesson/${e.id}`, { method: 'DELETE' }))) onDone(); };
  return <tr><td><b>{e.code}</b><br /><small className="text-muted">{e.teacher}</small></td>
    <td><select className="form-select form-select-sm" value={v.day} onChange={set('day')}>{DAYS.map(d => <option key={d[0]} value={d[0]}>{d[1]}</option>)}</select></td>
    <td><select className="form-select form-select-sm" value={v.slot_id} onChange={set('slot_id')}>{slots.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></td>
    <td><select className="form-select form-select-sm" value={v.room_id} onChange={set('room_id')}>{rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></td>
    <td className="text-nowrap"><button className="btn btn-sm btn-outline-primary me-1" onClick={move}>Move</button><button className="btn btn-sm btn-outline-danger" onClick={remove}>Remove</button></td></tr>;
}

export default function TimetableBuilder() {
  const run = useAction(), [sp, setSp] = useSearchParams();
  const q = { class_id: sp.get('class_id') || '', year: sp.get('year') || '2026/2027', sem: sp.get('sem') || '1' };
  const [form, setForm] = useState(q);
  const [meta] = useLoad(async () => ({ classes: (await api('/crud/classes')).rows, slots: (await api('/meta')).slots }), []);
  const [d, reload] = useLoad(() => api('/timetable?' + qs(q)), [q.class_id, q.year, q.sem]);
  const [add, setAdd] = useState({ module_id: '', day: 1, slot_id: '', room_id: '' });
  if (!meta) return <Loading />;
  const { classes, slots } = meta;
  const generate = async () => {
    if (d.entries.length && !confirm('This replaces the current lessons. Continue?')) return;
    await run(() => api('/timetable/generate', { method: 'POST', body: q })); reload();
  };
  const publish = async () => { await run(() => api(`/timetable/${d.tt.id}/publish`, { method: 'POST' })); reload(); };
  const submitAdd = async e => {
    e.preventDefault();
    const body = { tt_id: d.tt.id, module_id: add.module_id || d.modules[0]?.id, day: add.day, slot_id: add.slot_id || slots[0].id, room_id: add.room_id || d.rooms[0]?.id };
    if (await run(() => api('/timetable/lesson', { method: 'POST', body }))) reload();
  };
  return <>
    <h1>Timetable Builder</h1>
    <form className="card p-3 mb-3 row g-2 flex-row align-items-end noprint" onSubmit={e => { e.preventDefault(); setSp(qs(form)); }}>
      <div className="col-md-4"><label className="form-label">Class</label><select className="form-select" required value={form.class_id} onChange={e => setForm({ ...form, class_id: e.target.value })}>
        <option value="">Choose a class</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div className="col-md-3"><label className="form-label">Academic year</label><input className="form-control" required value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} /></div>
      <div className="col-md-3"><label className="form-label">Semester</label><select className="form-select" value={form.sem} onChange={e => setForm({ ...form, sem: e.target.value })}><option value="1">Semester 1</option><option value="2">Semester 2</option></select></div>
      <div className="col-md-2"><button className="btn btn-primary w-100">Open</button></div></form>
    {!q.class_id ? <p className="text-muted">Choose a class, year and semester to start.</p> : !d || !d.tt ? <Loading /> : <>
      <div className="d-flex gap-2 mb-3 noprint flex-wrap align-items-center">
        <button className="btn btn-gold" onClick={generate}>Generate timetable automatically</button>
        <button className="btn btn-outline-primary" onClick={publish}>{d.tt.status === 'published' ? 'Unpublish' : 'Publish'}</button><Badge status={d.tt.status} />
        <button className="btn btn-outline-secondary ms-auto" onClick={() => window.print()}>Print / save as PDF</button></div>
      <Grid entries={d.entries} slots={slots} mode="class" />
      <div className="row g-4 mt-1 noprint"><div className="col-lg-4"><form onSubmit={submitAdd} className="card p-3"><h5>Add a lesson by hand</h5>
        <label className="form-label">Module</label><select className="form-select" required value={add.module_id} onChange={e => setAdd({ ...add, module_id: e.target.value })}>
          {d.modules.map(m => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}</select>
        <label className="form-label mt-2">Day</label><select className="form-select" value={add.day} onChange={e => setAdd({ ...add, day: e.target.value })}>{DAYS.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select>
        <label className="form-label mt-2">Time</label><select className="form-select" value={add.slot_id} onChange={e => setAdd({ ...add, slot_id: e.target.value })}>{slots.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        <label className="form-label mt-2">Room</label><select className="form-select" value={add.room_id} onChange={e => setAdd({ ...add, room_id: e.target.value })}>{d.rooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.type}, {r.capacity})</option>)}</select>
        <button className="btn btn-primary mt-3">Check and add</button></form></div>
      <div className="col-lg-8"><div className="card"><div className="table-responsive"><table className="table table-sm align-middle mb-0">
        <thead><tr><th>Lesson</th><th>Day</th><th>Time</th><th>Room</th><th /></tr></thead><tbody>
          {!d.entries.length && <tr><td colSpan="5" className="text-muted p-3">No lessons yet. Generate a timetable or add one by hand.</td></tr>}
          {d.entries.map(e => <LessonRow key={e.id + '-' + e.day + e.slot_id + e.room_id} e={e} tt={d.tt} slots={slots} rooms={d.rooms} onDone={reload} />)}
        </tbody></table></div></div></div></div></>}</>;
}
