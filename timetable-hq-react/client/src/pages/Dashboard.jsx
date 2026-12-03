import { Link } from 'react-router-dom';
import { fmtDate } from '../api.js';
import { api } from '../api.js';
import { Badge, Loading, useLoad } from '../ui.jsx';

export default function Dashboard() {
  const [d] = useLoad(() => api('/dashboard'), []);
  if (!d) return <Loading />;
  const { n, unassigned, tts, exams } = d;
  return <>
    <h1>Dashboard</h1>
    <div className="row g-3 mb-4">{[['Modules', n.modules], ['Teachers', n.teachers], ['Classes', n.classes], ['Rooms', n.rooms]].map(s =>
      <div className="col-6 col-lg-3" key={s[0]}><div className="card stat"><b>{s[1]}</b>{s[0]}</div></div>)}</div>
    <div className="row g-3">
      <div className="col-lg-6"><div className="card p-3"><h5>Timetable status</h5>
        {!tts.length ? <p className="text-muted mb-0">No timetables yet. Open the Timetable Builder, pick a class and click Generate.</p> :
          <table className="table table-sm mb-0"><tbody>{tts.map(t => <tr key={t.id}>
            <td><Link to={`/timetable?class_id=${t.class_id}&year=${encodeURIComponent(t.academic_year)}&sem=${t.semester}`}>{t.class_name}</Link></td>
            <td>{t.academic_year} · Sem {t.semester}</td><td>{t.lessons} lessons</td><td><Badge status={t.status} /></td></tr>)}</tbody></table>}</div></div>
      <div className="col-lg-6"><div className="card p-3"><h5>Unassigned lessons</h5>
        {!unassigned.length ? <p className="text-muted mb-0">Every module has all its weekly lessons scheduled.</p> :
          <table className="table table-sm mb-0"><tbody>{unassigned.map((u, i) => <tr key={i}>
            <td><b>{u.code}</b> {u.name}<br /><small className="text-muted">{u.class_name}{u.teacher_id ? '' : ' · no teacher assigned'}</small></td>
            <td className="text-end">{u.placed} of {u.needed} placed</td></tr>)}</tbody></table>}</div></div>
    </div>
    <div className="card p-3 mt-3"><h5>Exam timetables</h5>
      {!exams.length ? <p className="text-muted mb-0">No exam periods yet. Open <Link to="/exams">Exam Timetables</Link> to create one.</p> :
        <table className="table table-sm mb-0"><tbody>{exams.map(x => <tr key={x.id}>
          <td><Link to={`/exams/${x.id}`}>{x.name}</Link></td><td>{x.academic_year} · Sem {x.semester}</td>
          <td>{fmtDate(x.start_date)} – {fmtDate(x.end_date)}</td><td>{x.scheduled} of {x.total} exams scheduled</td><td><Badge status={x.status} /></td></tr>)}</tbody></table>}</div>
  </>;
}
