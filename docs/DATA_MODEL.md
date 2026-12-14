# Data Model

PostgreSQL database `LS_Finance` with four schemas. The SQL files in `backend/database/` are the source of truth;
this document was generated from a database built with them.

| Schema | Holds |
| --- | --- |
| core | Users, roles, page permissions, sharing, invoice numbers, audit, backups |
| personal | Personal finance |
| farm | Farms, crops, expenses, sales, loans, invoices |
| rent | Buildings, flats, tenants, leases, dues, deposits, invoices |

Links shown as `-> table` are enforced foreign keys. A column marked * is required.

## core

### core.audit_log

`id`*, `at`*, `user_id` -> core.users, `action`*, `table_name`*, `record_id`, `old_data`, `new_data`

### core.backup_log

`id`*, `at`*, `kind`*, `file_name`, `ok`*, `message`

### core.data_shares

`id`*, `owner_id`* -> core.users, `user_id`* -> core.users, `module`*, `can_edit`*

### core.number_series

`owner_id`* -> core.users, `kind`*, `fy`*, `last_no`*

### core.pages

`key`*, `module`*, `label`*, `sort_order`*, `admin_only`*

### core.role_pages

`role_id`* -> core.roles, `page_key`* -> core.pages, `level`*

### core.roles

`id`*, `role_key`*, `name`*

### core.schema_migrations

`name`*, `applied_at`*

### core.user_pages

`user_id`* -> core.users, `page_key`* -> core.pages, `level`*

### core.user_roles

`user_id`* -> core.users, `role_id`* -> core.roles

### core.users

`id`*, `username`*, `full_name`*, `mobile`, `email`, `password_hash`*, `is_active`*, `must_change_password`*, `language`*, `theme`* (blue, navy or indigo), `upi_id`, `failed_attempts`*, `locked_until`, `token_version`*, `created_at`*

## personal

### personal.accounts

`id`*, `owner_id`* -> core.users, `name`*, `kind`*, `opening_balance`*, `opening_date`*

### personal.attachments

`id`*, `owner_id`* -> core.users, `record_id`* -> personal.transactions, `file_name`*, `content_type`*, `data`*, `uploaded_at`*

### personal.budgets

`id`*, `owner_id`* -> core.users, `category_id`* -> personal.categories, `monthly_limit`*

### personal.categories

`id`*, `owner_id` -> core.users, `name`*, `kind`*

### personal.loan_payments

`id`*, `owner_id`* -> core.users, `loan_id`* -> personal.loans, `pay_date`*, `principal`*, `interest`*, `account_id` -> personal.accounts, `note`, `is_cancelled`*

### personal.loans

`id`*, `owner_id`* -> core.users, `party`*, `direction`*, `principal`*, `interest_rate`*, `start_date`*, `due_date`, `account_id` -> personal.accounts, `note`, `is_cancelled`*

### personal.recurring_entries

`id`*, `owner_id`* -> core.users, `name`*, `kind`*, `amount`*, `account_id` -> personal.accounts, `category_id` -> personal.categories, `day_of_month`*, `is_active`*, `last_confirmed`

### personal.transactions

`id`*, `owner_id`* -> core.users, `txn_date`*, `kind`*, `amount`*, `account_id` -> personal.accounts, `category_id` -> personal.categories, `party`, `note`, `loan_payment_id` -> personal.loan_payments, `is_cancelled`*

### personal.transfers

`id`*, `owner_id`* -> core.users, `txn_date`*, `from_account_id`* -> personal.accounts, `to_account_id`* -> personal.accounts, `amount`*, `note`, `is_cancelled`*

## farm

### farm.attachments

`id`*, `owner_id`* -> core.users, `record_id`* -> farm.transactions, `file_name`*, `content_type`*, `data`*, `uploaded_at`*

### farm.categories

`id`*, `owner_id` -> core.users, `name`*, `kind`*

### farm.crop_sales

`id`*, `owner_id`* -> core.users, `crop_season_id`* -> farm.crop_seasons, `sale_date`*, `buyer`*, `buyer_mobile`, `quantity`*, `unit`*, `rate`*, `amount`*, `invoice_id` -> farm.invoices, `is_cancelled`*

### farm.crop_seasons

`id`*, `owner_id`* -> core.users, `field_id`* -> farm.fields, `crop_id`* -> farm.crops, `season`*, `sow_date`*, `harvest_date`, `acres`*, `status`*

### farm.crops

`id`*, `owner_id` -> core.users, `name`*

### farm.farms

`id`*, `owner_id`* -> core.users, `name`*, `location`, `acres`*

### farm.fields

`id`*, `owner_id`* -> core.users, `farm_id`* -> farm.farms, `name`*, `acres`*

### farm.harvests

`id`*, `owner_id`* -> core.users, `crop_season_id`* -> farm.crop_seasons, `harvest_date`*, `quantity`*, `unit`*, `bag_kg` (weight of one bag, when the unit is Bag), `note`, `is_cancelled`*

### farm.invoice_items

`id`*, `owner_id`* -> core.users, `invoice_id`* -> farm.invoices, `description`*, `quantity`*, `rate`*, `tax_pct`*, `amount`*

### farm.invoices

`id`*, `owner_id`* -> core.users, `invoice_no`*, `invoice_date`*, `due_date`*, `party_name`*, `party_mobile`, `status`*, `subtotal`*, `tax`*, `total`*, `paid`*, `note`

### farm.loan_payments

`id`*, `owner_id`* -> core.users, `loan_id`* -> farm.loans, `pay_date`*, `principal`*, `interest`*, `note`, `is_cancelled`*

### farm.loans

`id`*, `owner_id`* -> core.users, `party`*, `direction`*, `principal`*, `interest_rate`*, `start_date`*, `due_date`, `note`, `is_cancelled`*

### farm.payments

`id`*, `owner_id`* -> core.users, `invoice_id`* -> farm.invoices, `pay_date`*, `amount`*, `mode`*, `reference`, `is_cancelled`*

### farm.transactions

`id`*, `owner_id`* -> core.users, `txn_date`*, `kind`*, `amount`*, `crop_season_id` -> farm.crop_seasons, `category_id` -> farm.categories, `party`, `note`, `on_credit`*, `paid_amount`*, `payment_id` -> farm.payments, `loan_payment_id` -> farm.loan_payments, `is_cancelled`*

## rent

### rent.advances

`id`*, `owner_id`* -> core.users, `lease_id`* -> rent.leases, `entry_date`*, `amount`*, `payment_id`* -> rent.payments, `is_cancelled`*

### rent.attachments

`id`*, `owner_id`* -> core.users, `record_id`* -> rent.transactions, `file_name`*, `content_type`*, `data`*, `uploaded_at`*

### rent.buildings

`id`*, `owner_id`* -> core.users, `name`*, `address`

### rent.categories

`id`*, `owner_id` -> core.users, `name`*, `kind`*

### rent.deposit_entries

`id`*, `owner_id`* -> core.users, `lease_id`* -> rent.leases, `entry_date`*, `kind`*, `amount`*, `note`, `is_cancelled`*

### rent.invoice_items

`id`*, `owner_id`* -> core.users, `invoice_id`* -> rent.invoices, `description`*, `quantity`*, `rate`*, `tax_pct`*, `amount`*

### rent.invoices

`id`*, `owner_id`* -> core.users, `lease_id`* -> rent.leases, `invoice_no`*, `invoice_date`*, `due_date`*, `party_name`*, `party_mobile`, `status`*, `subtotal`*, `tax`*, `total`*, `paid`*, `note`

### rent.leases

`id`*, `owner_id`* -> core.users, `unit_id`* -> rent.units, `tenant_id`* -> rent.tenants, `start_date`*, `end_date`, `rent`*, `maintenance`*, `due_day`*, `increase_pct`*, `status`*

### rent.payments

`id`*, `owner_id`* -> core.users, `lease_id`* -> rent.leases, `invoice_id` -> rent.invoices, `pay_date`*, `amount`*, `mode`*, `reference`, `is_cancelled`*, `deposit_entry_id` -> rent.deposit_entries

### rent.recurring_entries

`id`*, `owner_id`* -> core.users, `name`*, `kind`*, `amount`*, `building_id` -> rent.buildings, `category_id` -> rent.categories, `day_of_month`*, `is_active`*, `last_confirmed`

### rent.rent_charges

`id`*, `owner_id`* -> core.users, `lease_id`* -> rent.leases, `period`*, `rent`*, `maintenance`*, `electricity`*, `water`*, `other`*, `due_date`*, `invoice_id` -> rent.invoices

### rent.tenants

`id`*, `owner_id`* -> core.users, `name`*, `mobile`, `email`, `id_reference`

### rent.transactions

`id`*, `owner_id`* -> core.users, `txn_date`*, `kind`*, `amount`*, `building_id` -> rent.buildings, `unit_id` -> rent.units, `category_id` -> rent.categories, `party`, `note`, `payment_id` -> rent.payments, `deposit_entry_id` -> rent.deposit_entries, `is_cancelled`*

### rent.units

`id`*, `owner_id`* -> core.users, `building_id`* -> rent.buildings, `unit_no`*, `unit_type`*, `status`*

## Views

- `core.v_invoices`: reads from the separate module tables; stores no data.
- `core.v_money_movements`: reads from the separate module tables; stores no data.
