import { useSearchParams } from 'react-router-dom';
import { api, fmtDate, qs } from '../api.js';
import { Loading, useLoad } from '../ui.jsx';

export default function ExamView() {
  const [sp, setSp] = useSearchParams(), q = Object.fromEntries(sp);
  const [d] = useLoad(() => api('/exam-view?' + qs(q)), [sp.toString()]);
  if (!d) return <Loading />;
  const set = patch => setSp(qs({ type: d.type, id: d.id, period: d.pid, ...patch }));
  const periodSel = <select className="form-select" value={d.pid} onChange={e => set({ period: e.target.value })}>
    {d.periods.map(p => <option key={p.id} value={p.id}>{p.name} · {p.academic_year} S{p.semester}</option>)}</select>;
  return <>
    <h1>{d.isStaff ? 'View & Export Exams' : 'My exam timetable'}</h1>
    {!d.periods.length ? <p className="text-muted">No {d.isStaff ? '' : 'published '}exam timetables yet.</p> : <>
      {d.isStaff ? <div className="card p-3 mb-3 row g-2 flex-row align-items-end noprint">
        <div className="col-md-3"><label className="form-label">View by</label><select className="form-select" value={d.type} onChange={e => set({ type: e.target.value, id: '' })}>
          {[['all', 'Everything'], ['class', 'Class'], ['teacher', 'Teacher'], ['room', 'Room']].map(t => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></div>
        {d.type !== 'all' && <div className="col-md-3"><label className="form-label">Name</label><select className="form-select" value={d.id} onChange={e => set({ id: e.target.value })}>
          {d.options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>}
        <div className="col-md-4"><label className="form-label">Exam period</label>{periodSel}</div></div>
        : d.periods.length > 1 && <div className="mb-3 noprint" style={{ maxWidth: 420 }}>{periodSel}</div>}
      <div className="d-flex gap-2 mb-3 noprint"><button className="btn btn-outline-secondary" onClick={() => window.print()}>Print / save as PDF</button>
        <a className="btn btn-outline-secondary" href={'/api/exam-export?' + qs({ type: d.type, id: d.id, period: d.pid })}>Export to Excel (CSV)</a></div>
      <div className="table-responsive"><table className="table table-sm table-bordered bg-white align-middle"><thead><tr>
        <th>Date</th><th>Time</th><th>Module</th><th>Class</th><th>Room</th><th>Invigilator</th>{d.type === 'teacher' && <th>Your duty</th>}</tr></thead><tbody>
        {!d.entries.length && <tr><td colSpan="7" className="text-muted p-3">No exams found for this selection{d.isStaff ? '' : ' (only published timetables are shown)'}.</td></tr>}
        {d.entries.map(e => <tr key={e.id}><td className="text-nowrap">{fmtDate(e.exam_date)}</td><td className="text-nowrap">{e.start_time}–{e.end_time}</td>
          <td><b>{e.code}</b> {e.module}</td><td>{e.class_name}</td><td>{e.room}</td><td>{e.invigilator || '—'}</td>
          {d.type === 'teacher' && <td>{[e.invigilator_id == d.id && 'Invigilating', e.lecturer_id == d.id && 'Module lecturer'].filter(Boolean).join(' + ')}</td>}</tr>)}
      </tbody></table></div></>}</>;
}
