# Use Cases

"Screen" says whether the use case can be done on screen today.

## Administration

| ID | Use case | Steps | Error cases | Screen |
| --- | --- | --- | --- | --- |
| A1 | Create a user | Users > Add user > choose roles > Save > hand over temporary password | User name taken; invalid mobile | Yes |
| A2 | Change access | Roles and Permissions > role or user > set levels > Review and save | Admin role cannot be changed; Admin pages cannot be granted | Yes |
| A3 | See who changed a record | Audit Log > search > open row | | Yes |
| A4 | Back up and test restore | Run backup_db.cmd, then restore_db.cmd | Failure is listed on the Backups page | Yes |
| A6 | Work as one role | Your name (top right) > Act as > choose a role | A role you do not hold is ignored | Yes |
| A5 | Share records | Data Sharing > Share records | Owner and user must differ | Yes |

## Personal

| ID | Use case | Steps | Error cases | Screen |
| --- | --- | --- | --- | --- |
| P1 | Record an expense with a bill | Transactions > Add > Save > paper clip > choose file | Category must match type; file over 5 MB or wrong type | Yes |
| P2 | Set a budget | Budgets > Add | One budget per category | Yes |
| P3 | Move money between accounts | Accounts and Transfers > Transfers > Add | Same account twice | Yes |
| P4 | Track a loan | Loans > Add; Repayments > Add, choosing the account | Repaying more than is due | Yes |
| P5 | Confirm repeating entries | Repeating Entries > Confirm | Already confirmed this month | Yes |
| P6 | Download the month's statement | Transactions > Month > Print > Save as PDF | More than 5000 rows: narrow the period | Yes (browser print) |
| P7 | See where money went | Personal > Overview > choose period | Start date after end date | Yes |

## Farm

| ID | Use case | Steps | Error cases | Screen |
| --- | --- | --- | --- | --- |
| F1 | Start a crop season | Crop Seasons > Add | | Yes |
| F2 | Record an expense, cash or credit | Farm Expenses > Add; later Pay credit | Season closed; paying more than due | Yes |
| F3 | Harvest, sale and invoice | Harvest and Sales > Add; Money received, or Create invoice > View invoice > Record payment | Payment above balance; sale locked while invoiced | Yes |
| F4 | Compare crops | Crop Seasons > Compare seasons; tap a row for its report | | Yes |
| F6 | See what you owe each dealer | Farm Expenses > Dealer statement > tap a dealer | No credit purchases yet | Yes |
| F7 | Record a harvest in bags | Harvest and Sales > Add > unit Bag > weight of one bag | Bag weight missing | Yes |
| F5 | Share an invoice | View invoice > Print, PDF, Share or WhatsApp | No mobile number: WhatsApp is hidden | Yes |

## Rent

| ID | Use case | Steps | Error cases | Screen |
| --- | --- | --- | --- | --- |
| R1 | Set up a flat and lease | Building > Flat > Tenant > Lease (2 steps) | Flat already occupied | Yes |
| R2 | Bill the month | Rent Dues > Generate dues | Running twice creates nothing new | Yes |
| R3 | Record full, part or advance payment | Rent Dues > Record payment; Leases > Receive advance; Payments > Receipt | Invoice cancelled or already paid | Yes |
| R4 | Remind an overdue tenant | Rent overview > Overdue rent > View invoice > WhatsApp | No mobile number | Yes |
| R6 | Bill a lease that started mid-month | Rent Dues > Generate dues (charged by the day for the first month) | | Yes |
| R5 | Tenant leaves | Leases > Move out > date (tick Bill the days of the last month if not billed), deposit and advance, Finish | Amounts above what is held or unpaid; no access to Deposits | Yes |

## Shared

| ID | Use case | Steps | Screen |
| --- | --- | --- | --- |
| C1 | Search name, crop, building | Search (top bar or bottom bar) > type 2 or more letters > See all | Yes |
| C4 | Report for a period | Reports > period > module > group by > Print, PDF or CSV | Yes |
| C2 | Import from Excel | Import from Excel > template > choose file > check > Import | Yes (checked for personal transactions) |
| C5 | Narrow an overview to one owner | Overview or Reports > Owner list | Only owners you may see are listed | Yes |
| C6 | Check a budget for any month | Budgets > How each budget stands > arrows | | Yes |
| C7 | Lock the phone app, daily reminder | My Profile > This phone | No fingerprint or screen lock set on the phone; notifications not allowed | On a phone |
| C3 | Use Telugu | Language list in the top bar | Yes for menus and main fields |
