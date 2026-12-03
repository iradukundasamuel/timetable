import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Lesson alerts for teachers: heads-up before a lesson, "time to go" at the start, "lesson ended" at the end.
export default function TeacherAlerts() {
  const [toasts, setToasts] = useState([]);
  const data = useRef({ lessons: [], lead: 600000 });
  const push = (kind, title, body) => {
    const id = Math.random();
    setToasts(t => [...t, { id, kind, title, body }]);
    try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(a.currentTime + 0.35); } catch (e) {}
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body });
  };
  useEffect(() => {
    let timer, dead = false;
    const at = t => { const [h, m] = t.split(':'); const d = new Date(); d.setHours(+h, +m, 0, 0); return d.getTime(); };
    const seen = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const mark = k => { try { localStorage.setItem(k, '1'); } catch (e) {} };
    const tick = () => {
      const now = Date.now(), today = new Date(), day = today.getDay(), stamp = today.toDateString(), LEAD = data.current.lead;
      data.current.lessons.filter(l => l.day === day).forEach(l => {
        const start = at(l.start_time), end = at(l.end_time), where = `${l.module} · ${l.class_name} · ${l.room}`;
        const fire = (type, kind, title, body) => { const k = `n|${stamp}|${l.id}|${type}`; if (!seen(k)) { mark(k); push(kind, title, body); } };
        if (now >= start - LEAD && now < start) fire('pre', 'warning', `${l.code} starts in ${Math.max(1, Math.ceil((start - now) / 60000))} min`, `Get ready and head to class. ${where} (${l.start_time}).`);
        else if (now >= start && now < start + 5 * 60000) fire('start', 'success', `Time to go to class: ${l.code}`, `Your lesson is starting now. ${where}.`);
        if (now >= end && now < end + 10 * 60000) fire('end', 'secondary', `${l.code} has ended`, `Your lesson time (${l.start_time}–${l.end_time}) is over. ${where}.`);
      });
    };
    api('/my-lessons').then(d => { if (dead) return; data.current = { lessons: d.lessons || [], lead: d.leadMinutes * 60000 }; tick(); timer = setInterval(tick, 15000); }).catch(() => {});
    return () => { dead = true; clearInterval(timer); };
  }, []);
  const enable = async () => {
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    push('info', 'Alerts are on', 'You will be told when to go to class and when each lesson ends. Keep this page open.');
  };
  return <>
    <div className="noprint mb-3"><button className="btn btn-sm btn-outline-secondary" onClick={enable}>🔔 Enable lesson alerts</button></div>
    <div style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 2000, width: 340, maxWidth: '92vw' }}>
      {toasts.map(t => <div key={t.id} className={`alert alert-${t.kind} alert-dismissible shadow`}><b>{t.title}</b><div>{t.body}</div>
        <button type="button" className="btn-close" onClick={() => setToasts(x => x.filter(y => y.id !== t.id))} /></div>)}
    </div></>;
}
