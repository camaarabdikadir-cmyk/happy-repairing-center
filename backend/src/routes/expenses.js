const router = require('express').Router();
const pool = require('../db/pool');
router.get('/', async (req, res) => {
  try { const { rows } = await pool.query('SELECT * FROM expenses ORDER BY expense_date DESC, expense_id DESC'); res.json(rows); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
function read(body, actor) {
  const category = String(body.category || '').trim();
  const description = String(body.description || '').trim();
  const amount = Number(body.amount);
  if (!category || !description || !(amount > 0)) return null;
  return [category, description, amount, body.expense_date || null, body.payment_method || 'Cash', body.note || ''];
}
const INVALID = 'Category, description and a positive amount are required.';
router.post('/', async (req, res) => {
  try {
    const values = read(req.body);
    if (!values) return res.status(400).json({ error: INVALID });
    const { rows } = await pool.query(`INSERT INTO expenses (category, description, amount, expense_date, payment_method, note, created_by) VALUES ($1,$2,$3,COALESCE($4::date,CURRENT_DATE),$5,$6,$7) RETURNING *`, [...values, req.user?.username || req.user?.email || 'Staff']);
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.put('/:id', async (req, res) => {
  try {
    const values = read(req.body);
    if (!values) return res.status(400).json({ error: INVALID });
    const { rows } = await pool.query(`UPDATE expenses SET category=$1, description=$2, amount=$3, expense_date=COALESCE($4::date,expense_date), payment_method=$5, note=$6 WHERE expense_id=$7 RETURNING *`, [...values, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Expense not found' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.delete('/:id', async (req, res) => {
  try { await pool.query('DELETE FROM expenses WHERE expense_id=$1', [req.params.id]); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
