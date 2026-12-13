-- Farmer: crops, yields, expenses, sales, credit, loans, invoices
CREATE TABLE farm.farms (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(100) NOT NULL,
  location VARCHAR(160),
  acres NUMERIC(10,2) NOT NULL DEFAULT 0
);
CREATE TABLE farm.fields (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  farm_id BIGINT NOT NULL REFERENCES farm.farms,
  name VARCHAR(100) NOT NULL,
  acres NUMERIC(10,2) NOT NULL CHECK (acres > 0)
);
CREATE TABLE farm.crops (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT REFERENCES core.users,
  name VARCHAR(80) NOT NULL
);
CREATE TABLE farm.crop_seasons (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  field_id BIGINT NOT NULL REFERENCES farm.fields,
  crop_id BIGINT NOT NULL REFERENCES farm.crops,
  season VARCHAR(10) NOT NULL CHECK (season IN ('kharif','rabi','summer','perennial')),
  sow_date DATE NOT NULL,
  harvest_date DATE,
  acres NUMERIC(10,2) NOT NULL CHECK (acres > 0),
  status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed'))
);
CREATE TABLE farm.categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT REFERENCES core.users,
  name VARCHAR(60) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense'))
);
CREATE TABLE farm.loans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  party VARCHAR(120) NOT NULL,
  direction VARCHAR(10) NOT NULL DEFAULT 'borrowed' CHECK (direction IN ('borrowed','lent')),
  principal NUMERIC(14,2) NOT NULL CHECK (principal > 0),
  interest_rate NUMERIC(6,2) NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  due_date DATE,
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE farm.loan_payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  loan_id BIGINT NOT NULL REFERENCES farm.loans,
  pay_date DATE NOT NULL,
  principal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (principal >= 0),
  interest NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (interest >= 0),
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE farm.harvests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  crop_season_id BIGINT NOT NULL REFERENCES farm.crop_seasons,
  harvest_date DATE NOT NULL,
  quantity NUMERIC(14,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(10) NOT NULL DEFAULT 'quintal' CHECK (unit IN ('quintal','kg','tonne','bag')),
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE farm.invoices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  invoice_no VARCHAR(30) NOT NULL,
  invoice_date DATE NOT NULL,
  due_date DATE NOT NULL,
  party_name VARCHAR(120) NOT NULL,
  party_mobile VARCHAR(20),
  status VARCHAR(10) NOT NULL DEFAULT 'issued' CHECK (status IN ('draft','issued','part_paid','paid','cancelled')),
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax NUMERIC(14,2) NOT NULL DEFAULT 0,
  total NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid NUMERIC(14,2) NOT NULL DEFAULT 0,
  note VARCHAR(300),
  UNIQUE (owner_id, invoice_no)
);
CREATE INDEX idx_finv_owner_date ON farm.invoices (owner_id, invoice_date);
CREATE TABLE farm.invoice_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  invoice_id BIGINT NOT NULL REFERENCES farm.invoices ON DELETE CASCADE,
  description VARCHAR(200) NOT NULL,
  quantity NUMERIC(14,2) NOT NULL DEFAULT 1,
  rate NUMERIC(14,2) NOT NULL,
  tax_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  amount NUMERIC(14,2) NOT NULL
);
CREATE TABLE farm.crop_sales (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  crop_season_id BIGINT NOT NULL REFERENCES farm.crop_seasons,
  sale_date DATE NOT NULL,
  buyer VARCHAR(120) NOT NULL,
  buyer_mobile VARCHAR(20),
  quantity NUMERIC(14,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(10) NOT NULL DEFAULT 'quintal' CHECK (unit IN ('quintal','kg','tonne','bag')),
  rate NUMERIC(14,2) NOT NULL CHECK (rate > 0),
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  invoice_id BIGINT REFERENCES farm.invoices,
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE farm.payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  invoice_id BIGINT NOT NULL REFERENCES farm.invoices,
  pay_date DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  mode VARCHAR(10) NOT NULL DEFAULT 'cash',
  reference VARCHAR(80),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE farm.transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  txn_date DATE NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  crop_season_id BIGINT REFERENCES farm.crop_seasons,
  category_id BIGINT REFERENCES farm.categories,
  party VARCHAR(120),
  note VARCHAR(300),
  on_credit BOOLEAN NOT NULL DEFAULT false,
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  payment_id BIGINT REFERENCES farm.payments,
  loan_payment_id BIGINT REFERENCES farm.loan_payments,
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX idx_ftxn_owner_date ON farm.transactions (owner_id, txn_date);
CREATE TABLE farm.attachments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  record_id BIGINT NOT NULL REFERENCES farm.transactions ON DELETE CASCADE,
  file_name VARCHAR(200) NOT NULL,
  content_type VARCHAR(80) NOT NULL,
  data BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
