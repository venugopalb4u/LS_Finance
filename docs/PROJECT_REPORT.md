# LS Finance: Project Report

## 1. Purpose

LS Finance is one web application for three kinds of money management, usable on phone and desktop.

| Module | Who uses it | What it answers |
| --- | --- | --- |
| Personal Finance | Individual or family | Where did my money go? Am I within budget? What do I owe? |
| Farm | Farmer | What did each crop cost, yield and earn? What do I owe? |
| Rent / Tenant | Flat owner or manager | Who has paid, who has not, which flats are empty? |

Each user opens only the modules and pages that the Admin has permitted, and sees only their own records unless the Admin shares another owner's records with them.

## 2. Current status

| Phase | Content | Status |
| --- | --- | --- |
| 1. Foundation | Project, database scripts, setup, run, backup and restore scripts | **Done** |
| 2. Access and shell | Sign in, users, roles and permissions, data sharing, audit log, navigation, bottom bar, day and night mode, guided steps, shared components, English and Telugu | **Done** |
| 3. Personal Finance | Overview with KPI cards and charts, accounts, transfers, transactions, budgets, loans, repeating entries, categories, Excel import; use cases P1 to P6 checked on screen | **Done** |
| 4. Invoicing and Farm | Invoice popup with PDF, print, share, UPI QR and WhatsApp; farm overview, crop report, season comparison; use cases F1 to F4 checked on screen | **Done** |
| 5. Rent / Tenant | Overview, buildings, flats, tenants, leases, dues, payments, receipts, deposits, guided move out; use cases R1 to R5 checked on screen | **Done** |
| 6. Dashboard and search | Home KPI cards and graphs, reports, search across all modules, PDF and CSV on lists and reports | **Done** |
| Android app | The website wrapped as an Android app (Capacitor): own icon and splash screen, server address on sign-in, PDF and CSV through the phone's share sheet | **Done** (test build; checked on a phone by the owner) |
| 7. Release | Cloud hosting over HTTPS, scheduled backup with a second copy, Telugu review, store listing | Not started |
| Release 2 | Offline entry; bill photo reading and voice entry | Not started |

## 3. Features available now

### Access and administration
- Sign in with user name, mobile or email. Five wrong passwords lock the account for 15 minutes.
- New and reset accounts get a temporary password that must be changed at first sign-in.
- **Roles and Permissions** (Admin only): None, View or Edit for every page, by role or for one user, with preview and review before saving.
- **Act as**: found in the account menu (your name at the top right). A user with several roles can work as one of them at a time; an Admin can act as any role. Only that role's pages appear, the server enforces it, and an Admin acting as another role sees only their own and shared records.
- **Data Sharing**: let a user view, or view and edit, another owner's personal, farm or rent records.
- **Audit Log** of sign-ins and every change.
- **Backups** page showing each backup and restore test.

### Personal finance
- **Overview**: income, expense, savings, budget used and amount owed, each compared with the previous period; spending by category; six-month income and expense; account balances and this month's budgets. Every chart can also be shown as a table.
- Accounts with an opening balance and date. Only entries from that date onwards change the balance, so older history can be loaded safely.
- Lists show income and expense totals separately, and printing includes every row of the chosen period.

### Farm
- **Overview**: cost, sales, profit, yield per acre, money to receive and amount owed; profit by crop, cost split, running seasons and credit to pay.
- **Crop report** for one season, with cost, sales, profit and yield per acre, and **Compare seasons** side by side.
- **Money received** on a sale creates the invoice and records full payment in one step. **Create invoice** is for payment later.
- Profit counts every sale, paid or not. Income on the overview trend counts only money actually received.

### Rent
- **Overview**: billed, collected, collection %, overdue and occupancy; dues by building, age of overdue rent, overdue list with reminders, vacant flats and leases ending soon.
- **Generate dues** bills every active lease once a month, applies the yearly increase and uses any advance held.
- **Receipts** for every payment and advance.
- **Move out** in three steps: use the deposit for unpaid rent, deduct damages, refund the rest and any unused advance. Cancelling the deduction on the Deposits page makes that rent unpaid again.
- The Payments page totals each mode separately; money taken from an advance or deposit is not counted as new cash.

### Invoices
- Popup with items, payments and balance; Print, PDF, Share and WhatsApp; record payment or cancel.
- A UPI QR code for the exact balance appears when the owner has set a UPI ID in My Profile. The payment is still recorded by hand.
- A fully paid invoice prints as a receipt.

### Owner filter, budgets, dealers and part-month rent
- **Owner list** on every module overview and on Reports (shown when you may see more than one owner): narrows the figures to one owner. A person who may not see that owner gets zeros, never someone else's numbers.
- **Month dashboard and comparison**: Personal has a **Dashboard** tab on the Budgets page; Farm and Rent have **Month comparison** on their Overview. One month is shown against a second month of your choice (default: the previous month): totals, biggest category, grouped bars by category with the budget limit marked (Personal), and the month's entries largest first. One endpoint serves all three modules: `GET /month-dashboard/{module}?month=&compare=&owner=`, behind the same page permission and owner scope as the overview.
- **Budgets for any month**: the panel under the Budgets list shows each category's limit, spending and percentage for the month you choose (arrows move month by month). The overview's "Budget used" follows the chosen period: a quarter counts three months of limit.
- **Bag harvests**: enter the weight of one bag; yield per acre then includes bags.
- **Dealer statement** (Farm Expenses): each dealer's credit purchases, payments and amount still owed, with each purchase, PDF and CSV.
- **Part-month rent**: rent and maintenance for a lease that starts mid-month are charged by the day, and the invoice line says for example "(16 of 31 days)". At Move out, tick **Bill the days of the last month** to bill the days up to the move-out date; the amount can be settled from the deposit in the same flow.

### Home, search, reports and exports
- **Home**: needs attention, income, expense, net and outstanding with graphs (for the modules whose overview you may open), getting-started steps and page tiles.
- **Search** finds a person, crop or building across every page you may open; **See all** opens that list with the search applied.
- **Reports**: income, expense and net for any period, by category, month, person, crop or building.
- Every list has **Print**, **PDF** and **CSV** of all matching rows. Cancelled entries are left out of PDF and CSV. Text that looks like a spreadsheet formula is neutralised in CSV.

### Excel import
Download the template, choose the filled file, check the preview, then import. If any row has an error, nothing is imported. The screen also lists farm and rent records for users who may edit them; those have not yet been checked on screen.

### Using the application
- Slide-in tile menu showing only permitted pages; bottom bar on phones with Home, Add, Search and Menu.
- **Account menu** (your name, top right): Act as, My Profile and Sign out. On phones it also holds the language, day and night and colour theme buttons, so the top bar stays uncluttered.
- **Motion**: pages glide in, cards and rows follow one by one, buttons respond to touch, popups slide or pop, charts draw and KPI numbers count up. Switched off when the device is set to reduce motion, and never used in print or PDF.
- Three themes (Deep Blue, Navy and Gold, Indigo), each with its own colours, text colours, font and button shape, in day and night mode, saved per user. English and Telugu.
- Getting-started checklist, step bar on long forms, "next step" prompt after saving, and guidance on empty pages.
- Every list has search, filters, sorting, paging and printing. Dated lists filter by day, month, quarter, year or a date range.
- Errors appear inside the form, under the field.
- **Phone app extras** (My Profile > This phone): lock the app with fingerprint, face or screen lock (asked on opening and after a minute away), and a daily 9 am reminder saying how many things need attention (refreshed each time the app opens).
- If the server cannot be reached, a **Cannot reach the server** screen with a **Retry** button appears instead of an endless Loading screen. Requests give up after 20 seconds (2 minutes for uploads and downloads).
- Bill photos or PDF files can be attached to money entries.

## 4. Money rules

| Situation | How it is counted |
| --- | --- |
| Money received or paid | One entry in that module's transactions table |
| Unpaid invoice | Not income yet; shown as outstanding |
| Opening balance or opening dues | Starting position; not income or expense |
| Transfer between own accounts | Moves the balance only |
| Tenant advance or extra payment | Income when received; later adjusted against dues without counting again |
| Security deposit | Held separately; only a deducted amount becomes income |
| Loan received or principal repaid | Changes the amount owed only |
| Loan interest | Expense (income for money you lent) |
| Purchase on credit | Counts in crop cost at once and in the amount owed |

- Amounts are stored as exact decimals.
- Money records are cancelled, never deleted.
- A lease is billed only once a month.
- Invoice numbers run in sequence per owner and financial year, for example `RENT/2026-27/0001`.

## 5. Architecture

```
Browser (React)  --->  /api/v1 (FastAPI)  --->  PostgreSQL
                         |-- sign-in token checked
                         |-- page permission checked
                         |-- data ownership checked
                         |-- business rules, audit
```

| Layer | Technology |
| --- | --- |
| Website | React, TypeScript, Vite, Tailwind CSS, lucide icons |
| API | Python 3.13, FastAPI, psycopg (SQL written directly; no ORM) |
| Database | PostgreSQL 18, plain SQL scripts |
| Sign-in | JWT token valid 12 hours, bcrypt password hashes |
| Android app | Capacitor 9 around the same website (Android 7 and later), debug-signed test build |

## 6. Code layout for developers

```
backend/
  app/
    core/            settings, database, security (permissions), audit, errors
    records/         the shared record engine: definitions, list/create/update, actions, hooks
    modules/
      personal/      resources.py                 screens and lists of this module
      farm/          resources.py, rules.py       screens, business rules, buttons
      rent/          resources.py, rules.py
      invoices/      billing.py, router.py        invoices, payments, advances, rent generation
      auth/ admin/ insights/ imports/             router.py
  database/          schema/, views/, seed/, migrations/, run_sql.py, backup.py
  tests/
mobile/              README for the Android app; the built .apk is kept here (not in git)
frontend/
  android/           the Android project (generated by Capacitor); capacitor.config.ts, resources/ (icon and splash)
frontend/src/
  shared/            api, app state, formats, periods, documents (PDF, print, CSV)
  shared/components/ reusable parts used by every screen
  layout/            top bar, account menu (UserMenu), menu, bottom bar, theme, language
  modules/<module>/  one file per page, listed in that module's index.ts
  modules/pages.ts   all module pages
  i18n/te.ts         Telugu text
  theme.css          every theme's colours, fonts and corner shape, and the motion rules
```

### Shared components

| Component | Use |
| --- | --- |
| `RecordPage`, `RecordList` | A page with tabs, and the full list screen for a record type |
| `DataTable`, `Pagination`, `SearchBox`, `PeriodFilter` | Tables (cards on phones), paging, search, period filter |
| `RecordForm`, `Fields` | Popup forms, multi-step forms, inputs with errors |
| `Dashboard`, `KpiCard`, `Panel`, `charts/` | Module overview: period, KPI cards, charts with table view |
| `Checklist` | Getting-started steps |
| `ExportButtons` | PDF and CSV of a table |
| `Modal`, `ConfirmDialog` | Popups; the phone Back button closes them |
| `PageTitle`, `Tabs`, `EmptyState`, `NextStepBanner`, `StatusBadge`, `Alert`, `Toast`, `Attachments` | Consistent page furniture |

### How to add things

- **A field:** add the column in a new file in `database/migrations/`, then add `F(...)` to the module's `resources.py`. The form, table, search and validation follow.
- **A rule:** in the module's `rules.py`, write a function with `@on("before_save", "farm.sales")`.
- **A button on a row:** add `act(...)` to the resource and a function with `@action("rent.leases", "move_out")`.
- **An extra button on a list:** pass `rowExtras` to `RecordPage` in the module's page file.
- **A page:** add it to `core.pages` (migration), add a file in `frontend/src/modules/<module>/` and list it in that folder's `index.ts`.

## 7. Database

Personal, farm and rent money are stored in separate schemas and tables. Combined totals are read through the views `core.v_money_movements` and `core.v_invoices`, which store nothing. See the Data Model tab.

## 8. Security

- Pages are hidden when not permitted, and the API refuses the data as well.
- Records of other owners return "not found".
- Admin pages cannot be granted to other roles; the last active Admin cannot be removed.
- Passwords are hashed and never written to the audit log.
- Secrets are only in `backend/.env`, which is excluded from git, as are backups.
- Attachments accept only photos and PDF files up to 5 MB.

The Android test build allows plain HTTP to your own network (`cleartext` in `capacitor.config.ts`); remove that for a store release.

Before putting it on the internet (phase 7): use HTTPS, set a strong database password, limit `CORS_ORIGINS` to the site address, and review the sign-in lock settings.

## 9. Setup and operation

| Task | How |
| --- | --- |
| First setup | Run `setup-db.cmd`. It asks for the PostgreSQL password, creates the database and prints the Admin's temporary password |
| Start | Run `run-all.cmd`, open http://localhost:5180 |
| API documentation | http://localhost:8100/api/docs |
| Use from a phone on the same Wi-Fi | Run `run-backend-phone.cmd` instead of `run-backend.cmd` (it listens on the network; use only on a trusted network), then enter `http://<PC address>:8100` as the server address in the app |
| Backup | `backend\database\backup_db.cmd` |
| Restore test | `backend\database\restore_db.cmd` |
| Tests | In `backend`: `.venv\Scripts\python -m pytest` (uses and rebuilds `LS_Finance_test`) |

## 10. Testing

Automated API tests cover refusal of pages without permission, data ownership and sharing, immediate permission changes, Admin protection, password change and lockout, balances and transfers, loans, period boundaries, repeating entries, farm credit and sales, the rent cycle with advance and deposit, invoice cancellation, dashboards, reports, search, attachments and Excel import, the owner filter, budgets for any month, bag yields, part-month rent, the move-out last-month bill and the dealer statement and the month dashboard (32 tests). The website is type-checked and built.

Personal use cases P1 to P6, farm use cases F1 to F4, rent use cases R1 to R5, the invoice popup, Home, search, reports, exports and Excel import have been run through the screens in a browser at desktop and phone widths.

The Android app has been installed and used on a phone by the owner. Not yet tested: a range of phone models, real printers, scanning the QR code with a UPI app, and sending through WhatsApp.

## 11. Known limits

- Telugu covers menus and the main fields; other text shows in English. The wording is not yet reviewed by a Telugu reader.
- Server messages (errors, Needs attention) are translated to Telugu when they match a known text; a new message that is not in `frontend/src/i18n/server.ts` shows in English.
- The Android app is a test build that talks to your own PC over HTTP. It cannot be published to Google Play until the API is hosted on the internet over HTTPS and a release signing key exists.
- Downloaded PDF and CSV files in the app go through the share sheet; there is no Print button in the phone app (share the PDF to a print service instead).
- Forgotten passwords are reset by the Admin; there is no email reset.
- Rupees only.
- Without an owner chosen, the Admin's overview adds up the records of all owners (the Owner list narrows it to one).
- The list columns "Spent this month" and "Used" on the Budgets page always show the current month; the panel below the list shows any month.
- Yield per acre converts kg, tonnes and bags (using the bag weight you enter) to quintals.
- Loan interest is part of farm cost on the overview but is not assigned to a crop season.
- A table PDF holds up to 1000 rows and CSV up to 5000; narrow the period for more.
- Part-month rent is charged by the day (days occupied / days in the month). Generate dues does this for the month a lease starts. For the last month, tick "Bill the days of the last month" in Move out, because Generate dues skips ended leases.
- Credit purchases are paid down on the expense itself (Pay credit); the Dealer statement shows what is owed to each dealer.
- Offline entry (adding records without a signal), password reset by SMS or email and photo or voice entry are not built. They need a design decision or a paid service.

## 12. Not planned

Bank or UPI statement import, online payment gateway, automatic WhatsApp or SMS sending, tenant portal, weather or market price feeds, an iOS app.
