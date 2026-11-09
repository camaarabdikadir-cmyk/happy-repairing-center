const router = require('express').Router();
const pool = require('../db/pool');
// Soo qaado Settings-ka
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM settings LIMIT 1');
    if (rows.length === 0) {
      return res.json({ store_name: "happy.repairing", subtitle: "Berbera, Somaliland", phone: "", email: "" });
    }
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// Cusboonaysii Settings-ka
router.put('/', async (req, res) => {
  try {
    const { store_name, subtitle, phone, email } = req.body;
    const { rows } = await pool.query('SELECT * FROM settings LIMIT 1');
    if (rows.length === 0) {
      const result = await pool.query(
        `INSERT INTO settings (store_name, subtitle, phone, email) VALUES ($1,$2,$3,$4) RETURNING *`,
        [store_name, subtitle, phone, email]
      );
      return res.json(result.rows[0]);
    } else {
      const result = await pool.query(
        `UPDATE settings SET store_name=$1, subtitle=$2, phone=$3, email=$4 WHERE id=$5 RETURNING *`,
        [store_name, subtitle, phone, email, rows[0].id]
      );
      return res.json(result.rows[0]);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
