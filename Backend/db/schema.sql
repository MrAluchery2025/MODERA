CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_kes INTEGER NOT NULL CHECK (price_kes >= 0),
  tag TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL,
  description TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (
    status IN ('pending_payment', 'paid', 'failed', 'expired', 'paid_review')
  ),
  payment_provider TEXT NOT NULL CHECK (
    payment_provider IN ('mpesa', 'flutterwave')
  ),
  provider_reference TEXT,
  checkout_url TEXT,
  callback_token_hash TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  subtotal_kes INTEGER NOT NULL CHECK (subtotal_kes >= 0),
  shipping_kes INTEGER NOT NULL CHECK (shipping_kes >= 0),
  total_kes INTEGER NOT NULL CHECK (total_kes >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_kes INTEGER NOT NULL CHECK (unit_price_kes >= 0),
  line_total_kes INTEGER NOT NULL CHECK (line_total_kes >= 0)
);

CREATE INDEX IF NOT EXISTS orders_status_expires_idx
  ON orders (status, expires_at);

CREATE INDEX IF NOT EXISTS order_items_order_id_idx
  ON order_items (order_id);
