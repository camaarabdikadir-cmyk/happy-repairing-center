const { Pool, types } = require('pg');
// DATE columns: keep the plain 'YYYY-MM-DD' text so dates never shift by timezone
types.setTypeParser(1082, (value) => value);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
module.exports = pool;
