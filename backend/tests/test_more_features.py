"""Owner filter, budgets for any month, bag yields, part-month rent and the dealer statement."""
from datetime import date

from tests.test_money import MONTH, TODAY, category, dec


def kpi(dash, label):
    return next(k["value"] for k in dash["kpis"] if k["label"] == label)


def test_owner_filter_narrows_the_overview(admin, farmer, manager):
    farm = farmer.add("farm.farms", name="Filter farm", acres=2)["id"]
    field = farmer.add("farm.fields", farm_id=farm, name="North", acres=2)["id"]
    crop = next(c["id"] for c in farmer.get("/lookup/farm.crops") if c["label"] == "Paddy")
    season = farmer.add("farm.seasons", field_id=field, crop_id=crop, season="kharif", acres=2)["id"]
    farmer.add("farm.transactions", amount=777, crop_season_id=season, category_id=category(farmer, "farm", "Seed"))
    q = {"start": f"{MONTH}-01", "end": TODAY, "pstart": "2000-01-01", "pend": "2000-01-31"}
    everyone = admin.get("/dashboard/farm", params=q)
    only_farmer = admin.get("/dashboard/farm", params={**q, "owner": farmer.id})
    someone_else = admin.get("/dashboard/farm", params={**q, "owner": manager.id})
    assert kpi(only_farmer, "Cost") >= 777 and kpi(only_farmer, "Cost") <= kpi(everyone, "Cost")
    assert kpi(someone_else, "Cost") == 0
    # an owner who may not be seen gives nothing, never someone else's numbers
    assert kpi(farmer.get("/dashboard/farm", params={**q, "owner": manager.id}), "Cost") == 0
    assert admin.get("/reports", params={"start": f"{MONTH}-01", "end": TODAY, "owner": manager.id, "module": "farm"}) == []


def test_budget_status_for_any_month(person):
    medical = category(person, "personal", "Medical")
    bank = person.add("personal.accounts", name="Budget bank", opening_balance=0)["id"]
    person.add("personal.budgets", category_id=medical, monthly_limit=1000)
    person.add("personal.transactions", kind="expense", amount=250, account_id=bank, category_id=medical, txn_date="2026-02-10")
    feb = next(r for r in person.get("/budget-status", params={"month": "2026-02"}) if r["name"] == "Medical")
    assert (feb["limit"], feb["spent"], feb["used_pct"]) == (1000, 250, 25)
    jan = next(r for r in person.get("/budget-status", params={"month": "2026-01"}) if r["name"] == "Medical")
    assert jan["spent"] == 0
    person.get("/budget-status", params={"month": "2026-13"}, status=422)
    # the overview's budget figure follows the chosen period: a quarter has three months of limit
    q = {"start": "2026-01-01", "end": "2026-03-31", "pstart": "2025-10-01", "pend": "2025-12-31"}
    used = kpi(person.get("/dashboard/personal", params=q), "Budget used")
    assert used > 0


def test_harvest_in_bags_counts_towards_yield(farmer):
    farm = farmer.add("farm.farms", name="Bag farm", acres=2)["id"]
    field = farmer.add("farm.fields", farm_id=farm, name="South", acres=2)["id"]
    crop = next(c["id"] for c in farmer.get("/lookup/farm.crops") if c["label"] == "Cotton")
    season = farmer.add("farm.seasons", field_id=field, crop_id=crop, season="kharif", acres=2, sow_date="2026-01-01")["id"]
    farmer.add("farm.harvests", status=422, crop_season_id=season, quantity=40, unit="bag", harvest_date="2026-02-01")      # bag weight missing
    farmer.add("farm.harvests", crop_season_id=season, quantity=40, unit="bag", bag_kg=50, harvest_date="2026-02-01")       # 2000 kg = 20 quintal
    row = next(r for r in farmer.get("/crop-compare") if r["id"] == season)
    assert row["yield_acre"] == 10.0


def test_lease_starting_mid_month_is_billed_by_the_day(manager):
    building = manager.add("rent.buildings", name="Part Month")["id"]
    flat = manager.add("rent.units", building_id=building, unit_no="P1")["id"]
    tenant = manager.add("rent.tenants", name="Mid Month", mobile="9222222222")["id"]
    lease = manager.add("rent.leases", unit_id=flat, tenant_id=tenant, start_date="2026-03-16", rent=3100, maintenance=310)["id"]
    manager.post("/actions/rent.rent_charges/generate", {"period": "2026-03"})
    charge = next(c for c in manager.rows("rent.rent_charges", size=100) if c["lease_id"] == lease)
    assert (dec(charge["rent"]), dec(charge["maintenance"])) == (1600, 160)             # 16 of 31 days
    manager.post("/actions/rent.rent_charges/generate", {"period": "2026-04"})
    april = next(c for c in manager.rows("rent.rent_charges", size=100) if c["lease_id"] == lease and c["period"] == "2026-04")
    assert dec(april["rent"]) == 3100                                                    # a full month again


def test_move_out_can_bill_the_days_of_the_last_month(manager):
    building = manager.add("rent.buildings", name="Last Days")["id"]
    flat = manager.add("rent.units", building_id=building, unit_no="L1")["id"]
    tenant = manager.add("rent.tenants", name="Leaving Soon", mobile="9333333333")["id"]
    lease = manager.add("rent.leases", unit_id=flat, tenant_id=tenant, start_date="2026-01-01", rent=3100)["id"]
    manager.add("rent.deposits", lease_id=lease, kind="received", amount=5000)
    manager.post(f"/actions/rent.leases/{lease}/move_out", {"end_date": "2026-05-10", "bill_final": True, "use_for_dues": 1000, "refund_deposit": 4000})
    may = next(c for c in manager.rows("rent.rent_charges", size=100) if c["lease_id"] == lease and c["period"] == "2026-05")
    assert dec(may["rent"]) == 1000                                                      # 10 of 31 days
    row = manager.get(f"/records/rent.leases/{lease}")
    assert row["status"] == "ended" and dec(row["dues"]) == 0


def test_dealer_statement(farmer, manager):
    farm = farmer.add("farm.farms", name="Dealer farm", acres=1)["id"]
    field = farmer.add("farm.fields", farm_id=farm, name="Plot", acres=1)["id"]
    crop = next(c["id"] for c in farmer.get("/lookup/farm.crops") if c["label"] == "Paddy")
    season = farmer.add("farm.seasons", field_id=field, crop_id=crop, season="kharif", acres=1)["id"]
    seed = category(farmer, "farm", "Seed")
    first = farmer.add("farm.transactions", amount=900, crop_season_id=season, category_id=seed, on_credit=True, party="Kisan Agro Centre")["id"]
    farmer.add("farm.transactions", amount=300, crop_season_id=season, category_id=seed, on_credit=True, party="Kisan Agro Centre")
    farmer.post(f"/actions/farm.transactions/{first}/pay_credit", {"amount": 400})
    shown = farmer.get("/dealer-statement", params={"party": "Kisan Agro Centre"})
    dealer = next(d for d in shown["dealers"] if d["party"] == "Kisan Agro Centre")
    assert (dealer["bought"], dealer["paid"], dealer["owed"]) == (1200, 400, 800)
    assert [e["owed"] for e in shown["entries"]] == [500, 300]
    manager.get("/dealer-statement", status=403)                  # no farm access


def test_month_dashboard_compares_two_months(person, farmer, nobody):
    food = category(person, "personal", "Education")
    bank = person.add("personal.accounts", name="Dash bank", opening_balance=0)["id"]
    person.add("personal.budgets", category_id=food, monthly_limit=3000)
    person.add("personal.transactions", kind="expense", amount=400, account_id=bank, category_id=food, txn_date="2024-05-04", party="School")
    person.add("personal.transactions", kind="expense", amount=900, account_id=bank, category_id=category(person, "personal", "Other Expense"), txn_date="2024-05-09", party="Unlabelled")
    person.add("personal.transactions", kind="expense", amount=100, account_id=bank, category_id=food, txn_date="2024-04-20")
    person.add("personal.transactions", kind="income", amount=5000, account_id=bank, category_id=category(person, "personal", "Salary"), txn_date="2024-05-10")                         # income is not spending
    d = person.get("/month-dashboard/personal", params={"month": "2024-05", "compare": "2024-04"})
    assert (d["a"]["spent"], d["a"]["entries"], d["b"]["spent"]) == (1300, 2, 100)
    cats = {c["name"]: c for c in d["categories"]}
    assert (cats["Education"]["a"], cats["Education"]["b"], cats["Education"]["limit"]) == (400, 100, 3000)
    assert cats["Other Expense"]["a"] == 900 and cats["Other Expense"]["limit"] is None
    assert [e["amount"] for e in d["entries"]] == [900, 400]                                  # largest first, this month only
    alone = person.get("/month-dashboard/personal", params={"month": "2024-05"})
    assert alone["b"] is None
    person.get("/month-dashboard/personal", params={"month": "2026-13"}, status=422)
    person.get("/month-dashboard/personal", params={"month": "2024-05", "compare": "nope"}, status=422)
    person.get("/month-dashboard/nowhere", params={"month": "2024-05"}, status=404)
    # farm has no budgets; people without the page get nothing
    farmer.get("/month-dashboard/farm", params={"month": "2024-05"})
    nobody.get("/month-dashboard/personal", params={"month": "2024-05"}, status=403)
    person.get("/month-dashboard/farm", params={"month": "2024-05"}, status=403)
