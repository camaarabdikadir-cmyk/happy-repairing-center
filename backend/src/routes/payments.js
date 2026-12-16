const router = require('express').Router();
const pool = require('../db/pool');
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT p.*, r.customer_name, r.status AS repair_status FROM repair_payments p JOIN repairs r ON r.repair_id = p.repair_id ORDER BY p.payment_id DESC`);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/:id/cancel', async (req, res) => {
  const reason = String(req.body.reason || '').trim();
  if (!reason) return res.status(400).json({ error: 'Fadlan qor sababta (reason is required).' });
  if (typeof req.body.refund !== 'boolean') return res.status(400).json({ error: 'Choose Refund or No Refund.' });
  const refund = req.body.refund;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM repair_payments WHERE payment_id=$1 FOR UPDATE', [req.params.id]);
    const payment = rows[0];
    if (!payment) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Payment not found' }); }
    if (payment.status === 'Cancelled') { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Payment already cancelled' }); }
    if (refund && !(Number(payment.amount_paid) > 0)) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Only a positive payment can be refunded.' }); }
    const actor = req.user?.username || req.user?.email || 'Staff';
    await client.query(`UPDATE repair_payments SET status='Cancelled', cancellation_reason=$1, cancelled_at=NOW(), cancelled_by=$2, refund_status=$3 WHERE payment_id=$4`, [reason, actor, refund ? 'Refunded' : 'No Refund', payment.payment_id]);
    if (refund) await client.query(`INSERT INTO payment_refunds (payment_id, repair_id, amount, reason, refunded_at, refunded_by) VALUES ($1,$2,$3,$4,NOW(),$5)`, [payment.payment_id, payment.repair_id, payment.amount_paid, reason, actor]);
    await client.query('COMMIT');
    res.json({ ok: true, refund_status: refund ? 'Refunded' : 'No Refund' });
  } catch (e) { await client.query('ROLLBACK'); res.status(500).json({ error: e.message }); }
  finally { client.release(); }
});
router.post('/', async (req, res) => {
  try {
    const { repair_id, amount_paid, payment_method, note } = req.body;
    if (!repair_id || !(Number(amount_paid) > 0)) return res.status(400).json({ error: 'Repair and a positive amount are required.' });
    // Inserts nothing when the repair is missing or cancelled
    const { rows } = await pool.query(
      `INSERT INTO repair_payments (repair_id, amount_paid, payment_method, payment_date, note, created_by)
       SELECT repair_id, $2, $3, CURRENT_DATE, $4, $5 FROM repairs WHERE repair_id=$1 AND status IS DISTINCT FROM 'Cancelled' RETURNING *`,
      [repair_id, amount_paid, payment_method || 'Cash', note || '', req.user?.username || req.user?.email || 'Staff']
    );
    if (!rows[0]) return res.status(400).json({ error: 'Cannot take a payment for a cancelled or missing job.' });
    res.status(201).json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
