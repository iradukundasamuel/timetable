// Constraint-based timetable scheduler + conflict checker.
const db = require('./db');
const SLOT_HOURS = 2;                       // every time slot is a 2-hour block
const DAYS = [1, 2, 3, 4, 5];
const key = (a, d, s) => `${a}|${d}|${s}`;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Everything already booked for a given academic year + semester (all classes), plus teacher unavailability.
async function loadBusy(year, sem, excludeEntryId = 0) {
  const rows = await db.q(`SELECT e.class_id,e.teacher_id,e.room_id,e.day,e.slot_id FROM timetable_entries e
    JOIN timetables t ON t.id=e.timetable_id WHERE t.academic_year=? AND t.semester=? AND e.id<>?`, [year, sem, excludeEntryId]);
  const b = { c: new Set(), t: new Set(), r: new Set(), u: new Set(), h: {} };
  rows.forEach(r => { b.c.add(key(r.class_id, r.day, r.slot_id)); b.t.add(key(r.teacher_id, r.day, r.slot_id));
    b.r.add(key(r.room_id, r.day, r.slot_id)); b.h[r.teacher_id] = (b.h[r.teacher_id] || 0) + SLOT_HOURS; });
  (await db.q('SELECT teacher_id,day,slot_id FROM teacher_unavailable')).forEach(r => b.u.add(key(r.teacher_id, r.day, r.slot_id)));
  return b;
}

// Returns a human-readable reason if the lesson cannot go there, else null.
function check(b, { class_id, teacher_id, room_id, day, slot_id }, room, cls, maxHours) {
  if (b.c.has(key(class_id, day, slot_id))) return 'This class already has a lesson at that time.';
  if (b.t.has(key(teacher_id, day, slot_id))) return 'The teacher is already teaching another class at that time.';
  if (b.u.has(key(teacher_id, day, slot_id))) return 'The teacher is marked unavailable at that time.';
  if (b.r.has(key(room_id, day, slot_id))) return 'The room is already booked at that time.';
  if (room.capacity < cls.students) return `Room ${room.name} holds ${room.capacity}, but the class has ${cls.students} students.`;
  if ((b.h[teacher_id] || 0) + SLOT_HOURS > maxHours) return "That would exceed the teacher's maximum weekly hours.";
  return null;
}

function book(b, e) {
  b.c.add(key(e.class_id, e.day, e.slot_id)); b.t.add(key(e.teacher_id, e.day, e.slot_id)); b.r.add(key(e.room_id, e.day, e.slot_id));
  b.h[e.teacher_id] = (b.h[e.teacher_id] || 0) + SLOT_HOURS;
}

// Tries many randomised greedy passes and keeps the one that places the most lessons.
function generate(mods, cls, rooms, slots, base) {
  let best = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const b = { c: new Set(base.c), t: new Set(base.t), r: new Set(base.r), u: base.u, h: { ...base.h } };
    const placed = [], missing = [], perDay = {};
    const jobs = [];
    mods.forEach(m => { for (let i = 0; i < Math.ceil(m.weekly_hours / SLOT_HOURS); i++) jobs.push(m); });
    shuffle(jobs);
    for (const m of jobs) {
      if (!m.teacher_id) { missing.push(`${m.code}: no teacher assigned`); continue; }
      const suitable = rooms.filter(r => r.type === m.room_type && r.capacity >= cls.students).sort((a, z) => a.capacity - z.capacity);
      const cells = shuffle(DAYS.flatMap(d => slots.map(s => [d, s.id])))
        .sort((x, y) => (perDay[m.id + '|' + x[0]] || 0) - (perDay[m.id + '|' + y[0]] || 0)); // spread a module across days
      let done = false;
      for (const [day, slot_id] of cells) {
        for (const r of suitable) {
          const e = { module_id: m.id, class_id: cls.id, teacher_id: m.teacher_id, room_id: r.id, day, slot_id };
          if (!check(b, e, r, cls, m.max_hours)) { book(b, e); placed.push(e); perDay[m.id + '|' + day] = (perDay[m.id + '|' + day] || 0) + 1; done = true; break; }
        }
        if (done) break;
      }
      if (!done) missing.push(`${m.code}: could not find a free slot, room or teacher time`);
    }
    if (!best || missing.length < best.missing.length) best = { placed, missing };
    if (!missing.length) break;
  }
  return best;
}
module.exports = { loadBusy, check, generate, SLOT_HOURS };
