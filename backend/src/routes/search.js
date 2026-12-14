const router = require('express').Router();
const pool = require('../db/pool');
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  // "#12" searches by record number; % and _ are treated as normal characters
  const byId = /^#\d+$/.test(q);
  const text = byId ? q.slice(1) : q;
  const params = [byId ? text : `%${text.replace(/[\\%_]/g, '\\$&')}%`];
  const match = (id, columns) => byId ? `CAST(${id} AS TEXT) = $1`
    : [`CAST(${id} AS TEXT)`, ...columns].map((c) => `${c} ILIKE $1`).join(' OR ');
  const queries = [
    `SELECT repair_id AS id, customer_name AS title, COALESCE(brand,'') || ' ' || COALESCE(model,'') AS detail, status,
       CASE WHEN status='Cancelled' THEN '/dashboard/cancellations' ELSE '/dashboard/repairs' END AS page,
       CASE WHEN status='Cancelled' THEN 'Cancelled Job' ELSE 'Repair' END AS type, '#' || repair_id AS find
     FROM repairs WHERE ${match('repair_id', ['customer_name', 'customer_phone', 'customer_address', 'brand', 'model', 'imei_serial', 'problem'])} ORDER BY repair_id DESC LIMIT 8`,
    `SELECT p.payment_id AS id, r.customer_name AS title, 'Payment $' || p.amount_paid::text AS detail, COALESCE(p.status,'Active') AS status,
       '/dashboard/payments' AS page, 'Payment' AS type, '#' || p.payment_id AS find
     FROM repair_payments p JOIN repairs r ON r.repair_id=p.repair_id WHERE ${match('p.payment_id', ['r.customer_name', 'r.customer_phone', 'p.payment_method', 'p.note'])} ORDER BY p.payment_id DESC LIMIT 6`,
    `SELECT part_id AS id, part_name AS title, COALESCE(brand,'') AS detail, 'Stock: ' || current_stock::text AS status,
       '/dashboard/spare-parts' AS page, 'Spare Part' AS type, part_name AS find FROM spare_parts WHERE ${match('part_id', ['part_name', 'brand'])} LIMIT 6`,
    `SELECT product_id AS id, product_name AS title, COALESCE(category,'') AS detail, 'Stock: ' || current_stock::text AS status,
       '/dashboard/sales' AS page, 'Product' AS type, product_name AS find FROM products WHERE ${match('product_id', ['product_name', 'category'])} LIMIT 6`,
    `SELECT expense_id AS id, description AS title, category AS detail, '$' || amount::text AS status,
       '/dashboard/expenses' AS page, 'Expense' AS type, '#' || expense_id AS find FROM expenses WHERE ${match('expense_id', ['description', 'category', 'note', 'payment_method'])} ORDER BY expense_id DESC LIMIT 6`,
  ];
  if (req.user?.role === 'admin') queries.push(
    `SELECT user_id AS id, username AS title, role AS detail, 'User' AS status, '/dashboard/users' AS page, 'User' AS type, username AS find
     FROM users WHERE ${match('user_id', ['username', 'role'])} LIMIT 5`);
  try {
    const results = await Promise.all(queries.map((sql) => pool.query(sql, params)));
    res.json(results.flatMap((r) => r.rows).map(({ page, find, ...row }) => ({ ...row, href: `${page}?q=${encodeURIComponent(find)}` })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
module.exports = router;
