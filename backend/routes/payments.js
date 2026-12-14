const express = require("express");
const router = express.Router();
const pool = require("../db"); // Hubi in path-kani sax yahay

// ==========================================
// 1. GET /payments  (Liiska oo dhan)
// ==========================================
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, r.customer_name 
      FROM payments p
      JOIN repairs r ON p.repair_id = r.repair_id
      ORDER BY p.payment_date DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Khalad server-ka ah." });
  }
});

// ==========================================
// 2. POST /payments  (Abuur lacag cusub)
// ==========================================
router.post("/", async (req, res) => {
  const { repair_id, amount_paid, payment_method, note } = req.body;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Hubi repair-ka
    const repairRes = await client.query(
      "SELECT repair_cost, paid FROM repairs WHERE repair_id = $1",
      [repair_id]
    );
    if (repairRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Repair-ka lama helin." });
    }

    const repair = repairRes.rows[0];
    const totalCost = Number(repair.repair_cost || 0);
    const alreadyPaid = Number(repair.paid || 0);
    const balance = totalCost - alreadyPaid;
    const amount = Number(amount_paid);

    if (!amount || amount <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Lacagta waa in ay ka weynaataa 0." });
    }
    if (amount > balance) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Lacagta ($${amount.toFixed(2)}) ka badan tahay hadhaaga ($${balance.toFixed(2)}).` 
      });
    }

    // Geli payment-ka
    await client.query(
      "INSERT INTO payments (repair_id, amount_paid, payment_method, note) VALUES ($1, $2, $3, $4)",
      [repair_id, amount, payment_method, note]
    );

    // Cusboonaysii paid-ka
    await client.query(
      "UPDATE repairs SET paid = COALESCE(paid, 0) + $1 WHERE repair_id = $2",
      [amount, repair_id]
    );

    await client.query("COMMIT");
    res.status(201).json({ success: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Khalad server-ka ah." });
  } finally {
    client.release();
  }
});

// ==========================================
// 3. POST /payments/correction  (Abuur correction entry)
// ⚠️ MUHIIM: KAN WAA IN UU KA HOREEYAA /:id
// ==========================================
router.post("/correction", async (req, res) => {
  const { payment_id, difference, note } = req.body;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Soo qaado payment-kii la saxayo
    const oldRes = await client.query(
      "SELECT repair_id, amount_paid FROM payments WHERE payment_id = $1",
      [payment_id]
    );
    if (oldRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Payment-ka lama helin." });
    }
    const oldPayment = oldRes.rows[0];

    const diff = Number(difference);
    if (!diff || diff === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Farqiqa waa in uu ka duwan yahay 0." });
    }
    if (!note || !note.trim()) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Sababta correction-ka waa loo baahan yahay." });
    }

    // 2. Soo qaado repair-ka
    const rRes = await client.query(
      "SELECT repair_cost, paid FROM repairs WHERE repair_id = $1",
      [oldPayment.repair_id]
    );
    const repair = rRes.rows[0];
    const totalCost = Number(repair.repair_cost || 0);
    const alreadyPaid = Number(repair.paid || 0);
    const newPaid = alreadyPaid + diff;

    // 3. Hubi in paid uusan ka baxin xadka
    if (newPaid < 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Correction-ku wuxuu ka dhigayaa paid mid taban." });
    }
    if (newPaid > totalCost) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Correction-ku wuxuu ka badan yahay lacagta repair-ka." });
    }

    // 4. Geli correction entry cusub
    await client.query(
      "INSERT INTO payments (repair_id, amount_paid, payment_method, note) VALUES ($1, $2, $3, $4)",
      [oldPayment.repair_id, diff, "Correction", note]
    );

    // 5. Cusboonaysii paid-ka repairs-ka
    await client.query(
      "UPDATE repairs SET paid = $1 WHERE repair_id = $2",
      [newPaid, oldPayment.repair_id]
    );

    await client.query("COMMIT");
    res.json({ success: true, new_paid: newPaid });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Khalad server-ka ah." });
  } finally {
    client.release();
  }
});

// ==========================================
// 4. PUT /payments/:id  (Edit payment - haddii loo baahdo)
// ==========================================
router.put("/:id", async (req, res) => {
  const paymentId = req.params.id;
  const { amount_paid, payment_method, note } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const oldRes = await client.query(
      "SELECT repair_id, amount_paid FROM payments WHERE payment_id = $1",
      [paymentId]
    );
    if (oldRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Payment-ka lama helin." });
    }
    const oldPayment = oldRes.rows[0];

    const rRes = await client.query(
      "SELECT repair_cost, paid FROM repairs WHERE repair_id = $1",
      [oldPayment.repair_id]
    );
    const repair = rRes.rows[0];
    const totalCost = Number(repair.repair_cost || 0);
    const alreadyPaid = Number(repair.paid || 0);
    const oldAmount = Number(oldPayment.amount_paid || 0);

    const balanceWithoutOld = totalCost - (alreadyPaid - oldAmount);

    const newAmount = Number(amount_paid);
    if (!newAmount || newAmount <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Lacagta waa in ay ka weynaataa 0." });
    }
    if (newAmount > balanceWithoutOld) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: `Lacagta ($${newAmount.toFixed(2)}) ka badan tahay hadhaaga ($${balanceWithoutOld.toFixed(2)}).`,
      });
    }

    await client.query(
      "UPDATE payments SET amount_paid = $1, payment_method = $2, note = $3 WHERE payment_id = $4",
      [newAmount, payment_method, note, paymentId]
    );

    const newPaid = alreadyPaid - oldAmount + newAmount;
    await client.query(
      "UPDATE repairs SET paid = $1 WHERE repair_id = $2",
      [newPaid, oldPayment.repair_id]
    );

    await client.query("COMMIT");
    res.json({ success: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Khalad server-ka ah." });
  } finally {
    client.release();
  }
});

// ==========================================
// 5. DELETE /payments/:id  (Tirtir payment - haddii loo baahdo)
// ==========================================
router.delete("/:id", async (req, res) => {
  const paymentId = req.params.id;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const oldRes = await client.query(
      "SELECT repair_id, amount_paid FROM payments WHERE payment_id = $1",
      [paymentId]
    );
    if (oldRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Payment-ka lama helin." });
    }
    const oldPayment = oldRes.rows[0];

    await client.query("DELETE FROM payments WHERE payment_id = $1", [paymentId]);

    await client.query(
      "UPDATE repairs SET paid = GREATEST(COALESCE(paid, 0) - $1, 0) WHERE repair_id = $2",
      [Number(oldPayment.amount_paid || 0), oldPayment.repair_id]
    );

    await client.query("COMMIT");
    res.json({ success: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Khalad server-ka ah." });
  } finally {
    client.release();
  }
});

module.exports = router;