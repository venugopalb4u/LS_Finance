-- Flat owner: buildings, flats, tenants, leases, dues, deposits, advances, invoices
CREATE TABLE rent.buildings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(100) NOT NULL,
  address VARCHAR(250)
);
CREATE TABLE rent.units (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  building_id BIGINT NOT NULL REFERENCES rent.buildings,
  unit_no VARCHAR(30) NOT NULL,
  unit_type VARCHAR(20) NOT NULL DEFAULT '2BHK',
  status VARCHAR(10) NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant','occupied')),
  UNIQUE (building_id, unit_no)
);
CREATE TABLE rent.tenants (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20),
  email VARCHAR(120),
  id_reference VARCHAR(60)
);
CREATE TABLE rent.leases (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  unit_id BIGINT NOT NULL REFERENCES rent.units,
  tenant_id BIGINT NOT NULL REFERENCES rent.tenants,
  start_date DATE NOT NULL,
  end_date DATE,
  rent NUMERIC(14,2) NOT NULL CHECK (rent > 0),
  maintenance NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_day SMALLINT NOT NULL DEFAULT 5 CHECK (due_day BETWEEN 1 AND 28),
  increase_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended'))
);
CREATE UNIQUE INDEX uq_one_active_lease ON rent.leases (unit_id) WHERE status = 'active';
CREATE TABLE rent.invoices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  lease_id BIGINT NOT NULL REFERENCES rent.leases,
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
CREATE INDEX idx_rinv_owner_date ON rent.invoices (owner_id, invoice_date);
CREATE TABLE rent.invoice_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  invoice_id BIGINT NOT NULL REFERENCES rent.invoices ON DELETE CASCADE,
  description VARCHAR(200) NOT NULL,
  quantity NUMERIC(14,2) NOT NULL DEFAULT 1,
  rate NUMERIC(14,2) NOT NULL,
  tax_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  amount NUMERIC(14,2) NOT NULL
);
CREATE TABLE rent.rent_charges (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  lease_id BIGINT NOT NULL REFERENCES rent.leases,
  period VARCHAR(7) NOT NULL,                       -- YYYY-MM
  rent NUMERIC(14,2) NOT NULL,
  maintenance NUMERIC(14,2) NOT NULL DEFAULT 0,
  electricity NUMERIC(14,2) NOT NULL DEFAULT 0,
  water NUMERIC(14,2) NOT NULL DEFAULT 0,
  other NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  invoice_id BIGINT REFERENCES rent.invoices,
  UNIQUE (lease_id, period)                         -- a lease is billed once a month
);
CREATE TABLE rent.payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  lease_id BIGINT NOT NULL REFERENCES rent.leases,
  invoice_id BIGINT REFERENCES rent.invoices,       -- empty for a pure advance
  pay_date DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  mode VARCHAR(10) NOT NULL DEFAULT 'cash',         -- 'advance' = adjusted from advance, no cash
  reference VARCHAR(80),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE rent.advances (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  lease_id BIGINT NOT NULL REFERENCES rent.leases,
  entry_date DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL,                    -- + received, - adjusted
  payment_id BIGINT NOT NULL REFERENCES rent.payments,
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE rent.deposit_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  lease_id BIGINT NOT NULL REFERENCES rent.leases,
  entry_date DATE NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('received','deducted','refunded')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE rent.categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT REFERENCES core.users,
  name VARCHAR(60) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense'))
);
CREATE TABLE rent.transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  txn_date DATE NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  building_id BIGINT REFERENCES rent.buildings,
  unit_id BIGINT REFERENCES rent.units,
  category_id BIGINT REFERENCES rent.categories,
  party VARCHAR(120),
  note VARCHAR(300),
  payment_id BIGINT REFERENCES rent.payments,
  deposit_entry_id BIGINT REFERENCES rent.deposit_entries,
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX idx_rtxn_owner_date ON rent.transactions (owner_id, txn_date);
CREATE TABLE rent.recurring_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(100) NOT NULL,
  kind VARCHAR(10) NOT NULL DEFAULT 'expense' CHECK (kind IN ('income','expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  building_id BIGINT REFERENCES rent.buildings,
  category_id BIGINT REFERENCES rent.categories,
  day_of_month SMALLINT NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 28),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_confirmed VARCHAR(7)
);
CREATE TABLE rent.attachments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  record_id BIGINT NOT NULL REFERENCES rent.transactions ON DELETE CASCADE,
  file_name VARCHAR(200) NOT NULL,
  content_type VARCHAR(80) NOT NULL,
  data BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
