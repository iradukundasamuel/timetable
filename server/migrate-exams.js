// Adds the exam-timetable tables to an EXISTING database without touching your data.  Run: npm run migrate
// (npm run setup already includes this for fresh installs.)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise'), fs = require('fs');
async function run(c) {
  await c.query(fs.readFileSync(__dirname + '/schema-exams.sql', 'utf8'));
  const [[n]] = await c.query('SELECT COUNT(*) n FROM exam_slots');
  if (!n.n) await c.query("INSERT INTO exam_slots (label,start_time,end_time) VALUES ('Morning 08:00–11:00','08:00','11:00'),('Afternoon 13:00–16:00','13:00','16:00')");
}
module.exports = { run };
if (require.main === module) (async () => {
  const c = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'timetable_hq', multipleStatements: true });
  await run(c); console.log('Exam tables ready.'); await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
