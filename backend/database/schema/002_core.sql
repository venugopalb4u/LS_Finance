-- Users, permissions, sharing, invoice numbering, audit
CREATE TABLE core.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username VARCHAR(60) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20),
  email VARCHAR(120),
  password_hash VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  language VARCHAR(2) NOT NULL DEFAULT 'en',
  upi_id VARCHAR(80),
  failed_attempts SMALLINT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_username ON core.users (lower(username));

CREATE TABLE core.roles (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role_key VARCHAR(40) NOT NULL UNIQUE,   -- code checks the key, the name can change
  name VARCHAR(60) NOT NULL UNIQUE
);
CREATE TABLE core.user_roles (
  user_id BIGINT NOT NULL REFERENCES core.users ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES core.roles ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
CREATE TABLE core.pages (
  key VARCHAR(40) PRIMARY KEY,
  module VARCHAR(20) NOT NULL,
  label VARCHAR(60) NOT NULL,
  sort_order INTEGER NOT NULL,
  admin_only BOOLEAN NOT NULL DEFAULT false
);
-- level: 0 = none, 1 = view, 2 = edit
CREATE TABLE core.role_pages (
  role_id INTEGER NOT NULL REFERENCES core.roles ON DELETE CASCADE,
  page_key VARCHAR(40) NOT NULL REFERENCES core.pages ON DELETE CASCADE,
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 2),
  PRIMARY KEY (role_id, page_key)
);
CREATE TABLE core.user_pages (
  user_id BIGINT NOT NULL REFERENCES core.users ON DELETE CASCADE,
  page_key VARCHAR(40) NOT NULL REFERENCES core.pages ON DELETE CASCADE,
  level SMALLINT NOT NULL CHECK (level BETWEEN 0 AND 2),
  PRIMARY KEY (user_id, page_key)
);
CREATE TABLE core.data_shares (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES core.users ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES core.users ON DELETE CASCADE,
  module VARCHAR(20) NOT NULL CHECK (module IN ('personal','farm','rent')),
  can_edit BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (owner_id, user_id, module),
  CHECK (owner_id <> user_id)
);
CREATE TABLE core.number_series (
  owner_id BIGINT NOT NULL REFERENCES core.users,
  kind VARCHAR(10) NOT NULL,
  fy VARCHAR(7) NOT NULL,
  last_no INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_id, kind, fy)
);
CREATE TABLE core.audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id BIGINT REFERENCES core.users ON DELETE SET NULL,
  action VARCHAR(20) NOT NULL,
  table_name VARCHAR(60) NOT NULL,
  record_id VARCHAR(60),
  old_data JSONB,
  new_data JSONB
);
CREATE INDEX idx_audit_at ON core.audit_log (at DESC);
CREATE TABLE core.backup_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind VARCHAR(10) NOT NULL,
  file_name VARCHAR(300),
  ok BOOLEAN NOT NULL,
  message VARCHAR(500)
);
