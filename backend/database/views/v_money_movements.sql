-- Combined read-only view of the three separate money tables (stores no data)
CREATE OR REPLACE VIEW core.v_money_movements AS
SELECT 'personal' AS module, t.id, t.owner_id, t.txn_date, t.kind, t.amount, c.name AS category, t.party
  FROM personal.transactions t LEFT JOIN personal.categories c ON c.id = t.category_id WHERE NOT t.is_cancelled
UNION ALL
SELECT 'farm', t.id, t.owner_id, t.txn_date, t.kind, t.amount, c.name, t.party
  FROM farm.transactions t LEFT JOIN farm.categories c ON c.id = t.category_id WHERE NOT t.is_cancelled
UNION ALL
SELECT 'rent', t.id, t.owner_id, t.txn_date, t.kind, t.amount, c.name, t.party
  FROM rent.transactions t LEFT JOIN rent.categories c ON c.id = t.category_id WHERE NOT t.is_cancelled;
