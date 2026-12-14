"""Farm rules and buttons: crop seasons, credit, sales."""
from datetime import date
from decimal import Decimal

from app.core.db import one, update
from app.core.errors import fail
from app.modules.invoices import billing
from app.records.hooks import action, on


@on("before_save", "farm.transactions", "farm.harvests", "farm.sales")
def season_is_open(db, res, data, old, row):
    if row.get("crop_season_id") and one(db, "SELECT status FROM farm.crop_seasons WHERE id = %s", (row["crop_season_id"],))["status"] == "closed":
        fail("crop_season_id", "This crop season is closed")


@on("before_save", "farm.harvests")
def bag_weight(db, res, data, old, row):
    if row.get("unit") == "bag" and not row.get("bag_kg"):
        fail("bag_kg", "Enter the weight of one bag in kg")
    if row.get("unit") != "bag":
        data["bag_kg"] = None


@on("before_save", "farm.transactions")
def credit_amounts(db, res, data, old, row):
    if not row.get("on_credit"):
        data["paid_amount"] = row["amount"]
    elif not old or not old["on_credit"]:
        data["paid_amount"] = 0
    elif old["paid_amount"] > row["amount"]:
        fail("amount", "More than this has already been paid")


@on("before_save", "farm.sales")
def sale_amount(db, res, data, old, row):
    if old and old["invoice_id"]:
        fail("id", "Cancel the invoice before changing this sale")
    data["amount"] = (Decimal(str(row["quantity"])) * Decimal(str(row["rate"]))).quantize(Decimal("0.01"))


@on("before_remove", "farm.sales")
def sale_not_invoiced(db, res, old):
    if old["invoice_id"]:
        fail("id", "Cancel the invoice before cancelling this sale")


@action("farm.seasons", "close")
def close_season(db, user, res, row, data):
    update(db, res.table, row["id"], {"status": "closed", "harvest_date": row["harvest_date"] or date.today()})
    return "Season closed"


@action("farm.transactions", "pay_credit")
def pay_credit(db, user, res, row, data):
    if data["amount"] > row["owed"]:
        fail("amount", f"Only {row['owed']} is due")
    update(db, res.table, row["id"], {"paid_amount": row["paid_amount"] + data["amount"]})
    return "Credit payment recorded"


def _invoice(db, row, due, tax_pct):
    crop = one(db, "SELECT c.name FROM farm.crop_seasons s JOIN farm.crops c ON c.id = s.crop_id WHERE s.id = %s", (row["crop_season_id"],))
    invoice_id = billing.create_invoice(db, "farm", row["owner_id"], row["sale_date"], due, row["buyer"], row["buyer_mobile"],
                                        [{"description": f"{crop['name']} ({row['unit']})", "quantity": row["quantity"], "rate": row["rate"], "tax_pct": tax_pct}])
    update(db, "farm.crop_sales", row["id"], {"invoice_id": invoice_id})
    return invoice_id


@action("farm.sales", "invoice")
def invoice_sale(db, user, res, row, data):
    _invoice(db, row, data["due_date"], data["tax_pct"])
    return "Invoice created. Find it on the Invoices page"


@action("farm.sales", "cash")
def sold_for_cash(db, user, res, row, data):
    invoice_id = _invoice(db, row, row["sale_date"], 0)
    billing.pay_invoice(db, "farm", invoice_id, data["pay_date"], row["amount"], data["mode"], data["reference"])
    return "Sale recorded as paid. The receipt is on the Invoices page"


@on("before_save", "farm.seasons")
def season_fits_field(db, res, data, old, row):
    field = one(db, "SELECT acres FROM farm.fields WHERE id = %s", (row["field_id"],))
    if Decimal(str(row["acres"])) > field["acres"]:
        fail("acres", f"The field has only {field['acres']} acres")
    if row.get("harvest_date") and str(row["harvest_date"]) < str(row["sow_date"]):
        fail("harvest_date", "Harvest date is before sowing")


@on("before_save", "farm.harvests")
def harvest_after_sowing(db, res, data, old, row):
    sown = one(db, "SELECT sow_date FROM farm.crop_seasons WHERE id = %s", (row["crop_season_id"],))["sow_date"]
    if str(row["harvest_date"]) < str(sown):
        fail("harvest_date", f"This crop was sown on {sown:%d %b %Y}")
