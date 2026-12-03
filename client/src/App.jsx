import { useEffect, useState, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { api } from './api.js';
import { AppCtx, Layout, Loading } from './ui.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Crud from './pages/Crud.jsx';
import Availability from './pages/Availability.jsx';
import TimetableBuilder from './pages/TimetableBuilder.jsx';
import ViewTimetable from './pages/ViewTimetable.jsx';
import Exams from './pages/Exams.jsx';
import ExamBuilder from './pages/ExamBuilder.jsx';
import ExamView from './pages/ExamView.jsx';

export default function App() {
  const [user, setUser] = useState(undefined), [flash, setFlash] = useState(null), loc = useLocation();
  useEffect(() => { api('/me').then(d => setUser(d.user)).catch(() => setUser(null)); }, []);
  const notify = useCallback((t, m) => { setFlash({ t, m }); }, []);
  useEffect(() => { setFlash(null); }, [loc.pathname]);
  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 9000); return () => clearTimeout(id); }, [flash]);
  if (user === undefined) return <main className="main"><Loading /></main>;
  const staff = user && ['hod', 'admin'].includes(user.role);
  return <AppCtx.Provider value={{ user, setUser, flash, notify }}><Routes>
    <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
    {!user ? <>
      <Route path="/" element={<Landing />} />
      <Route path="*" element={<Navigate to="/login" />} />
    </> : <Route element={<Layout />}>
      <Route path="/" element={staff ? <Dashboard /> : <Navigate to="/view" />} />
      {staff && <>
        {['classes', 'modules', 'teachers', 'rooms'].map(e => <Route key={e} path={'/' + e} element={<Crud key={e} entity={e} />} />)}
        <Route path="/teachers/:id/availability" element={<Availability />} />
        <Route path="/timetable" element={<TimetableBuilder />} />
        <Route path="/exams" element={<Exams />} />
        <Route path="/exams/:id" element={<ExamBuilder />} />
      </>}
      {user.role === 'admin' && <Route path="/users" element={<Crud key="users" entity="users" />} />}
      <Route path="/view" element={<ViewTimetable />} />
      <Route path="/exam-view" element={<ExamView />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Route>}
  </Routes></AppCtx.Provider>;
}
