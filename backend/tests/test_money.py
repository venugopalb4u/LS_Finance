from datetime import date
from io import BytesIO

from openpyxl import Workbook, load_workbook

TODAY = date.today().isoformat()
MONTH = date.today().strftime("%Y-%m")


def category(api, module, name):
    return next(c["id"] for c in api.get(f"/lookup/{module}.categories") if c["label"] == name)


def by_id(api, key, row_id):
    return api.get(f"/records/{key}/{row_id}")


def dec(v):
    return float(v)


def test_personal_balances_transfers_and_loans(person):
    bank = person.add("personal.accounts", name="Bank", kind="bank", opening_balance=1000)["id"]
    cash = person.add("personal.accounts", name="Cash", opening_balance=0)["id"]
    food = category(person, "personal", "Food and Groceries")
    salary = category(person, "personal", "Salary")
    person.add("personal.transactions", kind="income", amount=5000, account_id=bank, category_id=salary)
    person.add("personal.transactions", kind="expense", amount=200, account_id=bank, category_id=food)
    person.add("personal.transactions", status=422, kind="expense", amount=1, account_id=bank, category_id=salary)
    person.add("personal.transfers", from_account_id=bank, to_account_id=cash, amount=500)
    person.add("personal.transfers", status=422, from_account_id=bank, to_account_id=bank, amount=1)
    loan = person.add("personal.loans", party="Friend", principal=2000, account_id=cash)["id"]
    person.add("personal.loan_payments", loan_id=loan, principal=300, interest=50, account_id=cash)
    person.add("personal.loan_payments", status=422, loan_id=loan, principal=9999, account_id=cash)
    person.add("personal.loan_payments", status=422, loan_id=loan, principal=10)          # which account paid?

    assert dec(by_id(person, "personal.accounts", bank)["balance"]) == 5300      # 1000 + 5000 - 200 - 500
    assert dec(by_id(person, "personal.accounts", cash)["balance"]) == 2150      # 500 + 2000 - 350
    assert dec(by_id(person, "personal.loans", loan)["outstanding"]) == 1700
    listing = person.get("/records/personal.transactions")
    assert dec(listing["split"]["income"]) == 5000 and dec(listing["split"]["expense"]) == 250   # loan and transfer are neither
    person.add("personal.budgets", category_id=food, monthly_limit=210)
    assert any("Budget" in a["text"] for a in person.get("/attention"))
    interest = next(r for r in listing["rows"] if r["loan_payment_id"])
    person.delete(f"/records/personal.transactions/{interest['id']}", status=422)


def test_period_filter_includes_both_ends(person):
    account = person.rows("personal.accounts")[0]["id"]
    other = category(person, "personal", "Other Expense")
    for day in ("2025-03-31", "2025-04-01", "2025-06-30", "2025-07-01"):
        person.add("personal.transactions", txn_date=day, amount=10, account_id=account, category_id=other)
    rows = person.rows("personal.transactions", **{"from": "2025-04-01", "to": "2025-06-30"})
    assert sorted(r["txn_date"] for r in rows) == ["2025-04-01", "2025-06-30"]


def test_recurring_entry_confirms_once(person):
    account = person.rows("personal.accounts")[0]["id"]
    entry = person.add("personal.recurring", name="Internet", amount=700, account_id=account,
                       category_id=category(person, "personal", "Utilities"), day_of_month=1)["id"]
    person.post(f"/actions/personal.recurring/{entry}/confirm", {"amount": 700})
    person.post(f"/actions/personal.recurring/{entry}/confirm", {"amount": 700}, status=409)


def test_farm_credit_sale_invoice_and_report(farmer):
    farm = farmer.add("farm.farms", name="River farm", acres=4)["id"]
    field = farmer.add("farm.fields", farm_id=farm, name="East", acres=2)["id"]
    paddy = next(c["id"] for c in farmer.get("/lookup/farm.crops") if c["label"] == "Paddy")
    season = farmer.add("farm.seasons", field_id=field, crop_id=paddy, season="kharif", acres=2)["id"]
    seed = farmer.add("farm.transactions", amount=1000, crop_season_id=season, category_id=category(farmer, "farm", "Seed"), on_credit=True)["id"]
    assert dec(by_id(farmer, "farm.transactions", seed)["owed"]) == 1000
    farmer.post(f"/actions/farm.transactions/{seed}/pay_credit", {"amount": 400})
    farmer.post(f"/actions/farm.transactions/{seed}/pay_credit", {"amount": 700}, status=422)
    farmer.add("farm.harvests", crop_season_id=season, quantity=50)
    sale = farmer.add("farm.sales", crop_season_id=season, buyer="Mill Traders", quantity=40, rate=2200)
    assert dec(sale["amount"]) == 88000
    farmer.post(f"/actions/farm.sales/{sale['id']}/invoice", {"tax_pct": 0})
    invoice = farmer.rows("farm.invoices")[0]
    assert invoice["invoice_no"].startswith("FARM/") and invoice["invoice_no"].endswith("0001")
    farmer.post(f"/actions/farm.invoices/{invoice['id']}/pay", {"amount": 90000, "mode": "cash"}, status=422)
    farmer.post(f"/actions/farm.invoices/{invoice['id']}/pay", {"amount": 50000, "mode": "cash"})
    assert farmer.rows("farm.invoices")[0]["status"] == "part_paid"
    farmer.post(f"/actions/farm.invoices/{invoice['id']}/cancel", status=409)
    report = farmer.get(f"/crop-report/{season}")
    assert dec(report["profit"]) == 87000 and dec(report["per_acre"]["profit"]) == 43500
    farmer.post(f"/actions/farm.seasons/{season}/close")
    farmer.add("farm.harvests", status=422, crop_season_id=season, quantity=1)
    assert farmer.get("/search", params={"q": "paddy"})


def test_rent_cycle(manager):
    building = manager.add("rent.buildings", name="Sai Residency")["id"]
    flat = manager.add("rent.units", building_id=building, unit_no="201")["id"]
    tenant = manager.add("rent.tenants", name="Anil Kumar", mobile="9876543210")["id"]
    lease = manager.add("rent.leases", unit_id=flat, tenant_id=tenant, start_date="2025-01-01", rent=10000, maintenance=500, increase_pct=10)["id"]
    assert manager.get(f"/records/rent.units/{flat}")["status"] == "occupied"
    manager.add("rent.leases", status=422, unit_id=flat, tenant_id=tenant, rent=1)

    # advance first, then dues: adjusted without counting income again
    manager.post(f"/actions/rent.leases/{lease}/advance", {"amount": 3000, "mode": "upi"})
    assert "1 dues created" in manager.post("/actions/rent.rent_charges/generate", {"period": MONTH})["message"]
    assert "0 dues created, 1" in manager.post("/actions/rent.rent_charges/generate", {"period": MONTH})["message"]
    charge = manager.rows("rent.rent_charges")[0]
    years = date.today().year - 2025
    assert dec(charge["rent"]) == round(10000 * 1.1 ** years, 2)
    total = dec(charge["rent"]) + 500
    assert dec(charge["balance"]) == total - 3000

    manager.post(f"/actions/rent.rent_charges/{charge['id']}/utilities", {"electricity": 100})                # allowed when part paid
    assert dec(manager.rows("rent.rent_charges")[0]["balance"]) == total + 100 - 3000
    total += 100
    manager.post(f"/actions/rent.rent_charges/{charge['id']}/pay", {"amount": total, "mode": "cash"})          # 3000 too much
    assert manager.rows("rent.rent_charges")[0]["state"] == "paid"
    assert dec(manager.get(f"/records/rent.leases/{lease}")["advance"]) == 3000
    income = manager.get("/records/rent.transactions", params={"f_kind": "income"})
    assert dec(income["split"]["income"]) == total + 3000                       # exactly the cash received

    # a deposit is not income until deducted
    manager.add("rent.deposits", lease_id=lease, kind="received", amount=20000)
    manager.add("rent.deposits", status=422, lease_id=lease, kind="refunded", amount=30000)
    manager.add("rent.deposits", lease_id=lease, kind="deducted", amount=1500)
    income = manager.get("/records/rent.transactions", params={"f_kind": "income"})
    assert dec(income["split"]["income"]) == total + 3000 + 1500

    manager.post(f"/actions/rent.leases/{lease}/move_out", {})
    assert manager.get(f"/records/rent.units/{flat}")["status"] == "vacant"
    found = manager.get("/search", params={"q": "sai resid"})
    assert {"rent.buildings", "rent.leases"} <= {g["key"] for g in found}


def test_cancel_invoice_allows_billing_again(manager):
    flat = manager.add("rent.units", building_id=manager.rows("rent.buildings")[0]["id"], unit_no="202")["id"]
    tenant = manager.add("rent.tenants", name="Bhanu", mobile="9876500000")["id"]
    manager.add("rent.leases", unit_id=flat, tenant_id=tenant, rent=8000)
    manager.post("/actions/rent.rent_charges/generate", {"period": MONTH})
    invoice = next(i for i in manager.rows("rent.invoices") if i["party_name"] == "Bhanu")
    manager.post(f"/actions/rent.invoices/{invoice['id']}/cancel")
    assert "1 dues created" in manager.post("/actions/rent.rent_charges/generate", {"period": MONTH})["message"]
    detail = manager.get(f"/invoices/rent/{invoice['id']}")
    assert detail["status"] == "cancelled" and detail["items"]


def test_dashboards_reports_and_steps(admin, manager, farmer, person):
    q = f"start={date.today().year - 2}-01-01&end={TODAY}&pstart=2000-01-01&pend=2000-12-31"
    for api, module in ((person, "personal"), (farmer, "farm"), (manager, "rent"), (admin, "home")):
        assert api.get(f"/dashboard/{module}?{q}")["kpis"]
    person.get(f"/dashboard/rent?{q}", status=403)
    for group in ("category", "month", "party", "crop", "building"):
        admin.get(f"/reports?start=2025-01-01&end={TODAY}&group={group}")
    assert manager.get("/steps/rent")
    assert person.get("/steps/rent") == []


def test_attachment_and_excel_import(manager):
    txn = manager.add("rent.transactions", amount=250, category_id=category(manager, "rent", "Repairs"))["id"]
    file_id = manager.post(f"/attachments/rent.transactions/{txn}", files={"file": ("bill.png", b"\x89PNG123", "image/png")}, status=201)["id"]
    assert manager.get(f"/attachments/rent.transactions/{txn}/{file_id}") == b"\x89PNG123"
    manager.post(f"/attachments/rent.transactions/{txn}", files={"file": ("a.html", b"<script>", "text/html")}, status=415)

    template = load_workbook(BytesIO(manager.get("/import/rent.tenants/template")))
    assert template.active.cell(1, 1).value == "Tenant name *"

    def book(rows):
        wb = Workbook()
        for row in [["Tenant name", "Mobile"], *rows]:
            wb.active.append(row)
        out = BytesIO()
        wb.save(out)
        return {"file": ("t.xlsx", out.getvalue(), "application/octet-stream")}

    before = len(manager.rows("rent.tenants", size=100))
    preview = manager.post("/import/rent.tenants", files=book([["Good One", "9000000001"], ["Bad", "12"]]))
    assert preview["ok_rows"] == 1 and preview["errors"][0]["row"] == 3
    manager.post("/import/rent.tenants?commit=true", files=book([["Good One", "9000000001"], ["Bad", "12"]]), status=422)
    assert len(manager.rows("rent.tenants", size=100)) == before                 # all or nothing
    manager.post("/import/rent.tenants?commit=true", files=book([["Good One", "9000000001"]]), status=200)
    assert len(manager.rows("rent.tenants", size=100)) == before + 1


def test_back_dated_entries_do_not_change_an_opening_balance(person):
    account = person.add("personal.accounts", name="Old bank", opening_balance=100, opening_date="2026-01-01")["id"]
    other = category(person, "personal", "Other Expense")
    person.add("personal.transactions", txn_date="2025-12-31", amount=40, account_id=account, category_id=other)
    person.add("personal.transactions", txn_date="2026-01-01", amount=10, account_id=account, category_id=other)
    assert dec(by_id(person, "personal.accounts", account)["balance"]) == 90


def test_totals_are_not_mixed_and_names_sort(person):
    listing = person.get("/records/personal.transactions")
    assert "amount" not in listing["totals"] and set(listing["split"]) == {"income", "expense"}
    assert dec(listing["split"]["income"]) == 5000
    names = [r["category_id_label"] for r in person.rows("personal.transactions", sort="category_id", dir="asc", size=100)]
    assert names == sorted(names)
    assert set(person.get("/records/personal.loans")["split"]) == {"borrowed"}


def test_budget_and_loan_rules(person):
    person.add("personal.budgets", status=422, category_id=category(person, "personal", "Salary"), monthly_limit=5)
    loan = person.rows("personal.loans")[0]
    person.put(f"/records/personal.loans/{loan['id']}", {"principal": 100}, status=422)


def test_import_transactions_with_numbers_and_dates(person):
    wb = Workbook()
    wb.active.append(["Date", "Type", "Amount", "Account", "Category", "Paid to / received from"])
    wb.active.append([date.today(), "Expense", 12.0, "Cash", "Medical", 9000000001.0])
    out = BytesIO()
    wb.save(out)
    result = person.post("/import/personal.transactions?commit=true", files={"file": ("t.xlsx", out.getvalue(), "x")}, status=200)
    assert result["ok_rows"] == 1
    assert person.rows("personal.transactions", q="9000000001")[0]["party"] == "9000000001"

    wb = Workbook()
    wb.active.append(["Type", "Amount", "Account", "Category"])
    out = BytesIO()
    wb.active.append(["Expense", 1, "Cash", "Medical"])
    wb.save(out)
    person.post("/import/personal.transactions", files={"file": ("t.xlsx", out.getvalue(), "x")}, status=422)   # no Date column


def test_farm_cash_sale_rules_and_comparison(farmer, manager):
    farm = farmer.add("farm.farms", name="Hill farm", acres=3)["id"]
    field = farmer.add("farm.fields", farm_id=farm, name="West", acres=3)["id"]
    chilli = next(c["id"] for c in farmer.get("/lookup/farm.crops") if c["label"] == "Chilli")
    farmer.add("farm.seasons", status=422, field_id=field, crop_id=chilli, season="rabi", acres=4)
    season = farmer.add("farm.seasons", field_id=field, crop_id=chilli, season="rabi", acres=2, sow_date="2026-01-10")["id"]
    farmer.add("farm.harvests", status=422, crop_season_id=season, quantity=5, harvest_date="2026-01-01")
    farmer.add("farm.harvests", crop_season_id=season, quantity=500, unit="kg")
    sale = farmer.add("farm.sales", crop_season_id=season, buyer="Market Yard", quantity=5, rate=9000)["id"]
    farmer.post(f"/actions/farm.sales/{sale}/cash", {"mode": "cash"})
    farmer.post(f"/actions/farm.sales/{sale}/cash", {"mode": "cash"}, status=409)
    invoice = next(i for i in farmer.rows("farm.invoices") if i["party_name"] == "Market Yard")
    assert invoice["status"] == "paid" and dec(invoice["total"]) == 45000
    income = farmer.get("/records/farm.transactions", params={"q": "Market Yard"})
    assert dec(income["split"]["income"]) == 45000
    manager.get(f"/invoices/farm/{invoice['id']}", status=403)
    row = next(r for r in farmer.get("/crop-compare") if r["id"] == season)
    assert dec(row["profit"]) == 45000 and dec(row["yield_acre"]) == 2.5

    before = dec(farmer.get("/records/farm.invoices")["totals"]["total"])
    second = farmer.add("farm.sales", crop_season_id=season, buyer="Cancelled Buyer", quantity=1, rate=100)["id"]
    farmer.post(f"/actions/farm.sales/{second}/invoice", {})
    cancelled = next(i for i in farmer.rows("farm.invoices") if i["party_name"] == "Cancelled Buyer")
    farmer.post(f"/actions/farm.invoices/{cancelled['id']}/cancel")
    assert dec(farmer.get("/records/farm.invoices")["totals"]["total"]) == before


def test_move_out_settles_deposit_dues_and_advance(manager, farmer):
    building = manager.add("rent.buildings", name="Lake View")["id"]
    flat = manager.add("rent.units", building_id=building, unit_no="1")["id"]
    tenant = manager.add("rent.tenants", name="Moving Out", mobile="9111111111")["id"]
    lease = manager.add("rent.leases", unit_id=flat, tenant_id=tenant, rent=10000, start_date="2026-01-01")["id"]
    manager.add("rent.deposits", lease_id=lease, kind="received", amount=30000)
    manager.post(f"/actions/rent.leases/{lease}/opening_dues", {"amount": 4000})
    manager.post(f"/actions/rent.leases/{lease}/advance", {"amount": 2000, "mode": "cash"})
    row = manager.get(f"/records/rent.leases/{lease}")
    assert (dec(row["deposit"]), dec(row["dues"]), dec(row["advance"])) == (30000, 4000, 2000)

    manager.post(f"/actions/rent.leases/{lease}/move_out", {"refund_deposit": 40000}, status=422)
    manager.post(f"/actions/rent.leases/{lease}/move_out", {"use_for_dues": 4000, "deduct": 1000, "refund_deposit": 25000, "refund_advance": 2000})
    row = manager.get(f"/records/rent.leases/{lease}")
    assert row["status"] == "ended" and (dec(row["deposit"]), dec(row["dues"]), dec(row["advance"])) == (0, 0, 0)
    assert manager.get(f"/records/rent.units/{flat}")["status"] == "vacant"
    money = manager.get("/records/rent.transactions", params={"q": "Moving Out"})["split"]
    assert dec(money["income"]) == 2000 + 4000 + 1000 and dec(money["expense"]) == 2000   # each rupee once

    payments = manager.get("/records/rent.payments", params={"size": 100})
    from_deposit = next(p for p in payments["rows"] if p["mode"] == "deposit" and p["lease_id"] == lease)
    manager.delete(f"/records/rent.payments/{from_deposit['id']}", status=422)
    assert "amount" not in payments["totals"] and "deposit" in payments["split"]

    # cancelling the deduction makes the rent unpaid again
    entry = next(d for d in manager.rows("rent.deposits", f_lease_id=lease) if d["note"] == "Used for unpaid rent")
    manager.delete(f"/records/rent.deposits/{entry['id']}")
    assert dec(manager.get(f"/records/rent.leases/{lease}")["dues"]) == 4000

    advance = next(p for p in manager.rows("rent.payments", size=100) if p["lease_id"] == lease and p["mode"] == "cash")
    receipt = manager.get(f"/receipts/rent/{advance['id']}")
    assert receipt["invoice_no"].startswith("RCPT-") and "Advance" in receipt["items"][0]["description"]
    farmer.get(f"/receipts/rent/{advance['id']}", status=403)


def test_search_reports_and_home_follow_permissions(admin, manager, farmer, person, nobody):
    groups = manager.get("/search", params={"q": "lake view"})
    assert {"rent.buildings", "rent.units", "rent.leases"} <= {g["key"] for g in groups}
    assert all(g["module"] == "rent" for g in groups)
    amount = next(p for g in groups if g["key"] == "rent.leases" for p in g["rows"][0]["parts"] if p["type"] == "money")
    assert dec(amount["value"]) == 10000
    assert farmer.get("/search", params={"q": "lake view"}) == []
    assert manager.get("/search", params={"q": "%%"}) == []              # wildcards are plain text

    window = f"start=2025-01-01&end={TODAY}"
    by_building = {r["name"]: r for r in manager.get(f"/reports?{window}&group=building")}
    assert by_building["Lake View"]["income"] > 0
    assert manager.get(f"/reports?{window}&group=crop") == []
    assert farmer.get(f"/reports?{window}&group=building") == []
    assert manager.get(f"/reports?{window}&group=category&module=farm") == []
    nobody.get(f"/reports?{window}", status=403)

    q = f"{window}&pstart=2024-01-01&pend=2024-12-31"
    assert nobody.get(f"/dashboard/home?{q}") == {"kpis": [], "charts": []}
    assert [k["label"] for k in person.get(f"/dashboard/home?{q}")["kpis"]] == ["Income", "Expense", "Net"]
    assert len(admin.get(f"/dashboard/home?{q}")["kpis"]) == 4
