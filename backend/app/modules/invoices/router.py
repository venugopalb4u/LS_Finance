from fastapi import APIRouter, HTTPException

from app.core.db import DB, many, one
from app.core.security import VIEW, CurrentUser
from app.records.engine import get_row, resource

router = APIRouter(tags=["invoices"])


@router.get("/receipts/rent/{payment_id}")
def receipt(payment_id: int, db: DB, user: CurrentUser):
    """A receipt in the same shape as an invoice, so the website prints and shares it the same way."""
    user.require("rent.payments")
    p = get_row(db, user, resource("rent.payments"), payment_id)
    if p["is_cancelled"] or p["mode"] == "refund":
        raise HTTPException(409, "There is no receipt for this entry")
    tenant = one(db, "SELECT t.name, t.mobile, b.name AS building, u.unit_no FROM rent.leases l JOIN rent.tenants t ON t.id = l.tenant_id "
                     "JOIN rent.units u ON u.id = l.unit_id JOIN rent.buildings b ON b.id = u.building_id WHERE l.id = %s", (p["lease_id"],))
    inv = one(db, "SELECT invoice_no FROM rent.invoices WHERE id = %s", (p["invoice_id"],)) if p["invoice_id"] else None
    what = f"Payment for {inv['invoice_no']}" if inv else "Advance rent received"
    return {"id": p["id"], "owner_id": p["owner_id"], "invoice_no": f"RCPT-{p['id']:05d}", "invoice_date": p["pay_date"], "due_date": p["pay_date"],
            "party_name": tenant["name"], "party_mobile": tenant["mobile"], "state": "paid", "subtotal": p["amount"], "tax": 0,
            "total": p["amount"], "paid": p["amount"], "balance": 0,
            "owner": one(db, "SELECT full_name, mobile, upi_id FROM core.users WHERE id = %s", (p["owner_id"],)),
            "items": [{"description": f"{what} - {tenant['building']} / {tenant['unit_no']}", "quantity": 1, "rate": p["amount"], "tax_pct": 0, "amount": p["amount"]}],
            "payments": [{"pay_date": p["pay_date"], "amount": p["amount"], "mode": p["mode"], "reference": p["reference"]}]}


@router.get("/invoices/{module}/{invoice_id}")
def invoice_detail(module: str, invoice_id: int, db: DB, user: CurrentUser):
    res = resource(f"{module}.invoices")
    # also reachable from the rent dues and crop sales pages
    source = {"rent": "rent.dues", "farm": "farm.sales"}[module]
    if not (user.level("invoices") >= VIEW and user.has_module(module)) and user.level(source) < VIEW:
        raise HTTPException(403, "You do not have access")
    invoice = get_row(db, user, res, invoice_id)
    owner = one(db, "SELECT full_name, mobile, upi_id FROM core.users WHERE id = %s", (invoice["owner_id"],))
    return {**invoice, "owner": owner,
            "items": many(db, f"SELECT * FROM {module}.invoice_items WHERE invoice_id = %s ORDER BY id", (invoice_id,)),
            "payments": many(db, f"SELECT pay_date, amount, mode, reference FROM {module}.payments "
                                 "WHERE invoice_id = %s AND NOT is_cancelled ORDER BY pay_date, id", (invoice_id,))}
