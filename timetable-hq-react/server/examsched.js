// Exam timetable scheduler + conflict checker (separate from the weekly lesson scheduler).
const db = require('./db');
const key = (...a) => a.join('|');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Weekdays (Mon-Fri) between two YYYY-MM-DD dates, inclusive.
function dateRange(start, end) {
  const out = []; let d = new Date(start + 'T00:00:00Z'); const e = new Date(end + 'T00:00:00Z');
  while (d <= e) { const dow = d.getUTCDay(); if (dow !== 0 && dow !== 6) out.push(d.toISOString().slice(0, 10)); d = new Date(d.getTime() + 864e5); }
  return out;
}

// Everything already booked in one exam period.
async function loadBusy(periodId, excludeEntryId = 0) {
  const rows = await db.q('SELECT class_id,room_id,invigilator_id,exam_date,slot_id FROM exam_entries WHERE period_id=? AND id<>?', [periodId, excludeEntryId]);
  const b = { c: new Set(), r: new Set(), i: new Set(), duty: {} };
  rows.forEach(r => { b.c.add(key(r.class_id, r.exam_date, r.slot_id)); b.r.add(key(r.room_id, r.exam_date, r.slot_id));
    if (r.invigilator_id) { b.i.add(key(r.invigilator_id, r.exam_date, r.slot_id)); b.duty[r.invigilator_id] = (b.duty[r.invigilator_id] || 0) + 1; } });
  return b;
}

// Returns a human-readable reason if the exam cannot go there, else null.
function check(b, e, room, cls, period) {
  const dow = new Date(e.exam_date + 'T00:00:00Z').getUTCDay();
  if (e.exam_date < period.start_date || e.exam_date > period.end_date) return `That date is outside the exam period (${period.start_date} to ${period.end_date}).`;
  if (dow === 0 || dow === 6) return 'Exams are not scheduled on weekends.';
  if (b.c.has(key(e.class_id, e.exam_date, e.slot_id))) return 'This class already has an exam at that time.';
  if (b.r.has(key(e.room_id, e.exam_date, e.slot_id))) return 'The room is already booked for another exam at that time.';
  if (room.capacity < cls.students) return `Room ${room.name} holds ${room.capacity}, but the class has ${cls.students} students.`;
  if (e.invigilator_id && b.i.has(key(e.invigilator_id, e.exam_date, e.slot_id))) return 'That invigilator is already invigilating another exam at that time.';
  return null;
}

// Randomised greedy passes; keeps the attempt that places the most exams.
// Spreads each class's exams apart (rest days between papers) and shares invigilation duty evenly.
function generate(mods, classes, rooms, slots, dates, teachers) {
  let best = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const b = { c: new Set(), r: new Set(), i: new Set(), duty: {} };
    const placed = [], missing = [], used = {};
    for (const m of shuffle([...mods])) {
      const cls = classes[m.class_id];
      const suitable = rooms.filter(r => r.capacity >= cls.students)
        .sort((x, z) => (x.type === 'classroom' ? 0 : 1) - (z.type === 'classroom' ? 0 : 1) || x.capacity - z.capacity);
      if (!suitable.length) { missing.push(`${m.code}: no room holds ${cls.students} students`); continue; }
      const days = used[cls.id] || [];
      const cost = c => { if (!days.length) return 0; const d = Math.min(...days.map(x => Math.abs(x - c.di))); return d === 0 ? 1000 : 100 / d; };
      const cells = shuffle(dates.flatMap((d, di) => slots.map(s => ({ d, di, s: s.id })))).sort((x, z) => cost(x) - cost(z));
      let done = false;
      for (const c of cells) {
        if (b.c.has(key(cls.id, c.d, c.s))) continue;
        const room = suitable.find(r => !b.r.has(key(r.id, c.d, c.s)));
        if (!room) continue;
        const free = shuffle(teachers.filter(t => !b.i.has(key(t.id, c.d, c.s))))
          .sort((x, z) => (b.duty[x.id] || 0) - (b.duty[z.id] || 0) || (x.id === m.teacher_id) - (z.id === m.teacher_id));
        const inv = free[0] ? free[0].id : null;
        const e = { module_id: m.id, class_id: cls.id, room_id: room.id, invigilator_id: inv, exam_date: c.d, slot_id: c.s };
        b.c.add(key(cls.id, c.d, c.s)); b.r.add(key(room.id, c.d, c.s));
        if (inv) { b.i.add(key(inv, c.d, c.s)); b.duty[inv] = (b.duty[inv] || 0) + 1; }
        (used[cls.id] = used[cls.id] || []).push(c.di); placed.push(e); done = true; break;
      }
      if (!done) missing.push(`${m.code}: no free date, slot and room left`);
    }
    if (!best || missing.length < best.missing.length) best = { placed, missing };
    if (!missing.length) break;
  }
  return best;
}
module.exports = { dateRange, loadBusy, check, generate };
