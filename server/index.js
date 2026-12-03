require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const path = require('path'), fs = require('fs');
const express = require('express'), session = require('express-session'), bcrypt = require('bcryptjs');
const db = require('./db'), sch = require('./scheduler'), ex = require('./examsched');
const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET || 'change-me', resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax' } }));

const api = express.Router();
const bad = (msg, status = 400) => { const e = new Error(msg); e.status = status; throw e; };
const need = (...roles) => (req, res, next) => !req.session.user ? res.status(401).json({ error: 'Please log in.' })
  : roles.length && !roles.includes(req.session.user.role) ? res.status(403).json({ error: 'You do not have access to this.' }) : next();
const staff = need('hod', 'admin');
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const isStaff = u => ['hod', 'admin'].includes(u.role);
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const sendCsv = (res, name, lines) => res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` }).send('\ufeff' + lines.join('\n'));

// ---------- Auth ----------
api.post('/login', wrap(async (req, res) => {
  const [u] = await db.q('SELECT * FROM users WHERE username=?', [req.body.username]);
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password_hash))) bad('Wrong username or password.', 401);
  req.session.user = { id: u.id, name: u.full_name, role: u.role, teacher_id: u.teacher_id, class_id: u.class_id };
  res.json({ user: req.session.user });
}));
api.post('/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
api.get('/me', (req, res) => res.json({ user: req.session.user || null }));
api.get('/meta', need(), wrap(async (req, res) => res.json({ slots: await db.q('SELECT * FROM time_slots ORDER BY start_time') })));

// ---------- Dashboard ----------
api.get('/dashboard', staff, wrap(async (req, res) => {
  const [n] = await db.q(`SELECT (SELECT COUNT(*) FROM modules) modules,(SELECT COUNT(*) FROM teachers) teachers,
    (SELECT COUNT(*) FROM classes) classes,(SELECT COUNT(*) FROM rooms) rooms`);
  const unassigned = await db.q(`SELECT m.code,m.name,c.name class_name,m.teacher_id,CEIL(m.weekly_hours/?) needed,
    (SELECT COUNT(*) FROM timetable_entries e WHERE e.module_id=m.id) placed
    FROM modules m JOIN classes c ON c.id=m.class_id HAVING placed<needed ORDER BY c.name,m.code`, [sch.SLOT_HOURS]);
  const tts = await db.q(`SELECT t.*,c.name class_name,(SELECT COUNT(*) FROM timetable_entries e WHERE e.timetable_id=t.id) lessons
    FROM timetables t JOIN classes c ON c.id=t.class_id ORDER BY t.id DESC`);
  const exams = await db.q(`SELECT p.*,(SELECT COUNT(*) FROM exam_entries x WHERE x.period_id=p.id) scheduled,
    (SELECT COUNT(*) FROM modules m WHERE m.semester=p.semester) total FROM exam_periods p ORDER BY p.start_date DESC LIMIT 5`);
  res.json({ n, unassigned, tts, exams });
}));

// ---------- Teacher availability ----------
api.get('/teachers/:id/availability', staff, wrap(async (req, res) => {
  const [teacher] = await db.q('SELECT * FROM teachers WHERE id=?', [req.params.id]);
  if (!teacher) bad('Teacher not found.', 404);
  const slots = await db.q('SELECT * FROM time_slots ORDER BY start_time');
  const off = (await db.q('SELECT day,slot_id FROM teacher_unavailable WHERE teacher_id=?', [teacher.id])).map(r => r.day + '|' + r.slot_id);
  res.json({ teacher, slots, off });
}));
api.put('/teachers/:id/availability', staff, wrap(async (req, res) => {
  await db.q('DELETE FROM teacher_unavailable WHERE teacher_id=?', [req.params.id]);
  const rows = (req.body.off || []).map(k => [req.params.id, ...k.split('|').map(Number)]);
  if (rows.length) await db.q('INSERT INTO teacher_unavailable (teacher_id,day,slot_id) VALUES ?', [rows]);
  res.json({ message: 'Availability saved.' });
}));

// ---------- Timetable builder ----------
const ENTRY_SQL = `SELECT e.*,m.code,m.name module,te.name teacher,r.name room,c.name class_name,t.status,t.academic_year,t.semester
  FROM timetable_entries e JOIN modules m ON m.id=e.module_id JOIN teachers te ON te.id=e.teacher_id JOIN rooms r ON r.id=e.room_id
  JOIN classes c ON c.id=e.class_id JOIN timetables t ON t.id=e.timetable_id`;
async function findTt(class_id, year, sem) {
  await db.q('INSERT IGNORE INTO timetables (class_id,academic_year,semester) VALUES (?,?,?)', [class_id, year, sem]);
  return (await db.q('SELECT * FROM timetables WHERE class_id=? AND academic_year=? AND semester=?', [class_id, year, sem]))[0];
}
api.get('/timetable', staff, wrap(async (req, res) => {
  const { class_id, year, sem } = req.query;
  if (!class_id) return res.json({ tt: null });
  const tt = await findTt(class_id, year, sem);
  res.json({ tt, entries: await db.q(ENTRY_SQL + ' WHERE e.timetable_id=? ORDER BY e.day,e.slot_id', [tt.id]),
    modules: await db.q('SELECT * FROM modules WHERE class_id=? AND semester=? ORDER BY code', [class_id, sem]), rooms: await db.q('SELECT * FROM rooms ORDER BY name') });
}));
api.post('/timetable/generate', staff, wrap(async (req, res) => {
  const { class_id, year, sem } = req.body; const tt = await findTt(class_id, year, sem);
  const [cls] = await db.q('SELECT * FROM classes WHERE id=?', [class_id]);
  const mods = await db.q('SELECT m.*,t.max_hours FROM modules m LEFT JOIN teachers t ON t.id=m.teacher_id WHERE m.class_id=? AND m.semester=?', [class_id, sem]);
  if (!mods.length) return res.json({ type: 'warning', message: 'This class has no modules for that semester yet.' });
  await db.q('DELETE FROM timetable_entries WHERE timetable_id=?', [tt.id]);
  const rooms = await db.q('SELECT * FROM rooms'), slots = await db.q('SELECT * FROM time_slots');
  const { placed, missing } = sch.generate(mods, cls, rooms, slots, await sch.loadBusy(year, sem));
  if (placed.length) await db.q('INSERT INTO timetable_entries (timetable_id,module_id,class_id,teacher_id,room_id,day,slot_id) VALUES ?',
    [placed.map(e => [tt.id, e.module_id, e.class_id, e.teacher_id, e.room_id, e.day, e.slot_id])]);
  res.json(missing.length ? { type: 'warning', message: `Placed ${placed.length} lessons. Could not place: ${missing.join('; ')}. Add them by hand below or adjust teachers/rooms and generate again.` }
    : { type: 'success', message: `Timetable generated: ${placed.length} lessons with no conflicts.` });
}));
async function saveLesson(req, res, id) {
  const b = req.body; const [tt] = await db.q('SELECT * FROM timetables WHERE id=?', [b.tt_id]);
  const [m] = await db.q('SELECT m.*,t.max_hours FROM modules m LEFT JOIN teachers t ON t.id=m.teacher_id WHERE m.id=?', [b.module_id]);
  const [room] = await db.q('SELECT * FROM rooms WHERE id=?', [b.room_id]), [cls] = await db.q('SELECT * FROM classes WHERE id=?', [tt.class_id]);
  if (!m.teacher_id) bad(`${m.code} has no teacher. Assign one under Courses & Modules first.`);
  const e = { class_id: tt.class_id, teacher_id: m.teacher_id, room_id: b.room_id, day: b.day, slot_id: b.slot_id };
  const why = sch.check(await sch.loadBusy(tt.academic_year, tt.semester, id || 0), e, room, cls, m.max_hours);
  if (why) bad('Not saved. ' + why);
  if (id) await db.q('UPDATE timetable_entries SET room_id=?,day=?,slot_id=? WHERE id=?', [e.room_id, e.day, e.slot_id, id]);
  else await db.q('INSERT INTO timetable_entries (timetable_id,module_id,class_id,teacher_id,room_id,day,slot_id) VALUES (?,?,?,?,?,?,?)', [tt.id, m.id, e.class_id, e.teacher_id, e.room_id, e.day, e.slot_id]);
  res.json({ message: 'Lesson saved.' });
}
api.post('/timetable/lesson', staff, wrap((req, res) => saveLesson(req, res, 0)));
api.put('/timetable/lesson/:id', staff, wrap((req, res) => saveLesson(req, res, +req.params.id)));
api.delete('/timetable/lesson/:id', staff, wrap(async (req, res) => { await db.q('DELETE FROM timetable_entries WHERE id=?', [req.params.id]); res.json({ message: 'Lesson removed.' }); }));
api.post('/timetable/:id/publish', staff, wrap(async (req, res) => {
  await db.q("UPDATE timetables SET status=IF(status='draft','published','draft') WHERE id=?", [req.params.id]);
  const [tt] = await db.q('SELECT * FROM timetables WHERE id=?', [req.params.id]);
  res.json({ status: tt.status, message: tt.status === 'published' ? 'Published. Teachers and students can now see it.' : 'Unpublished. It is hidden from teachers and students.' });
}));

// ---------- View + export (non-staff only see published) ----------
async function viewData(req) {
  const u = req.session.user, st = isStaff(u);
  let type = req.query.type || (u.role === 'teacher' ? 'teacher' : 'class'), id = req.query.id || '';
  if (!st) { type = u.role === 'teacher' ? 'teacher' : 'class'; id = u.role === 'teacher' ? u.teacher_id : u.class_id; }
  const periods = await db.q(`SELECT DISTINCT academic_year,semester FROM timetables ${st ? '' : "WHERE status='published'"} ORDER BY academic_year DESC,semester DESC`);
  const per = req.query.period ? req.query.period.split('|') : periods[0] ? [periods[0].academic_year, String(periods[0].semester)] : [];
  const col = { class: 'e.class_id', teacher: 'e.teacher_id', room: 'e.room_id' }[type] || 'e.class_id';
  const options = await db.q({ class: 'SELECT id,name FROM classes ORDER BY name', teacher: 'SELECT id,name FROM teachers ORDER BY name', room: 'SELECT id,name FROM rooms ORDER BY name' }[type] || 'SELECT id,name FROM classes');
  if (!id && options[0]) id = options[0].id;
  const entries = id && per.length ? await db.q(`${ENTRY_SQL} WHERE ${col}=? AND t.academic_year=? AND t.semester=? ${st ? '' : "AND t.status='published'"} ORDER BY e.day,e.slot_id`, [id, per[0], per[1]]) : [];
  return { isStaff: st, type, id: String(id), periods, per: per.join('|'), options, entries };
}
api.get('/view', need(), wrap(async (req, res) => res.json({ ...(await viewData(req)), slots: await db.q('SELECT * FROM time_slots ORDER BY start_time') })));
api.get('/export', need(), wrap(async (req, res) => {
  const { entries } = await viewData(req); const slots = await db.q('SELECT * FROM time_slots'); const lbl = Object.fromEntries(slots.map(s => [s.id, s.label]));
  sendCsv(res, 'timetable.csv', ['Day,Time,Module code,Module,Teacher,Class,Room', ...entries.map(e => [DAYS[e.day], lbl[e.slot_id], e.code, e.module, e.teacher, e.class_name, e.room].map(csvEsc).join(','))]);
}));

// ---------- Teacher lesson alerts ----------
api.get('/my-lessons', need('teacher'), wrap(async (req, res) => {
  const tid = req.session.user.teacher_id; if (!tid) return res.json({ lessons: [], leadMinutes: 10 });
  const [p] = await db.q("SELECT academic_year,semester FROM timetables WHERE status='published' ORDER BY academic_year DESC,semester DESC LIMIT 1");
  const lessons = p ? await db.q(`SELECT e.id,e.day,m.code,m.name module,c.name class_name,r.name room,
      TIME_FORMAT(s.start_time,'%H:%i') start_time,TIME_FORMAT(s.end_time,'%H:%i') end_time
    FROM timetable_entries e JOIN timetables t ON t.id=e.timetable_id JOIN modules m ON m.id=e.module_id
    JOIN classes c ON c.id=e.class_id JOIN rooms r ON r.id=e.room_id JOIN time_slots s ON s.id=e.slot_id
    WHERE e.teacher_id=? AND t.status='published' AND t.academic_year=? AND t.semester=?`, [tid, p.academic_year, p.semester]) : [];
  res.json({ lessons, leadMinutes: +process.env.NOTIFY_LEAD_MINUTES || 10 });
}));

// ---------- Exam timetables ----------
const EXAM_SQL = `SELECT x.*,m.code,m.name module,m.teacher_id lecturer_id,c.name class_name,c.students,r.name room,te.name invigilator,
  s.label slot_label,TIME_FORMAT(s.start_time,'%H:%i') start_time,TIME_FORMAT(s.end_time,'%H:%i') end_time,p.status,p.name period_name
  FROM exam_entries x JOIN modules m ON m.id=x.module_id JOIN classes c ON c.id=x.class_id JOIN rooms r ON r.id=x.room_id
  LEFT JOIN teachers te ON te.id=x.invigilator_id JOIN exam_slots s ON s.id=x.slot_id JOIN exam_periods p ON p.id=x.period_id`;
api.get('/exams', staff, wrap(async (req, res) => res.json({ periods: await db.q(`SELECT p.*,(SELECT COUNT(*) FROM exam_entries x WHERE x.period_id=p.id) scheduled,
  (SELECT COUNT(*) FROM modules m WHERE m.semester=p.semester) total FROM exam_periods p ORDER BY p.start_date DESC`) })));
api.post('/exams', staff, wrap(async (req, res) => {
  const b = req.body;
  if (!b.name || !b.start_date || !b.end_date) bad('Fill in the name and both dates.');
  if (b.end_date < b.start_date) bad('The end date must be on or after the start date.');
  if (!ex.dateRange(b.start_date, b.end_date).length) bad('That range has no weekdays. Choose dates that include at least one weekday.');
  try {
    const r = await db.q('INSERT INTO exam_periods (name,academic_year,semester,start_date,end_date) VALUES (?,?,?,?,?)', [b.name, b.academic_year, b.semester, b.start_date, b.end_date]);
    res.json({ id: r.insertId, message: 'Exam period created. Generate the timetable or add exams by hand.' });
  } catch (e) { bad(e.code === 'ER_DUP_ENTRY' ? 'An exam period with that name already exists for that year and semester.' : e.message); }
}));
api.get('/exams/:id', staff, wrap(async (req, res) => {
  const [period] = await db.q('SELECT * FROM exam_periods WHERE id=?', [req.params.id]);
  if (!period) bad('Exam period not found.', 404);
  res.json({ period, dates: ex.dateRange(period.start_date, period.end_date),
    entries: await db.q(EXAM_SQL + ' WHERE x.period_id=? ORDER BY x.exam_date,x.slot_id,c.name', [period.id]),
    unscheduled: await db.q(`SELECT m.*,c.name class_name FROM modules m JOIN classes c ON c.id=m.class_id WHERE m.semester=?
      AND m.id NOT IN (SELECT module_id FROM exam_entries WHERE period_id=?) ORDER BY c.name,m.code`, [period.semester, period.id]),
    slots: await db.q('SELECT * FROM exam_slots ORDER BY start_time'), rooms: await db.q('SELECT * FROM rooms ORDER BY name'),
    teachers: await db.q('SELECT id,name FROM teachers ORDER BY name') });
}));
api.post('/exams/:id/generate', staff, wrap(async (req, res) => {
  const [period] = await db.q('SELECT * FROM exam_periods WHERE id=?', [req.params.id]);
  const mods = await db.q('SELECT * FROM modules WHERE semester=?', [period.semester]);
  if (!mods.length) return res.json({ type: 'warning', message: `There are no modules in semester ${period.semester} yet.` });
  const classes = Object.fromEntries((await db.q('SELECT * FROM classes')).map(c => [c.id, c]));
  const rooms = await db.q('SELECT * FROM rooms'), slots = await db.q('SELECT * FROM exam_slots'), teachers = await db.q('SELECT id,name FROM teachers');
  await db.q('DELETE FROM exam_entries WHERE period_id=?', [period.id]);
  const { placed, missing } = ex.generate(mods, classes, rooms, slots, ex.dateRange(period.start_date, period.end_date), teachers);
  if (placed.length) await db.q('INSERT INTO exam_entries (period_id,module_id,class_id,room_id,invigilator_id,exam_date,slot_id) VALUES ?',
    [placed.map(e => [period.id, e.module_id, e.class_id, e.room_id, e.invigilator_id, e.exam_date, e.slot_id])]);
  res.json(missing.length ? { type: 'warning', message: `Scheduled ${placed.length} exams. Could not place: ${missing.join('; ')}. Extend the dates, add rooms or add them by hand.` }
    : { type: 'success', message: `Exam timetable generated: ${placed.length} exams, no clashes.` });
}));
api.post('/exams/:id/publish', staff, wrap(async (req, res) => {
  await db.q("UPDATE exam_periods SET status=IF(status='draft','published','draft') WHERE id=?", [req.params.id]);
  const [p] = await db.q('SELECT * FROM exam_periods WHERE id=?', [req.params.id]);
  res.json({ status: p.status, message: p.status === 'published' ? 'Published. Teachers and students can now see the exam timetable.' : 'Unpublished. It is hidden from teachers and students.' });
}));
api.delete('/exams/:id', staff, wrap(async (req, res) => { await db.q('DELETE FROM exam_periods WHERE id=?', [req.params.id]); res.json({ message: 'Exam period deleted.' }); }));
async function saveExam(req, res, id) {
  const b = req.body, [period] = await db.q('SELECT * FROM exam_periods WHERE id=?', [b.period_id]);
  const [m] = await db.q('SELECT * FROM modules WHERE id=?', [b.module_id]), [room] = await db.q('SELECT * FROM rooms WHERE id=?', [b.room_id]);
  if (!m || !room) bad('Choose a module and a room.');
  const [cls] = await db.q('SELECT * FROM classes WHERE id=?', [m.class_id]);
  const e = { class_id: m.class_id, room_id: b.room_id, invigilator_id: b.invigilator_id || null, exam_date: b.exam_date, slot_id: b.slot_id };
  const why = ex.check(await ex.loadBusy(period.id, id), e, room, cls, period);
  if (why) bad('Not saved. ' + why);
  try {
    if (id) await db.q('UPDATE exam_entries SET room_id=?,invigilator_id=?,exam_date=?,slot_id=? WHERE id=?', [e.room_id, e.invigilator_id, e.exam_date, e.slot_id, id]);
    else await db.q('INSERT INTO exam_entries (period_id,module_id,class_id,room_id,invigilator_id,exam_date,slot_id) VALUES (?,?,?,?,?,?,?)', [period.id, m.id, e.class_id, e.room_id, e.invigilator_id, e.exam_date, e.slot_id]);
  } catch (err) { bad(err.code === 'ER_DUP_ENTRY' ? 'That module already has an exam in this period.' : err.message); }
  res.json({ message: 'Exam saved.' });
}
api.post('/exam-entries', staff, wrap((req, res) => saveExam(req, res, 0)));
api.put('/exam-entries/:id', staff, wrap((req, res) => saveExam(req, res, +req.params.id)));
api.delete('/exam-entries/:id', staff, wrap(async (req, res) => { await db.q('DELETE FROM exam_entries WHERE id=?', [req.params.id]); res.json({ message: 'Exam removed.' }); }));

// Students: their class. Teachers: exams they invigilate or teach. Non-staff only see published periods.
async function examViewData(req) {
  const u = req.session.user, st = isStaff(u);
  let type = req.query.type || 'all', id = req.query.id || '';
  if (!st) { type = u.role === 'teacher' ? 'teacher' : 'class'; id = u.role === 'teacher' ? u.teacher_id : u.class_id; }
  const periods = await db.q(`SELECT * FROM exam_periods ${st ? '' : "WHERE status='published'"} ORDER BY start_date DESC`);
  const pid = req.query.period || (periods[0] && periods[0].id) || '';
  const optSql = { class: 'SELECT id,name FROM classes ORDER BY name', teacher: 'SELECT id,name FROM teachers ORDER BY name', room: 'SELECT id,name FROM rooms ORDER BY name' }[type];
  const options = optSql ? await db.q(optSql) : [];
  if (optSql && !id && options[0]) id = options[0].id;
  const cond = { class: 'x.class_id=?', room: 'x.room_id=?', teacher: '(x.invigilator_id=? OR m.teacher_id=?)' }[type];
  const args = [pid]; if (cond) args.push(id); if (type === 'teacher') args.push(id);
  const entries = pid && periods.some(p => String(p.id) === String(pid))
    ? await db.q(`${EXAM_SQL} WHERE x.period_id=? ${cond ? 'AND ' + cond : ''} ${st ? '' : "AND p.status='published'"} ORDER BY x.exam_date,x.slot_id,c.name`, args) : [];
  return { isStaff: st, type, id: String(id), periods, pid: String(pid), options, entries };
}
api.get('/exam-view', need(), wrap(async (req, res) => res.json(await examViewData(req))));
api.get('/exam-export', need(), wrap(async (req, res) => {
  const { entries } = await examViewData(req);
  sendCsv(res, 'exam-timetable.csv', ['Date,Day,Time,Module code,Module,Class,Room,Invigilator',
    ...entries.map(e => [e.exam_date, fmtDate(e.exam_date).split(',')[0], e.start_time + '-' + e.end_time, e.code, e.module, e.class_name, e.room, e.invigilator].map(csvEsc).join(','))]);
}));

// ---------- Generic CRUD (teachers, classes, rooms, modules, users) ----------
const F = (n, l, t = 'text', extra = {}) => ({ n, l, t, ...extra });
const E = {
  teachers: { title: 'Teacher', list: 'SELECT * FROM teachers ORDER BY name', avail: true,
    cols: [['name', 'Name'], ['staff_id', 'Staff ID'], ['email', 'Email'], ['phone', 'Phone'], ['max_hours', 'Max hrs/week']],
    fields: [F('name', 'Full name', 'text', { req: 1 }), F('staff_id', 'Staff ID'), F('email', 'Email', 'email'), F('phone', 'Phone'), F('max_hours', 'Maximum teaching hours per week', 'number', { req: 1, def: 20 })] },
  classes: { title: 'Class', list: 'SELECT * FROM classes ORDER BY name',
    cols: [['name', 'Class'], ['program', 'Program'], ['year', 'Year'], ['students', 'Students']],
    fields: [F('name', 'Class name (e.g. SWE Year 3)', 'text', { req: 1 }), F('program', 'Program'), F('year', 'Year', 'number', { req: 1, def: 1 }), F('students', 'Number of students', 'number', { req: 1, def: 30 })] },
  rooms: { title: 'Room', list: 'SELECT * FROM rooms ORDER BY name',
    cols: [['name', 'Room'], ['capacity', 'Capacity'], ['type', 'Type']],
    fields: [F('name', 'Room name', 'text', { req: 1 }), F('capacity', 'Capacity', 'number', { req: 1, def: 40 }), F('type', 'Type', 'select', { req: 1, opts: [['classroom', 'Classroom'], ['laboratory', 'Laboratory']] })] },
  modules: { title: 'Module', list: `SELECT m.*,c.name class_name,t.name teacher_name FROM modules m JOIN classes c ON c.id=m.class_id LEFT JOIN teachers t ON t.id=m.teacher_id ORDER BY c.name,m.code`,
    cols: [['code', 'Code'], ['name', 'Module'], ['class_name', 'Class'], ['semester', 'Sem'], ['weekly_hours', 'Hrs/week'], ['teacher_name', 'Teacher']],
    fields: [F('code', 'Module code (e.g. SWE301)', 'text', { req: 1 }), F('name', 'Module name', 'text', { req: 1 }),
      F('class_id', 'Class', 'select', { req: 1, opts: 'SELECT id,name FROM classes ORDER BY name' }),
      F('teacher_id', 'Assigned teacher', 'select', { opts: 'SELECT id,name FROM teachers ORDER BY name' }),
      F('semester', 'Semester', 'select', { req: 1, opts: [[1, 'Semester 1'], [2, 'Semester 2']] }),
      F('weekly_hours', 'Weekly hours (multiples of 2)', 'number', { req: 1, def: 2 }),
      F('room_type', 'Needs room type', 'select', { req: 1, opts: [['classroom', 'Classroom'], ['laboratory', 'Laboratory']] })] },
  users: { title: 'User', roles: ['admin'], noEdit: true, hash: 'password_hash', list: 'SELECT id,username,full_name,role,teacher_id,class_id FROM users ORDER BY role,username',
    cols: [['username', 'Username'], ['full_name', 'Name'], ['role', 'Role']],
    fields: [F('username', 'Username', 'text', { req: 1 }), F('full_name', 'Full name', 'text', { req: 1 }), F('password_hash', 'Password', 'password', { req: 1 }),
      F('role', 'Role', 'select', { req: 1, opts: [['hod', 'HOD'], ['admin', 'Administrator'], ['teacher', 'Teacher'], ['student', 'Student']] }),
      F('teacher_id', 'Linked teacher (for teacher accounts)', 'select', { opts: 'SELECT id,name FROM teachers ORDER BY name' }),
      F('class_id', 'Linked class (for student accounts)', 'select', { opts: 'SELECT id,name FROM classes ORDER BY name' })] }
};
const entity = (req, res, next) => { const c = E[req.params.e]; if (!c) return res.status(404).json({ error: 'Unknown page.' }); req.cfg = c; need(...(c.roles || ['hod', 'admin']))(req, res, next); };
const vals = req => Promise.all(req.cfg.fields.map(async f => { const v = req.body[f.n]; return f.n === req.cfg.hash ? bcrypt.hash(String(v || ''), 10) : v === '' || v === undefined ? null : v; }));
const dupMsg = 'That already exists (duplicate code, name or username).';
api.get('/crud/:e', entity, wrap(async (req, res) => {
  const c = req.cfg;
  const fields = await Promise.all(c.fields.map(async f => ({ ...f, opts: undefined, options: typeof f.opts === 'string' ? (await db.q(f.opts)).map(r => [r.id, r.name]) : f.opts })));
  res.json({ title: c.title, cols: c.cols, avail: !!c.avail, noEdit: !!c.noEdit, fields, rows: await db.q(c.list) });
}));
api.post('/crud/:e', entity, wrap(async (req, res) => {
  try { await db.q(`INSERT INTO ${req.params.e} (${req.cfg.fields.map(f => f.n)}) VALUES (?)`, [await vals(req)]); res.json({ message: req.cfg.title + ' added.' }); }
  catch (e) { bad(e.code === 'ER_DUP_ENTRY' ? dupMsg : e.message); }
}));
api.put('/crud/:e/:id', entity, wrap(async (req, res) => {
  if (req.cfg.noEdit) bad('This cannot be edited.');
  try { await db.q(`UPDATE ${req.params.e} SET ${req.cfg.fields.map(f => f.n + '=?')} WHERE id=?`, [...(await vals(req)), req.params.id]); res.json({ message: req.cfg.title + ' updated.' }); }
  catch (e) { bad(e.code === 'ER_DUP_ENTRY' ? dupMsg : e.message); }
}));
api.delete('/crud/:e/:id', entity, wrap(async (req, res) => {
  try { await db.q(`DELETE FROM ${req.params.e} WHERE id=?`, [req.params.id]); res.json({ message: req.cfg.title + ' deleted.' }); }
  catch (e) { bad('Cannot delete: ' + e.message); }
}));

app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Serve the built React app (npm run build) from the same server
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html'))); }

app.use((err, req, res, next) => { if (!err.status) console.error(err); res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong: ' + err.message }); });
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Timetable HQ API running on http://localhost:' + PORT));
