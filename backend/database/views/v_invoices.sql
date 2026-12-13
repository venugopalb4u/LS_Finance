CREATE OR REPLACE VIEW core.v_invoices AS
SELECT 'farm' AS module, id, owner_id, invoice_no, invoice_date, due_date, party_name, party_mobile, status, total, paid, total - paid AS balance FROM farm.invoices
UNION ALL
SELECT 'rent', id, owner_id, invoice_no, invoice_date, due_date, party_name, party_mobile, status, total, paid, total - paid FROM rent.invoices;
