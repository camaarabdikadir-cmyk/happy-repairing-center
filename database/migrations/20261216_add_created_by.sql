-- Safe to run more than once. Records which user registered a job, took a payment or made a sale.
ALTER TABLE repairs ADD COLUMN IF NOT EXISTS created_by VARCHAR(120);
ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS created_by VARCHAR(120);
ALTER TABLE stock_out ADD COLUMN IF NOT EXISTS sold_by VARCHAR(120);
