require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const pool = mysql.createPool({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'timetable_hq', connectionLimit: 10, dateStrings: ['DATE'] });
module.exports = { q: async (sql, p) => (await pool.query(sql, p))[0] };
