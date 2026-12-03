# Timetable HQ — HOD Timetable Management System
**React** (Vite) front end · **Node.js + Express** JSON API · **MySQL** database.

## Run it
1. `npm install`
2. Copy `.env.example` to `.env` and set your MySQL user/password.
3. `npm run setup` — creates the database, tables (lessons + exams), sample data and logins. Re-running wipes the data.
4. Pick one:
   - **Development** (hot reload): `npm --prefix client install`, then `npm run dev` → open http://localhost:5173 (React) — it talks to the API on port 3000.
   - **Production**: `npm run build` then `npm start` → open http://localhost:3000 (Express serves the built React app and the API together).

Logins: `hod / hod123` and `admin / admin123`. Change them after first login (admin → Users).
Already running the earlier version? Run `npm run migrate` once to add the exam tables without losing data.

## Pages
- **`/` (visitors)**: a landing page that comes first, with features, how it works, exam timetables, who it is for, FAQ and a **Log in** button. Logged-in users go straight to the dashboard instead.
- **`/login`**: the login page. Visitors who open any other private address are sent here.
- Landing page code: `client/src/pages/Landing.jsx` and styles in `client/src/landing.css` (scoped under `.lp`, so the app screens are not affected).

## Features
- Classes, teachers (max hours + unavailable periods), rooms/labs, modules, and user accounts (admin).
- **Timetable Builder**: auto-generate (randomised constraint solver) or add/move lessons by hand. Every save checks class, teacher and room double-booking, teacher unavailability, room capacity and teacher max hours.
- **Exam Timetables**: create an exam period (name, year, semester, date range) → auto-generate. Each module of the semester gets one weekday exam in a Morning (08:00–11:00) or Afternoon (13:00–16:00) session. It avoids class/room/invigilator clashes and undersized rooms, spreads each class's papers apart, shares invigilation duty evenly, and lists anything it could not place. Move, add or remove exams by hand with the same clash checks. Exam sessions are rows in `exam_slots`.
- **Publish** lesson timetables and exam timetables; teacher and student accounts only see published ones (*My timetable*, *My exams*). Students see their class; teachers see lessons and exams they invigilate or teach.
- Print / save as PDF, or export CSV (opens in Excel).
- Teacher lesson alerts (before, at start, at end) while the site is open — `NOTIFY_LEAD_MINUTES` in `.env`.

## Project layout
```
server/   index.js (REST API) · scheduler.js (lessons) · examsched.js (exams) · schema*.sql · setup.js · migrate-exams.js · db.js
client/   Vite + React app: src/App.jsx (routes), src/ui.jsx (layout, shared pieces), src/pages/* (one file per screen)
```
API routes all live under `/api` (session cookie login). Staff-only routes return 403 to teachers and students.
