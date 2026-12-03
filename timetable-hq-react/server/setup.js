// Creates the database, tables, default accounts and sample data.  Run: npm run setup
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise'), bcrypt = require('bcryptjs'), fs = require('fs');
(async () => {
  const name = process.env.DB_NAME || 'timetable_hq';
  const c = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '', multipleStatements: true });
  await c.query(`DROP DATABASE IF EXISTS \`${name}\`; CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4; USE \`${name}\``);
  await c.query(fs.readFileSync(__dirname + '/schema.sql', 'utf8'));
  await require('./migrate-exams').run(c);
  await c.query(`INSERT INTO teachers (name,staff_id,email,max_hours) VALUES
    ('Mr. Eric','T001','eric@school.rw',20),('Ms. Alice','T002','alice@school.rw',20),
    ('Mr. David','T003','david@school.rw',20),('Ms. Grace','T004','grace@school.rw',20)`);
  await c.query(`INSERT INTO classes (name,program,year,students) VALUES ('SWE Year 3','Software Engineering',3,35)`);
  await c.query(`INSERT INTO rooms (name,capacity,type) VALUES ('Room A1',40,'classroom'),('Room A2',40,'classroom'),('Lab 1',40,'laboratory')`);
  await c.query(`INSERT INTO modules (code,name,class_id,teacher_id,semester,weekly_hours,room_type) VALUES
    ('SWE301','Web Development',1,1,1,4,'laboratory'),('DB302','Database Systems',1,2,1,2,'classroom'),
    ('NET303','Computer Networks',1,3,1,2,'classroom'),('PY304','Python Programming',1,4,1,4,'laboratory')`);
  const mk = async (u, n, r, p) => c.query('INSERT INTO users (username,full_name,password_hash,role) VALUES (?,?,?,?)', [u, n, await bcrypt.hash(p, 10), r]);
  await mk('admin', 'Administrator', 'admin', 'admin123');
  await mk('hod', 'Head of Department', 'hod', 'hod123');
  console.log('Database ready. Logins: hod / hod123  and  admin / admin123');
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
