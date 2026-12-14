"""Rent rules and buttons: leases, dues, advances, deposits."""
from datetime import date
from decimal import Decimal

from app.core.db import insert, many, one, update
from app.core.errors import fail
from app.core.security import EDIT
from app.modules.invoices import billing
from app.records.engine import get_row
from app.records.hooks import action, on

HELD = ("SELECT COALESCE(sum(CASE WHEN kind = 'received' THEN amount ELSE -amount END), 0) AS h "
        "FROM rent.deposit_entries WHERE lease_id = %s AND NOT is_cancelled")


@on("before_save", "rent.transactions")
def building_follows_flat(db, res, data, old, row):
    if row.get("unit_id"):
        data["building_id"] = one(db, "SELECT building_id FROM rent.units WHERE id = %s", (row["unit_id"],))["building_id"]


@on("before_save", "rent.leases")
def check_lease(db, res, data, old, row):
    if old:
        if row["unit_id"] != old["unit_id"] or row["tenant_id"] != old["tenant_id"]:
            fail("unit_id", "Flat and tenant cannot be changed. Use Move out and create a new lease")
    elif one(db, "SELECT status FROM rent.units WHERE id = %s FOR UPDATE", (row["unit_id"],))["status"] != "vacant":
        fail("unit_id", "This flat is already occupied")
    if row.get("end_date") and str(row["end_date"]) < str(row["start_date"]):
        fail("end_date", "End date is before the start date")


@on("after_create", "rent.leases")
def occupy_flat(db, res, row):
    update(db, "rent.units", row["unit_id"], {"status": "occupied"})


@on("after_remove", "rent.leases")
def free_flat(db, res, old):
    if old["status"] == "active":
        update(db, "rent.units", old["unit_id"], {"status": "vacant"})


@on("before_save", "rent.deposits")
def deposit_within_held(db, res, data, old, row):
    held = one(db, HELD, (row["lease_id"],))["h"]
    if row["kind"] != "received" and Decimal(row["amount"]) > held:
        fail("amount", f"Only {held} is held as deposit")


@on("after_create", "rent.deposits")
def deduction_is_income(db, res, row):
    if row["kind"] != "deducted":
        return
    info = one(db, "SELECT t.name, l.unit_id, u.building_id FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id "
                   "JOIN rent.units u ON u.id = l.unit_id WHERE l.id = %s", (row["lease_id"],))
    insert(db, "rent.transactions", {"owner_id": row["owner_id"], "txn_date": row["entry_date"], "kind": "income", "amount": row["amount"],
                                     "unit_id": info["unit_id"], "building_id": info["building_id"], "party": info["name"],
                                     "category_id": billing.category_id(db, "rent", "Deposit Deduction", "income"), "deposit_entry_id": row["id"]})


@on("before_remove", "rent.deposits")
def cancel_deposit(db, res, old):
    db.execute("UPDATE rent.transactions SET is_cancelled = true WHERE deposit_entry_id = %s", (old["id"],))
    for payment in many(db, "SELECT id FROM rent.payments WHERE deposit_entry_id = %s AND NOT is_cancelled", (old["id"],)):
        billing.cancel_payment(db, "rent", payment["id"])
    if old["kind"] == "received" and one(db, HELD + " AND id <> %s", (old["lease_id"], old["id"]))["h"] < 0:
        fail("id", "This deposit has already been refunded or deducted")


@on("before_remove", "rent.payments")
def cancel_payment(db, res, old):
    if old["deposit_entry_id"]:
        fail("id", "This came from the deposit. Cancel the entry on the Deposits page instead")
    billing.cancel_payment(db, "rent", old["id"])


@action("rent.rent_charges", "generate")
def generate(db, user, res, row, data):
    result = billing.generate_dues(db, user.owners("rent", write=True), data["period"])
    return f"{result['created']} dues created, {result['skipped']} already existed"


@action("rent.rent_charges", "utilities")
def utilities(db, user, res, row, data):
    values = {k: data[k] or 0 for k in ("electricity", "water", "other")}
    update(db, "rent.rent_charges", row["id"], values)
    billing.set_items(db, "rent", row["invoice_id"], row["owner_id"], billing.charge_items({**row, **values}))
    if one(db, "SELECT total < paid AS over FROM rent.invoices WHERE id = %s", (row["invoice_id"],))["over"]:
        fail("electricity", "The total cannot be less than the amount already paid")
    billing.apply_advance(db, row["lease_id"], row["invoice_id"])
    return "Charges added to the invoice"


@action("rent.leases", "advance")
def advance(db, user, res, row, data):
    billing.receive_advance(db, row["id"], row["owner_id"], data["pay_date"], data["amount"], data["mode"], data["reference"])
    return "Advance recorded"


@action("rent.leases", "opening_dues")
def other_dues(db, user, res, row, data):
    tenant = one(db, "SELECT name, mobile FROM rent.tenants WHERE id = %s", (row["tenant_id"],))
    billing.create_invoice(db, "rent", row["owner_id"], date.today(), data["due_date"], tenant["name"], tenant["mobile"],
                           [{"description": data["description"] or "Opening dues", "quantity": 1, "rate": data["amount"]}], lease_id=row["id"])
    return "Due added"


@action("rent.leases", "move_out")
def move_out(db, user, res, row, data):
    """Ends the lease and settles the deposit and any unused advance in one go."""
    day = data["end_date"]
    if data.get("bill_final") and day >= row["start_date"]:
        if billing.bill_final_days(db, row["id"], day):
            row = get_row(db, user, res, row["id"])          # dues and advance now include the last month
    use, deduct, refund, advance_back = (data[k] or Decimal(0) for k in ("use_for_dues", "deduct", "refund_deposit", "refund_advance"))
    if day < row["start_date"]:
        fail("end_date", "Move-out date is before the start date")
    if use + deduct + refund > 0:
        user.require("rent.deposits", EDIT)
    if advance_back > 0:
        user.require("rent.payments", EDIT)
    if use + deduct + refund > row["deposit"]:
        fail("refund_deposit", f"Only {row['deposit']} is held as deposit")
    if use > row["dues"]:
        fail("use_for_dues", f"Only {row['dues']} is unpaid")
    if advance_back > row["advance"]:
        fail("refund_advance", f"Only {row['advance']} is held as advance")

    def entry(kind, amount, note):
        return insert(db, "rent.deposit_entries", {"owner_id": row["owner_id"], "lease_id": row["id"], "entry_date": day,
                                                   "kind": kind, "amount": amount, "note": note})

    for amount, note in ((use, "Used for unpaid rent"), (deduct, "Deducted for damages")):
        if amount > 0:
            entry_id = entry("deducted", amount, note)
            deduction_is_income(db, res, one(db, "SELECT * FROM rent.deposit_entries WHERE id = %s", (entry_id,)))
            if note == "Used for unpaid rent":
                billing.apply_deposit(db, row["id"], day, amount, entry_id)
    if refund > 0:
        entry("refunded", refund, "Refunded at move out")
    if advance_back > 0:
        billing.refund_advance(db, row["id"], row["owner_id"], day, advance_back)
    update(db, "rent.leases", row["id"], {"status": "ended", "end_date": day})
    update(db, "rent.units", row["unit_id"], {"status": "vacant"})
    return "Lease ended and the flat is vacant"
