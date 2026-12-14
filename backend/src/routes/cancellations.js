const router = require('express').Router();
const pool = require('../db/pool');
router.get('/', async (req,res)=>{
 try {
  const [jobs,payments] = await Promise.all([
   pool.query(`SELECT repair_id,customer_name,customer_phone,brand,model,repair_cost,status,cancellation_reason,cancelled_at,cancelled_by FROM repairs WHERE status='Cancelled' ORDER BY cancelled_at DESC NULLS LAST`),
   pool.query(`SELECT p.payment_id,p.repair_id,r.customer_name,p.amount_paid,p.payment_method,p.payment_date,p.cancellation_reason,p.cancelled_at,p.cancelled_by,p.refund_status FROM repair_payments p JOIN repairs r ON r.repair_id=p.repair_id WHERE p.status='Cancelled' ORDER BY p.cancelled_at DESC NULLS LAST`)
  ]);
  res.json({jobs:jobs.rows,payments:payments.rows});
 } catch(e){res.status(500).json({error:e.message});}
});
module.exports=router;
