"""Rules used by more than one module: money entries, loans, repeating entries and invoices."""
from decimal import Decimal

from app.core.db import insert, one, update
from app.core.errors import fail
from app.modules.invoices import billing
from app.records.engine import create_record
from app.records.hooks import action, guard_system_row, on
from app.records.registry import BY_KEY

MODULES = ("personal", "farm", "rent")
TRANSACTIONS = tuple(f"{m}.transactions" for m in MODULES)
RECURRING = ("personal.recurring", "rent.recurring")
LOANS = ("personal.loans", "farm.loans")
REPAYMENTS = ("personal.loan_payments", "farm.loan_payments")


@on("before_save", *TRANSACTIONS, *RECURRING)
def category_matches_type(db, res, data, old, row):
    if row.get("category_id"):
        cat = one(db, f"SELECT kind FROM {res.schema}.categories WHERE id = %s", (row["category_id"],))
        if cat["kind"] != row["kind"]:
            fail("category_id", f"Choose an {row['kind']} category")


@on("before_remove", *TRANSACTIONS)
def keep_system_rows(db, res, old):
    guard_system_row(old)


@on("before_save", *LOANS)
def amount_covers_repayments(db, res, data, old, row):
    if old:
        paid = one(db, f"SELECT COALESCE(sum(principal), 0) AS p FROM {res.schema}.loan_payments WHERE loan_id = %s AND NOT is_cancelled", (old["id"],))["p"]
        if Decimal(row["principal"]) < paid:
            fail("principal", f"{paid} is already repaid")


@on("before_save", *REPAYMENTS)
def check_repayment(db, res, data, old, row):
    loan = one(db, f"SELECT * FROM {res.schema}.loans WHERE id = %s FOR UPDATE", (row["loan_id"],))
    principal, interest = Decimal(row.get("principal") or 0), Decimal(row.get("interest") or 0)
    if principal + interest <= 0:
        fail("principal", "Enter principal or interest")
    paid = one(db, f"SELECT COALESCE(sum(principal), 0) AS p FROM {res.schema}.loan_payments WHERE loan_id = %s AND NOT is_cancelled", (loan["id"],))["p"]
    if principal > loan["principal"] - paid:
        fail("principal", f"Only {loan['principal'] - paid} is still due")


@on("after_create", *REPAYMENTS)
def record_interest(db, res, row):
    if row["interest"] <= 0:
        return
    loan = one(db, f"SELECT party, direction FROM {res.schema}.loans WHERE id = %s", (row["loan_id"],))
    kind = "expense" if loan["direction"] == "borrowed" else "income"
    name = "Loan Interest" if kind == "expense" else ("Interest" if res.schema == "personal" else "Other Income")
    values = {"owner_id": row["owner_id"], "txn_date": row["pay_date"], "kind": kind, "amount": row["interest"], "party": loan["party"],
              "category_id": billing.category_id(db, res.schema, name, kind), "loan_payment_id": row["id"]}
    values.update({"account_id": row["account_id"]} if res.schema == "personal" else {"paid_amount": row["interest"]})
    insert(db, f"{res.schema}.transactions", values)


@on("before_remove", *REPAYMENTS)
def cancel_interest(db, res, old):
    db.execute(f"UPDATE {res.schema}.transactions SET is_cancelled = true WHERE loan_payment_id = %s", (old["id"],))


@on("before_remove", *LOANS)
def loan_has_no_repayments(db, res, old):
    if one(db, f"SELECT 1 FROM {res.schema}.loan_payments WHERE loan_id = %s AND NOT is_cancelled", (old["id"],)):
        fail("id", "Cancel the repayments of this loan first")


def confirm_recurring(db, user, res, row, data) -> str:
    values = {"txn_date": data["txn_date"].isoformat(), "kind": row["kind"], "amount": data["amount"], "category_id": row["category_id"],
              "party": row["name"], "owner_id": row["owner_id"]}
    link = "account_id" if res.module == "personal" else "building_id"
    values[link] = row[link]
    create_record(db, user, BY_KEY[f"{res.module}.transactions"], values)
    update(db, res.table, row["id"], {"last_confirmed": data["txn_date"].strftime("%Y-%m")})
    return "Entry recorded"


def pay(db, user, res, row, data) -> str:
    invoice_id = row["id"] if res.table.endswith(".invoices") else row["invoice_id"]
    billing.pay_invoice(db, res.module, invoice_id, data["pay_date"], data["amount"], data["mode"], data["reference"])
    return "Payment recorded"


def cancel_invoice(db, user, res, row, data) -> str:
    billing.cancel_invoice(db, res.schema, row["id"])
    return "Invoice cancelled"


for key in RECURRING:
    action(key, "confirm")(confirm_recurring)
for key in ("farm.invoices", "rent.invoices"):
    action(key, "pay")(pay)
    action(key, "cancel")(cancel_invoice)
action("rent.rent_charges", "pay")(pay)
