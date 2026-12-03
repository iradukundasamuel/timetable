
require('dotenv').config({
  path: require('path').join(__dirname, '..', '.env')
});

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'timetable',

  // Required for TiDB Cloud secure connections
  ssl: {
    minVersion: 'TLSv1.2'
  },

  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: ['DATE']
});

module.exports = {
  q: async (sql, p) => (await pool.query(sql, p))[0]
};
