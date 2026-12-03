import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, Bell, CalendarCheck, CalendarRange, Check, ChevronDown, DoorOpen, Eye, FileSpreadsheet,
  GraduationCap, Layers, LogIn, Menu, Presentation, Printer, Rocket, ShieldCheck, Sparkles, UserCog, Wand2, X,
} from 'lucide-react';

const YEAR = new Date().getFullYear();

// ---------- small helpers ----------
function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`lp-reveal${seen ? ' is-in' : ''} ${className}`.trim()} style={{ '--d': `${delay}ms` }} {...rest}>{children}</Tag>;
}

// A card with a soft light that follows the pointer.
function GlowCard({ className = '', children }) {
  const move = e => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return <article className={`lp-card ${className}`} onPointerMove={move}>{children}</article>;
}

// ---------- sample data (decorative; labelled as a sample) ----------
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const TIMES = ['08:00', '10:00', '13:00', '15:00'];
const LESSONS = [
  { d: 1, r: 1, code: 'SWE301', room: 'A1', tone: 'gold' },
  { d: 3, r: 1, code: 'DB302', room: 'Lab 1', tone: 'sky' },
  { d: 2, r: 2, code: 'NET303', room: 'A2', tone: 'mint' },
  { d: 4, r: 2, code: 'SWE301', room: 'A1', tone: 'gold' },
  { d: 1, r: 3, code: 'PY304', room: 'Lab 2', tone: 'rose' },
  { d: 5, r: 3, code: 'DB302', room: 'Lab 1', tone: 'sky' },
  { d: 3, r: 4, code: 'NET303', room: 'A2', tone: 'mint' },
  { d: 5, r: 1, code: 'PY304', room: 'Lab 2', tone: 'rose' },
];
const EXAM_ROWS = [
  { date: 'Mon 7 Dec', am: { c: 'PY304', r: 'Room A1' }, pm: null },
  { date: 'Tue 8 Dec', am: { c: 'SWE202', r: 'Room A1' }, pm: { c: 'DB302', r: 'Room A2' } },
  { date: 'Thu 10 Dec', am: null, pm: { c: 'NET303', r: 'Room A1' } },
];

const NAV = [['features', 'Features'], ['how', 'How it works'], ['exams', 'Exams'], ['roles', 'Who it is for'], ['faq', 'FAQ']];
const TICKER = ['Clash detection', 'Room capacity checks', 'Teacher availability', 'Weekly hour limits', 'Exam scheduling', 'Invigilator duty', 'Publish control', 'Print & PDF', 'CSV export', 'Lesson alerts'];

const FEATURES = [
  { Icon: Wand2, title: 'Generate a timetable automatically', text: 'Pick a class, year and semester, then let the scheduler place every lesson. It tries many arrangements and keeps the best one, and it tells you plainly what it could not place.', cls: 'span-3', hero: true },
  { Icon: ShieldCheck, title: 'Clash checks on every change', text: 'A class, a teacher or a room can never be in two places at once. Room size, teacher availability and weekly hour limits are checked too, whether you generate or edit by hand.', cls: 'span-3' },
  { Icon: CalendarRange, title: 'Exam timetables', text: 'Create an exam period, generate papers across weekdays and sessions, and spread each class’s exams apart.', cls: 'span-2' },
  { Icon: Eye, title: 'Drafts stay private', text: 'Teachers and students only see what you publish. Unpublish to pull it back at any time.', cls: 'span-2' },
  { Icon: Bell, title: 'Lesson alerts', text: 'Teachers get a heads-up before class, a nudge at the start and a note when it ends, while the site is open.', cls: 'span-2' },
  { Icon: Printer, title: 'Print or save as PDF', text: 'A clean print layout for notice boards, with menus and buttons hidden.', cls: 'span-3' },
  { Icon: FileSpreadsheet, title: 'Export to Excel', text: 'Download any view, by class, teacher or room, as a CSV file that opens in Excel.', cls: 'span-3' },
];

const STEPS = [
  { n: '01', title: 'Add your data', text: 'Classes, teachers, rooms and labs, and the modules each class studies.' },
  { n: '02', title: 'Set availability', text: 'Mark the periods when a teacher cannot teach, and give each teacher a weekly limit.' },
  { n: '03', title: 'Generate and fine-tune', text: 'Let the scheduler build it, then move any lesson by hand. Every move is checked.' },
  { n: '04', title: 'Publish', text: 'One click and teachers and students can see their own timetable.' },
];

const ROLES = [
  { key: 'hod', label: 'HOD & admin', Icon: UserCog, title: 'Run the whole department', points: ['Manage classes, teachers, rooms and modules', 'Generate and edit lesson and exam timetables', 'Publish or unpublish with one click', 'Admins also create and manage user accounts'] },
  { key: 'teacher', label: 'Teachers', Icon: Presentation, title: 'Know where to be, and when', points: ['See your own lessons for the published timetable', 'See exams you invigilate or teach', 'Get alerts before, at the start and at the end of a lesson', 'Print or export your week'] },
  { key: 'student', label: 'Students', Icon: GraduationCap, title: 'Your class, nothing else', points: ['See your class’s lessons in a simple weekly grid', 'See your exam dates, times and rooms', 'Only published timetables are shown', 'Print it or save it as PDF'] },
];

const FAQ = [
  ['Who can create an account?', 'Accounts are created by an administrator. There is no public sign-up, so only people your department has added can log in.'],
  ['Can students see a timetable I am still working on?', 'No. Draft timetables are visible only to the HOD and admins. Teachers and students see a timetable only after you publish it.'],
  ['What stops two lessons from clashing?', 'Every generated or hand-edited lesson is checked: the class, the teacher and the room must be free, the room must be big enough, and the teacher must be available and within their weekly hours. If something is not allowed, it is not saved and you are told why.'],
  ['Can I change a timetable after it is generated?', 'Yes. You can move, add or remove any lesson or exam by hand. The same checks run on every change.'],
  ['Does it work on a phone?', 'Yes. It runs in the browser on phones, tablets and computers, so nothing needs to be installed.'],
];

// ---------- page ----------
export default function Landing() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [role, setRole] = useState('hod');
  const active = ROLES.find(r => r.key === role);

  useEffect(() => {
    document.title = 'Timetable HQ | Clash-free lesson and exam timetables';
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = () => setOpen(false);

  return (
    <div className="lp">
      <a className="lp-skip" href="#main">Skip to content</a>

      {/* ---------- Navigation ---------- */}
      <header className={`lp-nav${scrolled ? ' is-stuck' : ''}${open ? ' is-open' : ''}`}>
        <div className="lp-wrap lp-nav-in">
          <a href="#top" className="lp-logo" aria-label="Timetable HQ"><CalendarCheck size={22} aria-hidden="true" />Timetable<b>HQ</b></a>
          <nav id="lp-links" className="lp-links" aria-label="Page sections">
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`} onClick={go}>{label}</a>)}
            <Link to="/login" className="lp-btn lp-btn-gold lp-links-cta" onClick={go}><LogIn size={16} aria-hidden="true" /> Log in</Link>
          </nav>
          <Link to="/login" className="lp-btn lp-btn-gold lp-nav-cta"><LogIn size={16} aria-hidden="true" /> Log in</Link>
          <button type="button" className="lp-burger" aria-expanded={open} aria-controls="lp-links" aria-label="Menu" onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section className="lp-hero" id="top">
          <div className="lp-blob lp-blob-a" aria-hidden="true" />
          <div className="lp-blob lp-blob-b" aria-hidden="true" />
          <div className="lp-grid-bg" aria-hidden="true" />
          <div className="lp-wrap lp-hero-in">
            <div className="lp-hero-copy">
              <span className="lp-pill"><Sparkles size={14} aria-hidden="true" /> Lessons and exams in one place</span>
              <h1>Build timetables that <span className="lp-grad">never clash.</span></h1>
              <p>Timetable HQ helps a department plan lessons and exams with teachers, rooms and classes all checked for you, then publish the result to the people who need it.</p>
              <div className="lp-cta-row">
                <Link to="/login" className="lp-btn lp-btn-gold lp-btn-lg">Log in to your account <ArrowRight size={18} aria-hidden="true" /></Link>
                <a href="#features" className="lp-btn lp-btn-ghost lp-btn-lg">See what it does</a>
              </div>
              <ul className="lp-chips" aria-label="Highlights">
                <li><Check size={15} aria-hidden="true" /> Automatic scheduling</li>
                <li><Check size={15} aria-hidden="true" /> Exam timetables</li>
                <li><Check size={15} aria-hidden="true" /> Print, PDF and Excel</li>
              </ul>
            </div>

            <div className="lp-hero-visual" aria-hidden="true">
              <div className="lp-window">
                <div className="lp-window-bar"><i /><i /><i /><span>Week view · SWE Year 3</span><em>Sample</em></div>
                <div className="lp-tt">
                  <span />
                  {DAYS.map(d => <strong key={d}>{d}</strong>)}
                  {TIMES.map((t, i) => <small key={t} style={{ gridRow: i + 2, gridColumn: 1 }}>{t}</small>)}
                  {LESSONS.map((l, i) => (
                    <div key={i} className={`lp-lesson tone-${l.tone}`} style={{ gridColumn: l.d + 1, gridRow: l.r + 1, '--i': i }}>
                      <b>{l.code}</b><span>{l.room}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="lp-float lp-float-a"><BadgeCheck size={18} /> No clashes found</div>
              <div className="lp-float lp-float-b"><Rocket size={18} /> Published to students</div>
            </div>
          </div>
        </section>

        {/* ---------- Ticker ---------- */}
        <div className="lp-ticker" aria-hidden="true">
          <div className="lp-ticker-track">
            {[...TICKER, ...TICKER].map((t, i) => <span key={i}><Layers size={15} /> {t}</span>)}
          </div>
        </div>

        {/* ---------- Features ---------- */}
        <section className="lp-section" id="features">
          <div className="lp-wrap">
            <Reveal className="lp-head">
              <span className="lp-kicker">Features</span>
              <h2>Everything a department needs to plan its week</h2>
              <p>From the first lesson to the last exam paper, with the checking done for you.</p>
            </Reveal>
            <div className="lp-bento">
              {FEATURES.map(({ Icon, title, text, cls, hero }, i) => (
                <Reveal key={title} className={cls} delay={(i % 3) * 80}>
                  <GlowCard className={hero ? 'is-feature' : ''}>
                    <span className="lp-icon"><Icon size={22} aria-hidden="true" /></span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section className="lp-section lp-tint" id="how">
          <div className="lp-wrap">
            <Reveal className="lp-head">
              <span className="lp-kicker">How it works</span>
              <h2>From empty week to published timetable in four steps</h2>
            </Reveal>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.n} delay={i * 110}>
                  <span className="lp-step-n">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- Exams spotlight ---------- */}
        <section className="lp-section" id="exams">
          <div className="lp-wrap lp-split">
            <Reveal className="lp-split-copy">
              <span className="lp-kicker">Exam timetables</span>
              <h2>Exam week, planned without the headache</h2>
              <p>Create an exam period with a date range, and the scheduler gives every module of the semester one exam on a weekday, in a morning or afternoon session.</p>
              <ul className="lp-ticks">
                <li><Check size={18} aria-hidden="true" /> No two exams for one class in the same session</li>
                <li><Check size={18} aria-hidden="true" /> Rooms big enough for the class, never double-booked</li>
                <li><Check size={18} aria-hidden="true" /> Invigilators never in two rooms at once, with duty shared evenly</li>
                <li><Check size={18} aria-hidden="true" /> Each class’s papers spread apart where possible</li>
              </ul>
            </Reveal>
            <Reveal className="lp-exam" delay={120} aria-hidden="true">
              <div className="lp-exam-head"><span>Exam timetable</span><em>Sample</em></div>
              <div className="lp-exam-grid">
                <strong /> <strong>Morning</strong> <strong>Afternoon</strong>
                {EXAM_ROWS.map(r => (
                  <div className="lp-exam-row" key={r.date}>
                    <b>{r.date}</b>
                    {[r.am, r.pm].map((x, i) => x ? <div key={i} className="lp-exam-cell"><strong>{x.c}</strong><small>{x.r}</small></div> : <div key={i} className="lp-exam-cell is-empty">·</div>)}
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- Roles ---------- */}
        <section className="lp-section lp-dark" id="roles">
          <div className="lp-wrap">
            <Reveal className="lp-head lp-head-light">
              <span className="lp-kicker">Who it is for</span>
              <h2>The right view for everyone</h2>
            </Reveal>
            <Reveal className="lp-roles">
              <div className="lp-tabs" role="tablist" aria-label="User roles">
                {ROLES.map(r => (
                  <button key={r.key} type="button" role="tab" id={`tab-${r.key}`} aria-selected={role === r.key} aria-controls="role-panel"
                    className={role === r.key ? 'is-on' : ''} onClick={() => setRole(r.key)}>
                    <r.Icon size={18} aria-hidden="true" /> {r.label}
                  </button>
                ))}
              </div>
              <div className="lp-panel" role="tabpanel" id="role-panel" aria-labelledby={`tab-${role}`} key={role}>
                <span className="lp-icon lp-icon-gold"><active.Icon size={24} aria-hidden="true" /></span>
                <h3>{active.title}</h3>
                <ul>{active.points.map(p => <li key={p}><Check size={18} aria-hidden="true" /> {p}</li>)}</ul>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className="lp-section" id="faq">
          <div className="lp-wrap lp-faq-wrap">
            <Reveal className="lp-head">
              <span className="lp-kicker">FAQ</span>
              <h2>Common questions</h2>
            </Reveal>
            <Reveal className="lp-faq">
              {FAQ.map(([q, a]) => (
                <details key={q} name="faq">
                  <summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        {/* ---------- Final CTA ---------- */}
        <section className="lp-wrap lp-final-wrap">
          <Reveal className="lp-final">
            <div className="lp-final-in">
              <DoorOpen size={34} aria-hidden="true" />
              <h2>Ready to open your timetable?</h2>
              <p>Log in with the account your administrator gave you.</p>
              <Link to="/login" className="lp-btn lp-btn-gold lp-btn-lg">Log in <ArrowRight size={18} aria-hidden="true" /></Link>
            </div>
          </Reveal>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-in">
          <div>
            <a href="#top" className="lp-logo"><CalendarCheck size={22} aria-hidden="true" />Timetable<b>HQ</b></a>
            <p>Clash-free lesson and exam timetables for departments.</p>
          </div>
          <nav aria-label="Footer">
            <h4>Explore</h4>
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>
          <nav aria-label="Account">
            <h4>Account</h4>
            <Link to="/login">Log in</Link>
          </nav>
        </div>
        <div className="lp-wrap lp-footer-bottom"><span>© {YEAR} Timetable HQ. All rights reserved.</span><a href="#top">Back to top</a></div>
      </footer>
    </div>
  );
}
