-- Safe to run more than once. Adds a barcode to each product; two products cannot share one.
ALTER TABLE products ADD COLUMN IF NOT EXISTS barcode TEXT;
UPDATE products SET barcode = NULL WHERE TRIM(barcode) = '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode ON products (barcode);
