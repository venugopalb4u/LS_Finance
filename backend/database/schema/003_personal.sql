-- Personal finance
CREATE TABLE personal.accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(80) NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'cash' CHECK (kind IN ('cash','bank','upi','card')),
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  opening_date DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE TABLE personal.categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT REFERENCES core.users,          -- NULL = available to everyone
  name VARCHAR(60) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense'))
);
CREATE TABLE personal.loans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  party VARCHAR(120) NOT NULL,
  direction VARCHAR(10) NOT NULL DEFAULT 'borrowed' CHECK (direction IN ('borrowed','lent')),
  principal NUMERIC(14,2) NOT NULL CHECK (principal > 0),
  interest_rate NUMERIC(6,2) NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  due_date DATE,
  account_id BIGINT REFERENCES personal.accounts,  -- empty for a loan taken before using this app
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE personal.loan_payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  loan_id BIGINT NOT NULL REFERENCES personal.loans,
  pay_date DATE NOT NULL,
  principal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (principal >= 0),
  interest NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (interest >= 0),
  account_id BIGINT REFERENCES personal.accounts,
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE personal.transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  txn_date DATE NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  account_id BIGINT REFERENCES personal.accounts,
  category_id BIGINT REFERENCES personal.categories,
  party VARCHAR(120),
  note VARCHAR(300),
  loan_payment_id BIGINT REFERENCES personal.loan_payments,
  is_cancelled BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX idx_ptxn_owner_date ON personal.transactions (owner_id, txn_date);
CREATE TABLE personal.transfers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  txn_date DATE NOT NULL,
  from_account_id BIGINT NOT NULL REFERENCES personal.accounts,
  to_account_id BIGINT NOT NULL REFERENCES personal.accounts,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note VARCHAR(300),
  is_cancelled BOOLEAN NOT NULL DEFAULT false,
  CHECK (from_account_id <> to_account_id)
);
CREATE TABLE personal.budgets (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  category_id BIGINT NOT NULL REFERENCES personal.categories,
  monthly_limit NUMERIC(14,2) NOT NULL CHECK (monthly_limit > 0),
  UNIQUE (owner_id, category_id)
);
CREATE TABLE personal.recurring_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  name VARCHAR(100) NOT NULL,
  kind VARCHAR(10) NOT NULL DEFAULT 'expense' CHECK (kind IN ('income','expense')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  account_id BIGINT REFERENCES personal.accounts,
  category_id BIGINT REFERENCES personal.categories,
  day_of_month SMALLINT NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 28),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_confirmed VARCHAR(7)                         -- YYYY-MM
);
CREATE TABLE personal.attachments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users,
  record_id BIGINT NOT NULL REFERENCES personal.transactions ON DELETE CASCADE,
  file_name VARCHAR(200) NOT NULL,
  content_type VARCHAR(80) NOT NULL,
  data BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
