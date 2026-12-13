INSERT INTO core.roles (role_key, name) VALUES
 ('ADMIN','Admin'), ('PERSONAL','Personal User'), ('FARMER','Farmer'),
 ('PROPERTY','Property Manager'), ('ACCOUNTANT','Accountant');

INSERT INTO core.pages (key, module, label, sort_order, admin_only) VALUES
 ('personal.overview','personal','Overview',10,false),
 ('personal.transactions','personal','Transactions',11,false),
 ('personal.accounts','personal','Accounts and Transfers',12,false),
 ('personal.budgets','personal','Budgets',13,false),
 ('personal.loans','personal','Loans and Credit',14,false),
 ('personal.recurring','personal','Repeating Entries',15,false),
 ('personal.categories','personal','Categories',16,false),
 ('farm.overview','farm','Overview',20,false),
 ('farm.fields','farm','Farms and Fields',21,false),
 ('farm.seasons','farm','Crop Seasons',22,false),
 ('farm.expenses','farm','Farm Expenses',23,false),
 ('farm.sales','farm','Harvest and Sales',24,false),
 ('farm.loans','farm','Farm Loans',25,false),
 ('rent.overview','rent','Overview',30,false),
 ('rent.buildings','rent','Buildings and Flats',31,false),
 ('rent.tenants','rent','Tenants',32,false),
 ('rent.leases','rent','Leases',33,false),
 ('rent.dues','rent','Rent Dues',34,false),
 ('rent.payments','rent','Payments and Advances',35,false),
 ('rent.deposits','rent','Deposits',36,false),
 ('rent.expenses','rent','Property Expenses',37,false),
 ('invoices','shared','Invoices',40,false),
 ('reports','shared','Reports',41,false),
 ('import','shared','Import from Excel',42,false),
 ('docs','shared','Documentation',43,false),
 ('admin.users','admin','Users',50,true),
 ('admin.permissions','admin','Roles and Permissions',51,true),
 ('admin.sharing','admin','Data Sharing',52,true),
 ('admin.audit','admin','Audit Log',53,true),
 ('admin.backups','admin','Backups',54,true);

-- Starting access. The Admin can change it on screen; the Admin role itself always has everything.
INSERT INTO core.role_pages (role_id, page_key, level)
SELECT r.id, p.key,
       CASE WHEN p.key IN ('reports','docs') OR r.role_key = 'ACCOUNTANT' THEN 1 ELSE 2 END
  FROM core.roles r JOIN core.pages p ON NOT p.admin_only AND (
       (r.role_key = 'PERSONAL'   AND (p.module = 'personal' OR p.key IN ('reports','import','docs')))
    OR (r.role_key = 'FARMER'     AND p.module IN ('personal','farm','shared'))
    OR (r.role_key = 'PROPERTY'   AND p.module IN ('rent','shared'))
    OR (r.role_key = 'ACCOUNTANT' AND p.key <> 'import'));

INSERT INTO personal.categories (name, kind)
SELECT n, 'expense' FROM unnest(ARRAY['Food and Groceries','Fuel and Travel','Medical','Education','Utilities','Household','Shopping','Loan Interest','Other Expense']) n;
INSERT INTO personal.categories (name, kind)
SELECT n, 'income' FROM unnest(ARRAY['Salary','Business','Interest','Other Income']) n;
INSERT INTO farm.categories (name, kind)
SELECT n, 'expense' FROM unnest(ARRAY['Seed','Fertilizer','Pesticide','Labour','Irrigation','Machinery','Transport','Land Lease','Loan Interest','Other Expense']) n;
INSERT INTO farm.categories (name, kind)
SELECT n, 'income' FROM unnest(ARRAY['Crop Sale','Subsidy','Insurance Claim','Other Income']) n;
INSERT INTO rent.categories (name, kind)
SELECT n, 'expense' FROM unnest(ARRAY['Repairs','Property Tax','Cleaning','Common Electricity','Water','Security','Other Expense']) n;
INSERT INTO rent.categories (name, kind)
SELECT n, 'income' FROM unnest(ARRAY['Rent','Deposit Deduction','Other Income']) n;
INSERT INTO farm.crops (name)
SELECT unnest(ARRAY['Paddy','Cotton','Maize','Chilli','Turmeric','Groundnut','Red Gram','Green Gram','Tomato','Brinjal','Onion','Sugarcane','Mango']);
