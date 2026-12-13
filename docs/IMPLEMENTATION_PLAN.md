# LS Finance: Implementation Plan

Status: **approved; phases 1 to 6 and the Android test build are done; phase 7 (release) remains**. Progress is recorded in [PROJECT_REPORT.md](PROJECT_REPORT.md).

## 1. What we are building

One web application, usable on phone and desktop, with three money modules that share the same login, screens, filters, invoices and reports.

| Module | Who uses it | What it answers |
| --- | --- | --- |
| Personal Finance | Individual / family | Where did my money go? Am I within budget? What do I owe? |
| Farm (Crop Yields and Expenses) | Farmer | What did each crop cost, yield and earn? What do I owe? |
| Rent / Tenant Management | Flat owner or manager | Who has paid, who has not, which flats are empty? |

Plus two shared areas: **Dashboard and Reports**, and **Administration** (users, permissions, audit log, backups).

**A user opens only the modules and pages the Admin has permitted.**

## 2. Defaults to confirm

| # | Question | Default in this plan |
| --- | --- | --- |
| 1 | What does "yearly" and "quarterly" mean? | Indian financial year (April to March), with a switch to calendar year |
| 2 | Who can see whose data? | Each user sees only their own records. Admin sees all. Admin can let a user see another owner's records (family member, property manager) |
| 3 | Languages | English and Telugu in release 1 |
| 4 | GST on invoices | Optional tax % per invoice line, 0 by default |
| 5 | Do tenants log in? | No. Invoices and receipts are shared with them |
| 6 | Logins | Separate from LS Nursery. Only the Admin creates accounts; there is no public sign-up |
| 7 | Hosting | Cloud hosting is part of release 1, set up as for LS Nursery (Azure and Neon). The Android app is built (see mobile/README.md) and needs the hosted API before it can go on Google Play; iOS comes later |
| 8 | Currency | Rupees (₹) only |

## 3. Technology

| Layer | Choice | Taken from |
| --- | --- | --- |
| Frontend | React, Vite, TypeScript, Tailwind CSS, lucide icons, framer-motion | LS Nursery (same look and feel) |
| Charts | Recharts | LS Nursery |
| PDF and print | jsPDF, drawn from data | LS Nursery (works on phones, draws ₹ and Telugu) |
| Backend | Python 3.13, FastAPI, psycopg (SQL written directly, no ORM) | LS Schools |
| Database | PostgreSQL 18 locally; Neon in the cloud | |
| Login | JWT token, bcrypt password hash | LS Schools |

Local addresses: website `http://localhost:5180`, API `http://localhost:8100` (so Finance can run beside Nursery and Schools).

## 4. Project layout

```
LS_Finance/
  backend/
    app/
      core/            settings, database, security, permissions, period filters
      modules/         auth, users, access, personal, farm, rent, invoices,
                       dashboard, search, imports, audit
    database/          all database objects as SQL (see section 7)
    tests/
    requirements.txt
    .env.example
  frontend/
    src/
      layout/          top bar, slide-in menu, bottom bar, day/night switch
      shared/          DataGrid, Modal, FormField, Steps, PeriodFilter,
                       KpiCard, charts, invoice PDF and print
      i18n/            English and Telugu text
      modules/         personal, farm, rent, invoices, dashboard, admin
  docs/                this plan, use cases, workflows, data model, user guide
  README.md
  setup-db.cmd, run-all.cmd, run-backend.cmd, run-frontend.cmd
  .gitignore
```

## 5. Modules and pages

### 5.1 Personal Finance
| Page | Purpose |
| --- | --- |
| Overview | Income, expense, savings, budget used, charts |
| Transactions | Income and expenses with bill photo |
| Accounts and Transfers | Cash, bank, UPI, card balances; opening balance; move money between accounts |
| Budgets | Monthly limit per category with progress bars |
| Loans and Credit | Money borrowed or lent, repayments, interest, due dates |
| Repeating Entries | Salary, EMI and bills prepared each month for confirmation |
| Categories | Food, fuel, medical, education and so on (editable) |

### 5.2 Farm
| Page | Purpose |
| --- | --- |
| Overview | Cost, revenue, profit, yield per acre, amount owed |
| Farms and Fields | Location, acres |
| Crop Seasons | Crop, field, season (Kharif, Rabi, Summer), sowing and harvest dates |
| Expenses | Seed, fertilizer, pesticide, labour, irrigation, machinery, transport; paid now or on credit |
| Harvest and Sales | Quantity harvested; sales with buyer, quantity and rate |
| Loans and Credit | Crop loans and input dealer credit, interest, repayments |
| Crop Report | One crop season: cost, yield, revenue, profit, per acre |

### 5.3 Rent / Tenant
| Page | Purpose |
| --- | --- |
| Overview | Billed, collected, overdue, occupancy |
| Buildings and Flats | Building, flat number, type, occupied or vacant |
| Tenants | Contact details, ID reference |
| Leases | Rent, maintenance, due day, start and end, yearly increase |
| Rent Dues | Generate the month's dues; add electricity and water; opening unpaid dues |
| Payments and Advances | Full, part or advance payment; receipt |
| Deposits | Deposit received, deductions, refund |
| Property Expenses | Repairs, taxes, cleaning; repeating charges |

### 5.4 Shared
| Page | Purpose |
| --- | --- |
| Home Dashboard | Totals and the **Needs attention** panel, for permitted modules only |
| Invoices | View, PDF, print, share, UPI QR code, WhatsApp reminder, cancel |
| Reports | Income vs expense, category, crop, building; PDF, print, CSV |
| Search | One box for person name, crop and building |
| Import from Excel | Download a template, fill it, check the preview, import |
| My Profile | Details, password, language, day or night mode, UPI ID for invoices |

### 5.5 Admin only
| Page | Purpose |
| --- | --- |
| Users | Create, disable, reset password, assign roles |
| Roles and Permissions | Decide who can open which module and page (section 6) |
| Data Sharing | Let a user see another owner's records |
| Audit Log | Who changed what and when |
| Backups | Last backup time and result |

## 6. Roles and permissions

### 6.1 How access is decided

Two separate checks, both done by the API on every request:

1. **Page permission:** may this user open this page? Levels are **None**, **View** and **Edit**.
2. **Data ownership:** whose records may the user see on that page?

Rules:

- **Nothing is allowed unless granted.** A new user with no role sees only My Profile.
- A user with several roles gets the highest level among them.
- A setting made for one user overrides that user's roles, to give or remove a page.
- Admin pages are for the Admin role only and cannot be granted to other roles.
- The last active Admin cannot be removed or disabled.
- A change takes effect on the user's next click, without signing in again.
- Every permission change is written to the audit log.
- Menus, the bottom bar, search results, dashboard cards and exports all follow the same permissions.
- Typing the address of a page that is not permitted shows "You do not have access", and the API refuses the data.

### 6.2 Roles and Permissions page (Admin only)

Steps shown on the page: **1. Choose a role or user, 2. Set access, 3. Review and save.**

```
Roles and Permissions                      [ + New role ]  [ Copy role ]

[ By role ]  [ By user ]                   Role: Property Manager  v

                                       None     View     Edit
Rent / Tenant         [ set all ]
  Overview                             ( )      (o)      ( )
  Buildings and Flats                  ( )      ( )      (o)
  Tenants                              ( )      ( )      (o)
  Deposits                             ( )      (o)      ( )
Farm                  [ set all ]
  Overview                             (o)      ( )      ( )
  ...

3 changes                    [ Preview menu ]  [ Cancel ]  [ Review and save ]
```

- **By role** sets what everyone with that role gets.
- **By user** shows each page as "From role" or "Changed for this user", with a reset button.
- **Preview menu** shows exactly what that role or user will see.
- **Review and save** lists the changes before applying them.
- On phones, each page is a card with a None / View / Edit selector.

### 6.3 Starting setup

The Admin can change any of this. Admin pages are not listed because only the Admin has them.

| Role | Personal | Farm | Rent | Invoices | Reports |
| --- | --- | --- | --- | --- | --- |
| Admin | Edit | Edit | Edit | Edit | View |
| Personal User | Edit | None | None | None | View |
| Farmer | Edit | Edit | None | Edit | View |
| Property Manager | None | None | Edit | Edit | View |
| Accountant | View | View | View | View | View |

Invoices and reports show only data from modules the user can also open.

## 7. Database

A separate PostgreSQL database `LS_Finance`, split into four schemas. Personal, farmer and flat owner money is **stored in separate tables**, so no single table carries the whole load.

### 7.1 Tables

| Schema | Holds | Tables |
| --- | --- | --- |
| `core` | Shared by all | `users`, `roles`, `user_roles`, `pages`, `role_pages`, `user_pages`, `data_shares`, `number_series`, `import_jobs`, `backup_log`, `audit_log`, `schema_migrations` |
| `personal` | Personal finance | `accounts`, `categories`, `transactions`, `transfers`, `budgets`, `loans`, `loan_payments`, `recurring_entries`, `attachments` |
| `farm` | Farmer | `farms`, `fields`, `crops`, `crop_seasons`, `harvests`, `crop_sales`, `categories`, `transactions`, `loans`, `loan_payments`, `invoices`, `invoice_items`, `payments`, `attachments` |
| `rent` | Flat owner | `buildings`, `units`, `tenants`, `leases`, `rent_charges`, `deposit_entries`, `advances`, `categories`, `transactions`, `recurring_entries`, `invoices`, `invoice_items`, `payments`, `attachments` |

### 7.2 Relationships

Every top-level record points to its owner in `core.users`.

```
core.users -< user_roles >- roles -< role_pages >- pages -< user_pages >- core.users
 |
 +-- personal.accounts -< transactions -< attachments
 |   personal.accounts -< transfers (from account, to account)
 |   personal.categories -< transactions, budgets
 |   personal.loans -< loan_payments >- transactions
 |
 +-- farm.farms -< fields -< crop_seasons >- crops
 |   |                          |
 |   |                          +-< transactions   (expenses and receipts)
 |   |                          +-< harvests
 |   |                          +-< crop_sales -- invoices -< invoice_items
 |   |                                               |
 |   |                                               +-< payments -- transactions
 |   farm.loans -< loan_payments >- transactions
 |
 +-- rent.buildings -< units -< leases >- tenants
                        |          |
                        |          +-< deposit_entries
                        |          +-< advances
                        |          +-< rent_charges -- invoices -< invoice_items
                        |                                |
                        |                                +-< payments -- transactions
                        +-< transactions                 (property expenses)
```

`-<` means one-to-many. All links are enforced with foreign keys.

**Combined reporting:** database views such as `core.v_money_movements` and `core.v_invoices` read from the separate tables for the Home Dashboard and the all-invoices page. Views store no data. Module pages read only their own tables.

**Speed:** each `transactions` and `invoices` table is indexed on owner and date, which is what the period filters use.

### 7.3 Money rules

| Situation | How it is counted |
| --- | --- |
| Money received or paid | One entry in that module's `transactions` table |
| Unpaid invoice | Not income yet; shown as outstanding |
| Opening balance or opening dues | Sets the starting position; not income or expense |
| Transfer between own accounts | Moves the balance; not income or expense |
| Tenant advance or extra payment | Income when received; later adjusted against dues without counting again |
| Security deposit | Held separately; only a deducted amount becomes income |
| Loan received or principal repaid | Changes the amount owed; not income or expense |
| Loan interest | Expense |
| Purchase on credit | Counts in crop cost at once and in the amount owed; cash goes out when paid |

- Money is stored as `NUMERIC(14,2)`, never as floating point.
- Money records are cancelled, not deleted, and every change is written to the audit log.
- A lease can be billed only once for a month, so pressing "Generate dues" twice is harmless.
- Invoice numbers run in sequence per owner, type and financial year, for example `RENT/2026-27/0001`.

### 7.4 Script folder

```
backend/database/
  schema/        001_schemas.sql, 002_core.sql, 003_personal.sql,
                 004_farm.sql, 005_rent.sql
  views/         reporting views used by dashboards
  seed/          roles, pages, categories, crop list
  migrations/    later changes, numbered in order
  run_sql.py     applies new scripts once and records them
  backup_db.cmd  dated backup, keeps 30 days, copies off this PC
  restore_db.cmd restores a backup into a test database
  backups/       local only, excluded from git
```

SQL files are the single source of truth for the database, as in LS Nursery.

## 8. Filters, search, KPIs and graphs

**Period filter**, the same on every list and dashboard: Day, Month, Quarter, Year and custom range, with previous and next arrows. It also drives PDF, print and CSV output.

**Search**: by person name (tenant, buyer, payee, lender), crop and building, from one global box and inside each table.

| Dashboard | KPI cards | Graphs |
| --- | --- | --- |
| Home | Income, expense, net, outstanding | Income vs expense trend; split by module |
| Personal | Income, expense, savings %, budget used, amount owed | Spend by category; monthly trend |
| Farm | Cost, revenue, profit, yield per acre, amount owed | Profit by crop; cost split; season comparison |
| Rent | Billed, collected, collection %, overdue, occupancy % | Collection trend; dues by building; age of overdue |

Each KPI card shows the change from the previous period. Tapping a card opens the matching list, already filtered.

**Needs attention** panel on Home: overdue rent, leases ending within 60 days, budgets over 80%, loan payments due and repeating entries waiting for confirmation.

## 9. Design and navigation

A modern look that keeps the familiar LS Nursery navigation. The goal: **a new user can finish a task without being taught.**

### 9.1 Navigation

- Top bar with a slide-in tile menu; only permitted pages appear.
- On phones, a bottom bar with **Home, Add, Search, Menu**, within thumb reach.
  - **Add** offers the actions for the current module (expense, harvest, rent payment), limited to what the user may edit.
  - The current section is highlighted.
  - Save, Next and Finish also sit at the bottom of the screen.
- Every page has a title, one line saying what it is for, and one highlighted main button.
- The page path (Rent > Flats > Flat 201) shows where the user is.
- Phone Back button closes popups and returns to the previous page.

### 9.2 Guided steps

| Aid | When | What the user sees |
| --- | --- | --- |
| Getting Started checklist | First use of a module | Numbered steps marked Done, **Next** or Later, with progress such as "2 of 5" |
| Step bar | Multi-step forms | "Step 1 of 3", with Back, Next and **Finish** |
| Next-step prompt | After every save | "Saved. Next: add a flat", with a button for it, and "Not now" |
| Empty page guide | A list has no records | What belongs here and the button to add the first one |

| Journey | First step | Next steps | Final step |
| --- | --- | --- | --- |
| Personal | Add account with opening balance | Set budget, record income and expenses | Download the month's statement |
| Farm | Add farm and field | Start crop season, record expenses, harvest, sale | Review profit and close the season |
| Rent setup | Add building | Add flats, add tenant | Create lease (flat becomes Occupied) |
| Rent monthly | Generate dues | Add utility charges, share invoices, record payments | Follow up overdue; month complete |

Steps the user is not permitted to do are not shown to them. Crop seasons, leases and invoices show a progress line of completed, current and remaining stages. Unfamiliar fields have a short hint.

### 9.3 Screen sizes and fonts

| Screen | Width | Layout |
| --- | --- | --- |
| Phone | under 640px | One column; table rows become cards; popups open as full-height sheets |
| Tablet | 640 to 1023px | Two columns for cards and charts |
| Desktop | 1024px and above | Up to four KPI cards in a row; full tables |

- Font size scales with screen width, using relative units so the device's text size setting is respected.
- Body text at least 14px on phones; input fields 16px so phones do not zoom while typing.
- Buttons and menu tiles at least 44px high.
- Amounts use equal-width digits and are right-aligned.

### 9.4 Day and night mode

- First visit follows the device setting; the user's choice is then remembered.
- All colors come from one theme file. There are three themes (Deep Blue, Navy and Gold, Indigo); each sets its colours, text colours, font and corner shape, with a day and a night version.
- Motion is short and gentle (pages, cards, popups, charts, numbers) and is switched off for devices set to reduce motion.
- Day mode uses soft tints, as in LS Nursery. Night mode uses dark grey with lighter text.
- Text contrast meets WCAG AA (4.5:1 for normal text) in both modes.
- Status is shown with an icon and a word as well as color.
- Printed pages and PDFs are always black on white.

### 9.5 Tables, forms and invoices

- Tables have search, filters, sorting and paging.
- Add and edit in popups; validation messages inside the popup with red-bordered fields.
- Forms remember the last used account, category and payment mode.
- Invoice popup with Print, PDF, Share, UPI QR code and WhatsApp reminder.
  - The QR code carries the owner's UPI ID and the balance due. The payment is still recorded by hand.
  - WhatsApp opens with a ready message; the user presses send.

### 9.6 Architecture and security

- **Frontend:** one folder per module, loaded only when opened; shared components; typed API client.
- **Backend:** API routes, business rules, database access in separate layers; versioned REST API (`/api/v1`) with automatic documentation.
- **Security:** hashed passwords, expiring sign-in, lock after repeated wrong passwords, permission check on every request, HTTPS in the cloud, secrets only in `.env`.

## 10. Use cases

| ID | User | Use case | Result |
| --- | --- | --- | --- |
| A1 | Admin | Create a user and assign a role | User sees only permitted pages |
| A2 | Admin | Change a role's or one user's access | Menu and API access change at once |
| A3 | Admin | Review who changed a record | User, time, old and new values |
| A4 | Admin | Check backups and restore one for testing | Data is proven recoverable |
| P1 | Personal User | Record an expense with a bill photo | Balance and budget update |
| P2 | Personal User | Set a monthly budget | Warning at 80% and when exceeded |
| P3 | Personal User | Move money from bank to cash | Balances change; no income or expense |
| P4 | Personal User | Track a loan and its repayments | Amount owed and interest are correct |
| P5 | Personal User | Confirm repeating entries | Month's salary, EMI and bills recorded |
| P6 | Personal User | Download the month's statement | PDF or print |
| F1 | Farmer | Start a crop season | Costs and harvests can be recorded |
| F2 | Farmer | Record an expense, paid or on credit | Crop cost and amount owed update |
| F3 | Farmer | Record harvest and sale | Yield and revenue update; invoice available |
| F4 | Farmer | Compare crops or seasons | Profit and yield per acre side by side |
| R1 | Property Manager | Add building, flats, tenant and lease | Flat shows as occupied |
| R2 | Property Manager | Generate the month's rent | Dues and invoices, with yearly increase applied |
| R3 | Property Manager | Record full, part or advance payment | Receipt; balance or advance updates |
| R4 | Property Manager | Remind an overdue tenant | WhatsApp message with amount due |
| R5 | Property Manager | Tenant vacates | Deposit settled; flat vacant |
| C1 | Any | Search a name, crop or building | Only permitted records appear |
| C2 | Any with Edit | Import existing data from Excel | Preview with errors listed, then import |
| C3 | Any | Switch to Telugu | Screens and invoices show Telugu |

## 11. Workflows

**Sign in and access**

```
Admin creates user -> assigns role -> (optional) page changes for that user
User signs in -> permissions loaded -> menu built -> Home Dashboard
Every request -> page permission? -> data ownership? -> data returned or refused
```

**Personal expense**

```
Add expense -> account and category -> bill photo (optional) -> save
            -> balance, budget and dashboard update
```

**Crop season**

```
Create field -> start season -> record expenses (cash or credit) -> harvest
             -> sale -> invoice -> payment received -> profit report -> close
```

**Monthly rent**

```
Active leases -> Generate dues -> adjust advances -> add utility charges
              -> share invoices with UPI QR -> record payment
                    full  -> Paid
                    part  -> Part Paid, balance carried
                    extra -> kept as advance
                    none after due date -> Overdue -> WhatsApp reminder
```

**Invoice states**

```
Draft -> Issued -> Part Paid -> Paid
           |           |
           +-> Overdue (past due date, balance remaining)
Draft or Issued with no payment -> Cancelled
```

**Tenant move out**

```
End lease -> clear dues -> deduct damages from deposit -> refund -> flat Vacant
```

## 12. Delivery phases

Each phase ends with something you can open and check before the next one starts.

**Release 1**

| Phase | Work | You can check |
| --- | --- | --- |
| 1. Foundation | Project skeleton, database scripts, run files, backup and restore scripts | Website and API start; database created and restored |
| 2. Access and shell | Login, users, **Roles and Permissions page**, data sharing, audit, navigation, bottom bar, day and night mode, guided steps, English and Telugu | A1 to A3; users with different permissions see different pages |
| 3. Personal Finance | Accounts, opening balances, transfers, transactions, budgets, loans, repeating entries, Excel import | P1 to P6 |
| 4. Invoicing and Farm | Invoice engine with PDF, print and UPI QR; farm module with credit and loans; Excel import | F1 to F4 |
| 5. Rent / Tenant | Buildings to payments, advances, deposits, yearly increase, WhatsApp reminder, Excel import | R1 to R5 |
| 6. Dashboard and search | Home dashboard, Needs attention, reports, global search, CSV | C1; all KPI cards |
| Android app | Website wrapped as an Android app with the LS Finance logo | Installs and works on a phone on the same Wi-Fi |
| 7. Release | Phone testing, Telugu review, documents, cloud hosting, scheduled backup with off-PC copy | A4, C2, C3; the app works from a phone anywhere |

**Release 2**

| Phase | Work | Note |
| --- | --- | --- |
| 8. Offline entry | Record farm and rent entries without network; send them when back online | Needs rules for clashing changes |
| 9. Bill reading and voice entry | Fill the form from a bill photo or speech, for the user to confirm | May need a paid or outside service; options and cost to be agreed first, since bills and voice are private data |

**Testing in every phase:** permissions for every page and API (including refusal), data ownership, money rules in section 7.3, period boundaries, invoice numbering; website type check and build; screens at phone, tablet and desktop widths in day and night mode.

## 13. Documents to be delivered (in `docs/`)

- `USE_CASES.md`: section 10 expanded with steps and error cases
- `WORKFLOWS.md`: section 11 with screen-by-screen flow diagrams
- `DATA_MODEL.md`: tables, columns and relationships
- `USER_GUIDE.md`: how to do each task, in plain language

## 14. Git

LS Finance will be its own repository, separate from Nursery and Schools. `.env`, database backups, uploads, `node_modules` and `.venv` are excluded from the start. You create the empty GitHub repository and commit and push when you are ready.

## 15. Not planned

Bank or UPI statement import, online payment gateway, automatic WhatsApp or SMS sending, tenant portal, weather or mandi price feeds, an iOS app.
