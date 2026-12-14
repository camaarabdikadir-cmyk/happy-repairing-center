const router = require('express').Router();
const pool = require('../db/pool');
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
// Money received: active payments, refunded payments (the refund is subtracted separately),
// and payments kept when a whole job was cancelled with "No Refund".
// A single payment cancelled with "No Refund" is treated as a wrong entry and not counted.
router.get('/', async (req, res) => {
  try {
    const from = req.query.from || '1900-01-01';
    const to = req.query.to || '2999-12-31';
    if (!isDate(from) || !isDate(to) || from > to) return res.status(400).json({ error: 'Choose a valid From and To date (From must not be after To).' });
    const range = [from, to];
    const [repairs, payments, sales, expenses, refunds] = await Promise.all([
      pool.query(`SELECT r.repair_id, r.customer_name, r.customer_phone, r.device_type, r.brand, r.model, r.status, r.repair_cost, r.received_date,
          COALESCE(SUM(p.amount_paid) FILTER (WHERE COALESCE(p.status,'Active') <> 'Cancelled'),0) AS paid
        FROM repairs r LEFT JOIN repair_payments p ON p.repair_id=r.repair_id
        WHERE r.received_date::date BETWEEN $1::date AND $2::date GROUP BY r.repair_id ORDER BY r.repair_id DESC`, range),
      pool.query(`SELECT p.payment_id, p.repair_id, r.customer_name, p.amount_paid, p.payment_method, p.payment_date, COALESCE(p.status,'Active') AS status, p.refund_status,
          (COALESCE(p.status,'Active') <> 'Cancelled' OR p.refund_status = 'Refunded' OR COALESCE(p.refund_status = 'No Refund' AND p.cancelled_at = r.cancelled_at, false)) AS counted
        FROM repair_payments p JOIN repairs r ON r.repair_id=p.repair_id
        WHERE p.payment_date::date BETWEEN $1::date AND $2::date ORDER BY p.payment_id DESC`, range),
      pool.query(`SELECT so.stock_out_id, so.quantity, so.sell_price, so.date, p.product_name FROM stock_out so JOIN products p ON p.product_id=so.product_id WHERE so.date::date BETWEEN $1::date AND $2::date ORDER BY so.stock_out_id DESC`, range),
      pool.query(`SELECT * FROM expenses WHERE expense_date BETWEEN $1::date AND $2::date ORDER BY expense_date DESC, expense_id DESC`, range),
      pool.query(`SELECT f.refund_id, f.payment_id, f.repair_id, r.customer_name, f.amount, f.reason, f.refunded_at::date AS refund_date FROM payment_refunds f JOIN repairs r ON r.repair_id=f.repair_id WHERE f.refunded_at::date BETWEEN $1::date AND $2::date ORDER BY f.refund_id DESC`, range)
    ]);
    const sum = (rows, value) => rows.reduce((total, row) => total + Math.round(Number(value(row) || 0) * 100), 0) / 100;
    const repairRevenue = sum(payments.rows.filter((p) => p.counted), (p) => p.amount_paid);
    const salesRevenue = sum(sales.rows, (s) => Number(s.quantity) * Number(s.sell_price));
    const expenseTotal = sum(expenses.rows, (e) => e.amount);
    const refundTotal = sum(refunds.rows, (f) => f.amount);
    const net = Math.round((repairRevenue + salesRevenue - expenseTotal - refundTotal) * 100) / 100;
    res.json({ from, to, repairs: repairs.rows, payments: payments.rows, sales: sales.rows, expenses: expenses.rows, refunds: refunds.rows,
      summary: { repairRevenue, salesRevenue, expenseTotal, refunds: refundTotal, net } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
