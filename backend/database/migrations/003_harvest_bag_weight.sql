-- Weight of one bag (kg) so a harvest in bags counts towards yield per acre
ALTER TABLE farm.harvests ADD COLUMN IF NOT EXISTS bag_kg NUMERIC(8,2) CHECK (bag_kg IS NULL OR bag_kg > 0);
