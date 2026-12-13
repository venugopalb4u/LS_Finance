-- Each user's chosen colour theme: blue (default), navy or indigo
ALTER TABLE core.users ADD COLUMN IF NOT EXISTS theme VARCHAR(10) NOT NULL DEFAULT 'blue'
  CHECK (theme IN ('blue', 'navy', 'indigo'));
