"""Money rules for invoices, payments, advances and rent generation."""
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from app.core.db import insert, many, one, update
from app.core.errors import fail


def money(value) -> Decimal:
    return Decimal(str(value or 0)).quantize(Decimal("0.01"), ROUND_HALF_UP)


def financial_year(day: date) -> str:
    start = day.year if day.month >= 4 else day.year - 1
    return f"{start}-{(start + 1) % 100:02d}"


def next_invoice_no(db, owner_id: int, kind: str, day: date) -> str:
    fy = financial_year(day)
    row = one(db, "INSERT INTO core.number_series (owner_id, kind, fy, last_no) VALUES (%s,%s,%s,1) "
                  "ON CONFLICT (owner_id, kind, fy) DO UPDATE SET last_no = core.number_series.last_no + 1 RETURNING last_no",
              (owner_id, kind, fy))
    return f"{kind}/{fy}/{row['last_no']:04d}"


def set_items(db, schema: str, invoice_id: int, owner_id: int, items: list[dict]):
    db.execute(f"DELETE FROM {schema}.invoice_items WHERE invoice_id = %s", (invoice_id,))
    subtotal = tax = Decimal(0)
    for item in items:
        amount = money(Decimal(str(item["quantity"])) * Decimal(str(item["rate"])))
        pct = Decimal(str(item.get("tax_pct") or 0))
        subtotal += amount
        tax += money(amount * pct / 100)
        insert(db, f"{schema}.invoice_items", {"owner_id": owner_id, "invoice_id": invoice_id, "description": item["description"],
                                               "quantity": item["quantity"], "rate": item["rate"], "tax_pct": pct, "amount": amount})
    update(db, f"{schema}.invoices", invoice_id, {"subtotal": subtotal, "tax": tax, "total": subtotal + tax})
    refresh(db, schema, invoice_id)


def create_invoice(db, schema: str, owner_id: int, day: date, due: date, party: str, mobile: str | None, items, **extra) -> int:
    invoice_id = insert(db, f"{schema}.invoices", {"owner_id": owner_id, "invoice_no": next_invoice_no(db, owner_id, schema.upper(), day),
                                                   "invoice_date": day, "due_date": max(day, due), "party_name": party, "party_mobile": mobile, **extra})
    set_items(db, schema, invoice_id, owner_id, items)
    return invoice_id


def refresh(db, schema: str, invoice_id: int):
    """Paid amount and status always follow the payment rows."""
    db.execute(f"""
        UPDATE {schema}.invoices i SET paid = p.paid,
          status = CASE WHEN i.status = 'cancelled' THEN 'cancelled' WHEN p.paid >= i.total AND i.total > 0 THEN 'paid'
                        WHEN p.paid > 0 THEN 'part_paid' ELSE 'issued' END
          FROM (SELECT COALESCE(sum(amount), 0) AS paid FROM {schema}.payments WHERE invoice_id = %s AND NOT is_cancelled) p
         WHERE i.id = %s""", (invoice_id, invoice_id))


def category_id(db, schema: str, name: str, kind: str) -> int:
    row = one(db, f"SELECT id FROM {schema}.categories WHERE owner_id IS NULL AND name = %s AND kind = %s", (name, kind))
    return row["id"] if row else insert(db, f"{schema}.categories", {"name": name, "kind": kind})


def _rent_income(db, lease_id: int, owner_id: int, day: date, amount: Decimal, payment_id: int):
    info = one(db, "SELECT t.name, l.unit_id, u.building_id FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id "
                   "JOIN rent.units u ON u.id = l.unit_id WHERE l.id = %s", (lease_id,))
    insert(db, "rent.transactions", {"owner_id": owner_id, "txn_date": day, "kind": "income", "amount": amount, "building_id": info["building_id"],
                                     "unit_id": info["unit_id"], "category_id": category_id(db, "rent", "Rent", "income"),
                                     "party": info["name"], "payment_id": payment_id})


def receive_advance(db, lease_id: int, owner_id: int, day: date, amount: Decimal, mode: str, reference: str | None):
    payment_id = insert(db, "rent.payments", {"owner_id": owner_id, "lease_id": lease_id, "pay_date": day, "amount": amount, "mode": mode, "reference": reference})
    insert(db, "rent.advances", {"owner_id": owner_id, "lease_id": lease_id, "entry_date": day, "amount": amount, "payment_id": payment_id})
    _rent_income(db, lease_id, owner_id, day, amount, payment_id)


def pay_invoice(db, schema: str, invoice_id: int, day: date, amount, mode: str, reference: str | None):
    inv = one(db, f"SELECT * FROM {schema}.invoices WHERE id = %s FOR UPDATE", (invoice_id,))
    if inv["status"] == "cancelled":
        fail("amount", "This invoice is cancelled")
    amount, balance = money(amount), inv["total"] - inv["paid"]
    if amount <= 0:
        fail("amount", "Enter an amount above zero")
    if balance <= 0:
        fail("amount", "This invoice is already paid")
    applied = min(amount, balance)
    if schema == "farm":
        if amount > balance:
            fail("amount", f"Only {balance} is due on this invoice")
        payment_id = insert(db, "farm.payments", {"owner_id": inv["owner_id"], "invoice_id": invoice_id, "pay_date": day, "amount": amount, "mode": mode, "reference": reference})
        sale = one(db, "SELECT crop_season_id FROM farm.crop_sales WHERE invoice_id = %s", (invoice_id,))
        insert(db, "farm.transactions", {"owner_id": inv["owner_id"], "txn_date": day, "kind": "income", "amount": amount, "paid_amount": amount,
                                         "crop_season_id": sale["crop_season_id"] if sale else None,
                                         "category_id": category_id(db, "farm", "Crop Sale", "income"), "party": inv["party_name"], "payment_id": payment_id})
    else:
        payment_id = insert(db, "rent.payments", {"owner_id": inv["owner_id"], "lease_id": inv["lease_id"], "invoice_id": invoice_id,
                                                  "pay_date": day, "amount": applied, "mode": mode, "reference": reference})
        _rent_income(db, inv["lease_id"], inv["owner_id"], day, applied, payment_id)
        if amount > applied:                           # extra money is kept as advance
            receive_advance(db, inv["lease_id"], inv["owner_id"], day, amount - applied, mode, reference)
    refresh(db, schema, invoice_id)


def advance_balance(db, lease_id: int) -> Decimal:
    return one(db, "SELECT COALESCE(sum(amount), 0) AS bal FROM rent.advances WHERE lease_id = %s AND NOT is_cancelled", (lease_id,))["bal"]


def apply_advance(db, lease_id: int, invoice_id: int):
    """Adjusts held advance against an invoice. No new income: it was counted when received."""
    inv = one(db, "SELECT * FROM rent.invoices WHERE id = %s FOR UPDATE", (invoice_id,))
    use = min(advance_balance(db, lease_id), inv["total"] - inv["paid"])
    if use <= 0:
        return
    today = date.today()
    payment_id = insert(db, "rent.payments", {"owner_id": inv["owner_id"], "lease_id": lease_id, "invoice_id": invoice_id, "pay_date": today, "amount": use, "mode": "advance"})
    insert(db, "rent.advances", {"owner_id": inv["owner_id"], "lease_id": lease_id, "entry_date": today, "amount": -use, "payment_id": payment_id})
    refresh(db, "rent", invoice_id)


def cancel_payment(db, schema: str, payment_id: int):
    payment = one(db, f"SELECT * FROM {schema}.payments WHERE id = %s FOR UPDATE", (payment_id,))
    db.execute(f"UPDATE {schema}.payments SET is_cancelled = true WHERE id = %s", (payment_id,))
    db.execute(f"UPDATE {schema}.transactions SET is_cancelled = true WHERE payment_id = %s", (payment_id,))
    if schema == "rent":
        db.execute("UPDATE rent.advances SET is_cancelled = true WHERE payment_id = %s", (payment_id,))
        if advance_balance(db, payment["lease_id"]) < 0:
            fail("id", "This advance is already adjusted against rent. Cancel that adjustment first")
    if payment["invoice_id"]:
        refresh(db, schema, payment["invoice_id"])


def cancel_invoice(db, schema: str, invoice_id: int):
    cash = one(db, f"SELECT count(*) AS n FROM {schema}.payments WHERE invoice_id = %s AND NOT is_cancelled AND mode <> 'advance'", (invoice_id,))
    if cash["n"]:
        fail("id", "Payments are recorded on this invoice. Cancel them first")
    for p in many(db, f"SELECT id FROM {schema}.payments WHERE invoice_id = %s AND NOT is_cancelled", (invoice_id,)):
        cancel_payment(db, schema, p["id"])
    db.execute(f"UPDATE {schema}.invoices SET status = 'cancelled' WHERE id = %s", (invoice_id,))
    if schema == "rent":
        db.execute("DELETE FROM rent.rent_charges WHERE invoice_id = %s", (invoice_id,))   # the month can be billed again
    else:
        db.execute("UPDATE farm.crop_sales SET invoice_id = NULL WHERE invoice_id = %s", (invoice_id,))


# ---------------- Rent generation ----------------

def rent_for(lease: dict, period_start: date) -> Decimal:
    start = lease["start_date"]
    years = period_start.year - start.year - ((period_start.month, 1) < (start.month, 1))
    factor = (1 + Decimal(lease["increase_pct"]) / 100) ** max(years, 0)
    return money(Decimal(lease["rent"]) * factor)


def charge_items(charge: dict, days: tuple[int, int] | None = None) -> list[dict]:
    """Invoice lines of a month's charge. For part of a month, `days` = (days occupied, days in month) is shown on rent and maintenance."""
    month = date.fromisoformat(charge["period"] + "-01").strftime("%b %Y")
    note = f" ({days[0]} of {days[1]} days)" if days else ""
    parts = (("rent", "Rent"), ("maintenance", "Maintenance"), ("electricity", "Electricity"), ("water", "Water"), ("other", "Other charges"))
    return [{"description": f"{label} - {month}" + (note if key in ("rent", "maintenance") else ""), "quantity": 1, "rate": charge[key]}
            for key, label in parts if charge[key] and charge[key] > 0]


def bill_month(db, lease: dict, start: date, first: date, last: date) -> int:
    """Bills one month of a lease. `first` to `last` are the days the tenant has the flat in that month; a part month is charged by the day."""
    nxt = date(start.year + start.month // 12, start.month % 12 + 1, 1)
    total = (nxt - start).days
    days = (last - first).days + 1
    factor = Decimal(days) / Decimal(total)
    partial = days < total
    charge = {"owner_id": lease["owner_id"], "lease_id": lease["id"], "period": start.strftime("%Y-%m"),
              "rent": money(rent_for(lease, start) * factor) if partial else rent_for(lease, start),
              "maintenance": money(Decimal(lease["maintenance"]) * factor) if partial else lease["maintenance"],
              "electricity": 0, "water": 0, "other": 0, "due_date": start.replace(day=lease["due_day"])}
    invoice_id = create_invoice(db, "rent", lease["owner_id"], min(date.today(), charge["due_date"]), charge["due_date"],
                                lease["tenant"], lease["mobile"], charge_items(charge, (days, total) if partial else None), lease_id=lease["id"])
    insert(db, "rent.rent_charges", {**charge, "invoice_id": invoice_id})
    apply_advance(db, lease["id"], invoice_id)
    return invoice_id


def bill_final_days(db, lease_id: int, move_out: date) -> bool:
    """At move out: bills the days of the last month up to the move-out date, unless that month is already billed."""
    lease = one(db, "SELECT l.*, t.name AS tenant, t.mobile FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id WHERE l.id = %s", (lease_id,))
    month = move_out.replace(day=1)
    if move_out < lease["start_date"] or one(db, "SELECT 1 FROM rent.rent_charges WHERE lease_id = %s AND period = %s", (lease_id, month.strftime("%Y-%m"))):
        return False
    bill_month(db, lease, month, max(lease["start_date"], month), move_out)
    return True


def generate_dues(db, owners: list[int] | None, period: str) -> dict:
    start = date.fromisoformat(period + "-01")
    nxt = date(start.year + start.month // 12, start.month % 12 + 1, 1)
    leases = many(db, "SELECT l.*, t.name AS tenant, t.mobile FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id "
                      "WHERE l.status = 'active' AND l.start_date < %s AND (l.end_date IS NULL OR l.end_date >= %s) "
                      "AND (%s::bigint[] IS NULL OR l.owner_id = ANY(%s)) ORDER BY l.id FOR UPDATE OF l", (nxt, start, owners, owners))
    created = skipped = 0
    for lease in leases:
        if one(db, "SELECT 1 FROM rent.rent_charges WHERE lease_id = %s AND period = %s", (lease["id"], period)):
            skipped += 1
            continue
        # a lease that starts or ends part-way through the month is charged for its days only
        bill_month(db, lease, start, max(lease["start_date"], start), min(lease["end_date"] or nxt - timedelta(days=1), nxt - timedelta(days=1)))
        created += 1
    return {"created": created, "skipped": skipped}


def refund_advance(db, lease_id: int, owner_id: int, day: date, amount: Decimal):
    """Gives back unused advance. It was counted as income when received, so the refund is an expense."""
    payment_id = insert(db, "rent.payments", {"owner_id": owner_id, "lease_id": lease_id, "pay_date": day, "amount": amount, "mode": "refund"})
    insert(db, "rent.advances", {"owner_id": owner_id, "lease_id": lease_id, "entry_date": day, "amount": -amount, "payment_id": payment_id})
    info = one(db, "SELECT t.name, l.unit_id, u.building_id FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id "
                   "JOIN rent.units u ON u.id = l.unit_id WHERE l.id = %s", (lease_id,))
    insert(db, "rent.transactions", {"owner_id": owner_id, "txn_date": day, "kind": "expense", "amount": amount, "building_id": info["building_id"],
                                     "unit_id": info["unit_id"], "category_id": category_id(db, "rent", "Advance Refund", "expense"),
                                     "party": info["name"], "payment_id": payment_id})


def apply_deposit(db, lease_id: int, day: date, amount: Decimal, deposit_entry_id: int):
    """Settles unpaid invoices, oldest first, from a deposit deduction. The deduction itself is the income."""
    for inv in many(db, "SELECT * FROM rent.invoices WHERE lease_id = %s AND status IN ('issued','part_paid') ORDER BY due_date, id FOR UPDATE", (lease_id,)):
        use = min(amount, inv["total"] - inv["paid"])
        if use <= 0:
            continue
        insert(db, "rent.payments", {"owner_id": inv["owner_id"], "lease_id": lease_id, "invoice_id": inv["id"], "pay_date": day,
                                     "amount": use, "mode": "deposit", "deposit_entry_id": deposit_entry_id})
        refresh(db, "rent", inv["id"])
        amount -= use
        if amount <= 0:
            break
