-- Unpaid rent settled from the security deposit: link each such payment to its deposit entry
ALTER TABLE rent.payments ADD COLUMN IF NOT EXISTS deposit_entry_id BIGINT REFERENCES rent.deposit_entries;
