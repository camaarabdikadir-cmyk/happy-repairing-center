const router = require('express').Router();
const pool = require('../db/pool');

const DUPLICATE = 'Barcode-kan hor ayaa loo diiwaangeliyay.';

// Returns the cleaned product values, or an error message
function readProduct(body) {
  const name = String(body.product_name || '').trim();
  if (!name) return { error: 'Magaca alaabta waa qasab (product name is required).' };
  const buy = Number(body.buy_price || 0);
  const sell = Number(body.sell_price || 0);
  const stock = Number(body.current_stock || 0);
  if (!(buy >= 0) || !(sell >= 0) || !Number.isInteger(stock) || stock < 0) {
    return { error: 'Qiimaha iyo stock-gu ma noqon karaan tiro khaldan.' };
  }
  const barcode = String(body.barcode || '').trim() || null;
  return { values: [name, body.category || null, buy, sell, stock, barcode] };
}

function fail(res, e) {
  if (e.code === '23505') return res.status(409).json({ error: DUPLICATE });
  res.status(e.status || 500).json({ error: e.message });
}
const bad = (message) => Object.assign(new Error(message), { status: 400 });

// Run several queries that must all succeed or all be undone
async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await work(client);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// ALL PRODUCTS
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY product_name');
    res.json(rows);
  } catch (e) { fail(res, e); }
});

// SALES HISTORY
router.get('/history', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT so.stock_out_id, so.quantity, so.sell_price, so.date, so.note, so.sold_by, p.product_name, p.category
      FROM stock_out so JOIN products p ON p.product_id = so.product_id
      ORDER BY so.stock_out_id DESC`);
    res.json(rows);
  } catch (e) { fail(res, e); }
});

// ONE PRODUCT BY BARCODE
router.get('/barcode/:code', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE barcode = $1', [String(req.params.code).trim()]);
    if (!rows[0]) return res.status(404).json({ error: 'Alaabta lama helin' });
    res.json(rows[0]);
  } catch (e) { fail(res, e); }
});

// ADD PRODUCT
router.post('/', async (req, res) => {
  const { values, error } = readProduct(req.body);
  if (error) return res.status(400).json({ error });
  try {
    const { rows } = await pool.query(
      `INSERT INTO products (product_name, category, buy_price, sell_price, current_stock, barcode)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, values);
    res.status(201).json(rows[0]);
  } catch (e) { fail(res, e); }
});

// UPDATE PRODUCT
router.put('/:id', async (req, res) => {
  const { values, error } = readProduct(req.body);
  if (error) return res.status(400).json({ error });
  try {
    const { rows } = await pool.query(
      `UPDATE products SET product_name=$1, category=$2, buy_price=$3, sell_price=$4, current_stock=$5, barcode=$6
       WHERE product_id=$7 RETURNING *`, [...values, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Alaabta lama helin' });
    res.json(rows[0]);
  } catch (e) { fail(res, e); }
});

// DELETE PRODUCT
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM products WHERE product_id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === '23503') return res.status(400).json({ error: 'Alaabtan taariikh iib ama stock ayay leedahay, lama tirtiri karo.' });
    fail(res, e);
  }
});

// SELL
router.post('/:id/sell', async (req, res) => {
  const { quantity, sell_price, note } = req.body;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) return res.status(400).json({ error: 'Tirada waa khalad (invalid quantity).' });
  try {
    await transaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM products WHERE product_id = $1 FOR UPDATE', [req.params.id]);
      const product = rows[0];
      if (!product) throw bad('Alaabta lama helin');
      if (Number(product.current_stock) < qty) throw bad('Stock kuma filna');
      await client.query(
        'INSERT INTO stock_out (product_id, quantity, sell_price, date, note, sold_by) VALUES ($1,$2,$3,CURRENT_DATE,$4,$5)',
        [req.params.id, qty, Number(sell_price) || Number(product.sell_price), note || 'Sale', req.user?.username || req.user?.email || 'Staff']);
      await client.query('UPDATE products SET current_stock = current_stock - $1 WHERE product_id = $2', [qty, req.params.id]);
    });
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

// STOCK IN
router.post('/:id/stock-in', async (req, res) => {
  const { quantity, buy_price, note } = req.body;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) return res.status(400).json({ error: 'Tirada waa khalad (invalid quantity).' });
  try {
    await transaction(async (client) => {
      await client.query(
        'INSERT INTO stock_in (product_id, quantity, buy_price, date, note) VALUES ($1,$2,$3,CURRENT_DATE,$4)',
        [req.params.id, qty, Number(buy_price) || 0, note || 'Stock In']);
      await client.query('UPDATE products SET current_stock = current_stock + $1 WHERE product_id = $2', [qty, req.params.id]);
    });
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

module.exports = router;
