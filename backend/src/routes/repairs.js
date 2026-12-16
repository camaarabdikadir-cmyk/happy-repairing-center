const router = require('express').Router();
const pool = require('../db/pool');
// Soo qaado dhammaan Repairs-ka
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT r.*, 
             COALESCE((SELECT SUM(amount_paid) FROM repair_payments p WHERE p.repair_id = r.repair_id AND COALESCE(p.status, 'Active') <> 'Cancelled'), 0)::numeric AS paid
      FROM repairs r 
      ORDER BY r.repair_id DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// Soo qaado HAL Repair
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT r.*, 
             COALESCE((SELECT SUM(amount_paid) FROM repair_payments p WHERE p.repair_id = r.repair_id AND COALESCE(p.status, 'Active') <> 'Cancelled'), 0)::numeric AS paid
      FROM repairs r WHERE r.repair_id = $1
    `, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Repair-ka lama helin' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// Ku dar Repair Cusub (Halkan ayaa muhiim ah)
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const b = req.body;
    // 1. Keydi Repair-ka
    const { rows } = await client.query(`
      INSERT INTO repairs 
      (customer_name, customer_phone, customer_address, device_type, brand, model, imei_serial, problem, repair_cost, received_date, status, repair_type, spare_part_id, spare_part_quantity, created_by) 
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_DATE,$10,$11,$12,$13,$14) RETURNING *
    `, [
      b.customer_name, b.customer_phone, b.customer_address, b.device_type, b.brand, b.model, b.imei_serial, b.problem, b.repair_cost || 0, 
      b.status || 'In Progress', b.repair_type || 'No Spare Part', b.spare_part_id || null, b.spare_part_quantity || 1, req.user?.username || req.user?.email || 'Staff'
    ]);
    const repair = rows[0];
    // 2. Haddii Spare Part la isticmaalay, ka jar stock-ga oo keydi taariikhda
    if (b.repair_type === 'Spare Part' && b.spare_part_id) {
      const qty = Number(b.spare_part_quantity) || 1;
      // Ka jar stock-ga
      await client.query('UPDATE spare_parts SET current_stock = current_stock - $1 WHERE part_id = $2', [qty, b.spare_part_id]);
      // Keydi taariikhda (Stock Out)
      await client.query(`
        INSERT INTO spare_parts_stock_out (part_id, quantity, sell_price, date, note, repair_id) 
        VALUES ($1, $2, 0, CURRENT_DATE, $3, $4)
      `, [b.spare_part_id, qty, `Used for repair #${repair.repair_id}`, repair.repair_id]);
    }
    await client.query('COMMIT');
    res.status(201).json(repair);
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});
// Cusboonaysii Status-ka
router.post('/:id/cancel', async (req, res) => {
  const reason = String(req.body.reason || '').trim();
  if (!reason) return res.status(400).json({ error: 'Fadlan qor sababta (reason is required).' });
  if (typeof req.body.refund !== 'boolean') return res.status(400).json({ error: 'Choose Refund or No Refund.' });
  const refund = req.body.refund;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM repairs WHERE repair_id=$1 FOR UPDATE', [req.params.id]);
    const repair = rows[0];
    if (!repair) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Repair not found' }); }
    if (repair.status === 'Cancelled') { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Repair already cancelled' }); }
    const actor = req.user?.username || req.user?.email || 'Staff';
    await client.query(`UPDATE repairs SET status='Cancelled', cancellation_reason=$1, cancelled_at=NOW(), cancelled_by=$2 WHERE repair_id=$3`, [reason, actor, repair.repair_id]);
    const active = await client.query(`SELECT * FROM repair_payments WHERE repair_id=$1 AND COALESCE(status,'Active') <> 'Cancelled' ORDER BY payment_id FOR UPDATE`, [repair.repair_id]);
    await client.query(`UPDATE repair_payments SET status='Cancelled', cancellation_reason=$1, cancelled_at=NOW(), cancelled_by=$2, refund_status=$3 WHERE repair_id=$4 AND COALESCE(status,'Active') <> 'Cancelled'`, [reason, actor, refund ? 'Refunded' : 'No Refund', repair.repair_id]);
    let refunded = 0;
    if (refund) {
      // Refund only the net amount received (in cents), even if there are negative correction rows
      let left = active.rows.reduce((sum, p) => sum + Math.round(Number(p.amount_paid) * 100), 0);
      for (const p of active.rows) {
        const cents = Math.min(Math.round(Number(p.amount_paid) * 100), left);
        if (cents <= 0) continue;
        await client.query(`INSERT INTO payment_refunds (payment_id, repair_id, amount, reason, refunded_at, refunded_by) VALUES ($1,$2,$3,$4,NOW(),$5)`, [p.payment_id, repair.repair_id, cents / 100, reason, actor]);
        left -= cents;
        refunded += cents / 100;
      }
    }
    // Return to stock exactly what this job took out
    const used = await client.query('SELECT part_id, SUM(quantity)::int AS quantity FROM spare_parts_stock_out WHERE repair_id=$1 GROUP BY part_id', [repair.repair_id]);
    for (const part of used.rows) {
      await client.query('UPDATE spare_parts SET current_stock=current_stock+$1 WHERE part_id=$2', [part.quantity, part.part_id]);
      await client.query(`INSERT INTO spare_parts_stock_in (part_id, quantity, buy_price, date, note) VALUES ($1,$2,0,CURRENT_DATE,$3)`, [part.part_id, part.quantity, `Returned from cancelled repair #${repair.repair_id}`]);
    }
    await client.query('COMMIT');
    res.json({ ok: true, refunded });
  } catch (e) { await client.query('ROLLBACK'); res.status(500).json({ error: e.message }); }
  finally { client.release(); }
});
router.put('/:id', async (req, res) => {
  try {
    if (req.body.status === 'Cancelled') return res.status(400).json({ error: 'Use "Cancel Job" to cancel a repair.' });
    const result = await pool.query(`UPDATE repairs SET status = $1 WHERE repair_id = $2 AND status IS DISTINCT FROM 'Cancelled'`, [req.body.status, req.params.id]);
    if (!result.rowCount) return res.status(400).json({ error: 'This job is cancelled (or not found) and cannot be changed.' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// Tirtir Repair-ka
router.delete('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT status, EXISTS (SELECT 1 FROM repair_payments p WHERE p.repair_id=r.repair_id AND p.status='Cancelled') AS has_cancelled FROM repairs r WHERE repair_id=$1`, [req.params.id]);
    if (rows[0]?.status === 'Cancelled' || rows[0]?.has_cancelled) return res.status(400).json({ error: 'This job has cancellation records, so it cannot be deleted.' });
    await pool.query('DELETE FROM repairs WHERE repair_id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
