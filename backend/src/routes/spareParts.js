const router = require('express').Router();
const pool = require('../db/pool');
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT sp.*, COALESCE((SELECT SUM(quantity) FROM spare_parts_stock_out so WHERE so.part_id = sp.part_id AND NOT EXISTS (SELECT 1 FROM repairs r WHERE r.repair_id = so.repair_id AND r.cancelled_at IS NOT NULL)), 0)::int AS used_qty
      FROM spare_parts sp ORDER BY sp.part_name
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/history', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT so.stock_out_id, so.quantity, so.sell_price, so.date, so.note, sp.part_name, sp.brand
      FROM spare_parts_stock_out so JOIN spare_parts sp ON sp.part_id = so.part_id ORDER BY so.stock_out_id DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/', async (req, res) => {
  try {
    const { part_name, brand, buy_price, sell_price, current_stock, minimum_stock } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO spare_parts (part_name, brand, buy_price, sell_price, current_stock, minimum_stock) VALUES ($1,$2,$3,$4, COALESCE($5,0), COALESCE($6,5)) RETURNING *`,
      [part_name, brand || null, buy_price || 0, sell_price || 0, current_stock || 0, minimum_stock || 5]
    );
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// EDIT PART (CUSUB)
router.put('/:id', async (req, res) => {
  try {
    const { part_name, brand, buy_price, sell_price, current_stock, minimum_stock } = req.body;
    const { rows } = await pool.query(
      `UPDATE spare_parts SET part_name=$1, brand=$2, buy_price=$3, sell_price=$4, current_stock=$5, minimum_stock=$6 WHERE part_id=$7 RETURNING *`,
      [part_name, brand || null, buy_price || 0, sell_price || 0, current_stock || 0, minimum_stock || 5, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Part not found' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/:id/stock-in', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { quantity, buy_price, note } = req.body;
    await client.query(`INSERT INTO spare_parts_stock_in (part_id, quantity, buy_price, date, note) VALUES ($1,$2,$3,CURRENT_DATE,$4)`, [req.params.id, quantity, buy_price || 0, note || '']);
    await client.query('UPDATE spare_parts SET current_stock = current_stock + $1 WHERE part_id = $2', [quantity, req.params.id]);
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) { await client.query('ROLLBACK'); res.status(500).json({ error: e.message }); } finally { client.release(); }
});
module.exports = router;
