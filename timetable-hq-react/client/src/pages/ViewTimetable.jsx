import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../api.js';
import { Grid, Loading, useLoad } from '../ui.jsx';

export default function ViewTimetable() {
  const [sp, setSp] = useSearchParams(), q = Object.fromEntries(sp);
  const [d] = useLoad(() => api('/view?' + qs(q)), [sp.toString()]);
  if (!d) return <Loading />;
  const set = patch => setSp(qs({ type: d.type, id: d.id, period: d.per, ...patch }));
  const label = p => `${p.academic_year} · Sem ${p.semester}`;
  return <>
    <h1>{d.isStaff ? 'View & Export' : 'My timetable'}</h1>
    {!d.periods.length ? <p className="text-muted">No {d.isStaff ? '' : 'published '}timetables yet.</p> : <>
      {d.isStaff ? <div className="card p-3 mb-3 row g-2 flex-row align-items-end noprint">
        <div className="col-md-3"><label className="form-label">View by</label><select className="form-select" value={d.type} onChange={e => set({ type: e.target.value, id: '' })}>
          {[['class', 'Class'], ['teacher', 'Teacher'], ['room', 'Room']].map(t => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></div>
        <div className="col-md-4"><label className="form-label">Name</label><select className="form-select" value={d.id} onChange={e => set({ id: e.target.value })}>
          {d.options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
        <div className="col-md-3"><label className="form-label">Period</label><select className="form-select" value={d.per} onChange={e => set({ period: e.target.value })}>
          {d.periods.map(p => <option key={label(p)} value={p.academic_year + '|' + p.semester}>{label(p)}</option>)}</select></div></div>
        : d.periods.length > 1 && <select className="form-select w-auto mb-3 noprint" value={d.per} onChange={e => set({ period: e.target.value })}>
          {d.periods.map(p => <option key={label(p)} value={p.academic_year + '|' + p.semester}>{label(p)}</option>)}</select>}
      <div className="d-flex gap-2 mb-3 noprint"><button className="btn btn-outline-secondary" onClick={() => window.print()}>Print / save as PDF</button>
        <a className="btn btn-outline-secondary" href={'/api/export?' + qs({ type: d.type, id: d.id, period: d.per })}>Export to Excel (CSV)</a></div>
      <Grid entries={d.entries} slots={d.slots} mode={d.type} />
      {!d.entries.length && <p className="text-muted mt-3">No lessons found for this selection{d.isStaff ? '' : ' (only published timetables are shown)'}.</p>}</>}</>;
}
