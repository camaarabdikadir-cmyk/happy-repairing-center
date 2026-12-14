-- Run once against the existing Happy Repairing PostgreSQL database.
CREATE TABLE IF NOT EXISTS expenses (
  expense_id BIGSERIAL PRIMARY KEY,
  category VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method VARCHAR(80) NOT NULL DEFAULT 'Cash',
  note TEXT,
  created_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE repairs ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE repairs ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE repairs ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(120);

ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'Active';
ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(120);
ALTER TABLE repair_payments ADD COLUMN IF NOT EXISTS refund_status VARCHAR(30) NOT NULL DEFAULT 'Not Applicable';

CREATE TABLE IF NOT EXISTS payment_refunds (
  refund_id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL REFERENCES repair_payments(payment_id),
  repair_id BIGINT NOT NULL REFERENCES repairs(repair_id),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  reason TEXT,
  refunded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  refunded_by VARCHAR(120)
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_repairs_status_cancelled ON repairs(status, cancelled_at);
CREATE INDEX IF NOT EXISTS idx_repair_payments_status ON repair_payments(status);
