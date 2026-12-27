"""Dashboards, Needs attention, reports, global search, crop report and getting-started steps."""
from contextvars import ContextVar
from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from app.core.db import DB, many, one
from app.core.security import EDIT, MODULES, VIEW, CurrentUser, User
from app.records.engine import add_labels, get_row, list_rows
from app.records.registry import BY_KEY, RESOURCES

router = APIRouter(tags=["insights"])

# every harvest unit expressed in quintals (a bag counts by the weight entered for it)
QUINTALS = "CASE unit WHEN 'quintal' THEN quantity WHEN 'kg' THEN quantity / 100 WHEN 'tonne' THEN quantity * 10 WHEN 'bag' THEN quantity * bag_kg / 100 END"

# An owner chosen in the page's "Owner" filter narrows everything below to that one owner (still inside what the user may see)
_only: ContextVar[int | None] = ContextVar("only_owner", default=None)


def owners_of(user: User, module: str) -> list[int] | None:
    allowed, only = user.owners(module), _only.get()
    if only is None:
        return allowed
    return [] if allowed is not None and only not in allowed else [only]


def _scope(user: User, module: str, alias: str = ""):
    owners = owners_of(user, module)
    col = f"{alias}.owner_id" if alias else "owner_id"
    return f"(%s::bigint[] IS NULL OR {col} = ANY(%s))", [owners, owners]


def value(db, user, module, sql: str, params=()) -> float:
    where, scoped = _scope(user, module)
    return float(one(db, sql.replace("{own}", where), [*scoped, *params])["v"] or 0)


def flow(db, user, module: str, kind: str, start: date, end: date) -> float:
    return value(db, user, module, f"SELECT sum(amount) AS v FROM {module}.transactions WHERE {{own}} AND NOT is_cancelled AND kind = %s AND txn_date BETWEEN %s AND %s", (kind, start, end))


def grouped(db, user, module, sql: str, params=()) -> list[dict]:
    where, scoped = _scope(user, module, "t" if "{t_own}" in sql else "")
    return many(db, sql.replace("{t_own}", where).replace("{own}", where), [*scoped, *params])


def kpi(label, now, before=None, kind="money", to="", good_when="up"):
    return {"label": label, "value": now, "previous": before, "format": kind, "to": to, "good": good_when}


def months_back(end: date, count: int = 6) -> list[str]:
    y, m, out = end.year, end.month, []
    for _ in range(count):
        out.append(f"{y}-{m:02d}")
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return out[::-1]


def trend(db, user, modules: list[str], end: date) -> dict:
    months = months_back(min(end, date.today()))
    data = {m: {"name": m, "Income": 0.0, "Expense": 0.0} for m in months}
    for module in modules:
        rows = grouped(db, user, module, f"SELECT to_char(txn_date,'YYYY-MM') AS m, kind, sum(amount) AS v FROM {module}.transactions "
                                         f"WHERE {{own}} AND NOT is_cancelled AND to_char(txn_date,'YYYY-MM') = ANY(%s) GROUP BY 1, 2", (months,))
        for r in rows:
            data[r["m"]][r["kind"].title()] += float(r["v"])
    return {"title": "Income and expense, last 6 months", "type": "bar", "series": ["Income", "Expense"], "data": list(data.values())}


def pie(title, rows) -> dict:
    return {"title": title, "type": "pie", "series": ["Amount"], "data": [{"name": r["name"] or "Other", "Amount": float(r["v"])} for r in rows]}


def bars(title, rows, series="Amount") -> dict:
    return {"title": title, "type": "bar", "series": [series], "data": [{"name": r["name"] or "Other", series: float(r["v"])} for r in rows]}


def by_category(db, user, module, start, end):
    return grouped(db, user, module, f"SELECT c.name, sum(t.amount) AS v FROM {module}.transactions t LEFT JOIN {module}.categories c ON c.id = t.category_id "
                                     f"WHERE {{t_own}} AND NOT t.is_cancelled AND t.kind = 'expense' AND t.txn_date BETWEEN %s AND %s GROUP BY c.name ORDER BY v DESC",
                   (start, end))


def personal_dashboard(db, user, start, end, pstart, pend):
    inc, exp = flow(db, user, "personal", "income", start, end), flow(db, user, "personal", "expense", start, end)
    pinc, pexp = flow(db, user, "personal", "income", pstart, pend), flow(db, user, "personal", "expense", pstart, pend)
    budget = value(db, user, "personal", "SELECT sum(monthly_limit) AS v FROM personal.budgets WHERE {own}")
    # the budget covers every month the chosen period touches (a quarter = 3 months of limit)
    months = (end.year - start.year) * 12 + end.month - start.month + 1
    budget *= months
    month_spent = value(db, user, "personal", "SELECT sum(amount) AS v FROM personal.transactions t WHERE {own} AND NOT is_cancelled AND kind = 'expense' "
                                              "AND txn_date BETWEEN %s AND %s "
                                              "AND EXISTS (SELECT 1 FROM personal.budgets b WHERE b.owner_id = t.owner_id AND b.category_id = t.category_id)", (start, end))
    owed = value(db, user, "personal", "SELECT sum(l.principal - COALESCE((SELECT sum(p.principal) FROM personal.loan_payments p WHERE p.loan_id = l.id AND NOT p.is_cancelled), 0)) AS v "
                                       "FROM personal.loans l WHERE {own} AND NOT is_cancelled AND direction = 'borrowed'")
    return {"kpis": [kpi("Income", inc, pinc, to="personal.transactions"), kpi("Expense", exp, pexp, to="personal.transactions", good_when="down"),
                     kpi("Savings", round((inc - exp) / inc * 100, 1) if inc else 0, round((pinc - pexp) / pinc * 100, 1) if pinc else 0, "percent"),
                     kpi("Budget used", round(month_spent / budget * 100, 1) if budget else 0, kind="percent", to="personal.budgets", good_when="down"),
                     kpi("Amount owed", owed, to="personal.loans", good_when="down")],
            "charts": [pie("Spending by category", by_category(db, user, "personal", start, end)), trend(db, user, ["personal"], end)]}


def farm_dashboard(db, user, start, end, pstart, pend):
    cost, pcost = flow(db, user, "farm", "expense", start, end), flow(db, user, "farm", "expense", pstart, pend)
    sales_sql = "SELECT sum(amount) AS v FROM farm.crop_sales WHERE {own} AND NOT is_cancelled AND sale_date BETWEEN %s AND %s"
    other_sql = "SELECT sum(amount) AS v FROM farm.transactions WHERE {own} AND NOT is_cancelled AND kind = 'income' AND payment_id IS NULL AND txn_date BETWEEN %s AND %s"
    revenue = value(db, user, "farm", sales_sql, (start, end)) + value(db, user, "farm", other_sql, (start, end))
    prevenue = value(db, user, "farm", sales_sql, (pstart, pend)) + value(db, user, "farm", other_sql, (pstart, pend))
    quintals = QUINTALS
    yield_q = value(db, user, "farm", f"SELECT sum({quintals}) AS v FROM farm.harvests WHERE {{own}} AND NOT is_cancelled AND harvest_date BETWEEN %s AND %s", (start, end))
    acres = value(db, user, "farm", "SELECT sum(acres) AS v FROM farm.crop_seasons s WHERE {own} AND EXISTS (SELECT 1 FROM farm.harvests h WHERE h.crop_season_id = s.id AND NOT h.is_cancelled AND h.harvest_date BETWEEN %s AND %s)", (start, end))
    credit = value(db, user, "farm", "SELECT sum(amount - paid_amount) AS v FROM farm.transactions WHERE {own} AND NOT is_cancelled AND on_credit")
    loans = value(db, user, "farm", "SELECT sum(l.principal - COALESCE((SELECT sum(p.principal) FROM farm.loan_payments p WHERE p.loan_id = l.id AND NOT p.is_cancelled), 0)) AS v "
                                    "FROM farm.loans l WHERE {own} AND NOT is_cancelled AND direction = 'borrowed'")
    owners = owners_of(user, "farm")
    to_receive = value(db, user, "farm", "SELECT sum(total - paid) AS v FROM farm.invoices WHERE {own} AND status IN ('issued','part_paid')") \
        + value(db, user, "farm", "SELECT sum(amount) AS v FROM farm.crop_sales WHERE {own} AND NOT is_cancelled AND invoice_id IS NULL")
    profit = many(db, "SELECT c.name, sum(COALESCE((SELECT sum(x.amount) FROM farm.crop_sales x WHERE x.crop_season_id = s.id AND NOT x.is_cancelled), 0) - "
                      "COALESCE((SELECT sum(x.amount) FROM farm.transactions x WHERE x.crop_season_id = s.id AND x.kind = 'expense' AND NOT x.is_cancelled), 0)) AS v "
                      "FROM farm.crop_seasons s JOIN farm.crops c ON c.id = s.crop_id WHERE (%s::bigint[] IS NULL OR s.owner_id = ANY(%s)) "
                      "AND s.sow_date <= %s AND COALESCE(s.harvest_date, CURRENT_DATE) >= %s GROUP BY c.name ORDER BY v DESC", (owners, owners, end, start))
    return {"kpis": [kpi("Cost", cost, pcost, to="farm.transactions", good_when="down"), kpi("Sales", revenue, prevenue, to="farm.sales"),
                     kpi("Profit", revenue - cost, prevenue - pcost), kpi("Yield per acre (quintal)", round(yield_q / acres, 2) if acres else 0, kind="number", to="farm.harvests"),
                     kpi("To receive", to_receive, to="farm.sales"), kpi("Amount owed", credit + loans, to="farm.loans", good_when="down")],
            "charts": [bars("Profit by crop (seasons in this period)", profit, "Profit"), pie("Cost split", by_category(db, user, "farm", start, end)), trend(db, user, ["farm"], end)]}


def rent_dashboard(db, user, start, end, pstart, pend):
    billed_sql = "SELECT sum(total) AS v FROM rent.invoices WHERE {own} AND status <> 'cancelled' AND due_date BETWEEN %s AND %s"
    paid_sql = "SELECT sum(paid) AS v FROM rent.invoices WHERE {own} AND status <> 'cancelled' AND due_date BETWEEN %s AND %s"
    billed, paid = value(db, user, "rent", billed_sql, (start, end)), value(db, user, "rent", paid_sql, (start, end))
    pbilled, ppaid = value(db, user, "rent", billed_sql, (pstart, pend)), value(db, user, "rent", paid_sql, (pstart, pend))
    received, preceived = flow(db, user, "rent", "income", start, end), flow(db, user, "rent", "income", pstart, pend)
    overdue = value(db, user, "rent", "SELECT sum(total - paid) AS v FROM rent.invoices WHERE {own} AND status IN ('issued','part_paid') AND due_date < CURRENT_DATE")
    units = value(db, user, "rent", "SELECT count(*) AS v FROM rent.units WHERE {own}")
    occupied = value(db, user, "rent", "SELECT count(*) AS v FROM rent.units WHERE {own} AND status = 'occupied'")
    owners = owners_of(user, "rent")
    by_building = many(db, "SELECT b.name, sum(i.total - i.paid) AS v FROM rent.invoices i JOIN rent.leases l ON l.id = i.lease_id JOIN rent.units u ON u.id = l.unit_id "
                           "JOIN rent.buildings b ON b.id = u.building_id WHERE (%s::bigint[] IS NULL OR i.owner_id = ANY(%s)) AND i.status IN ('issued','part_paid') GROUP BY b.name ORDER BY v DESC", (owners, owners))
    ageing = many(db, "SELECT name, sum(v) AS v FROM (SELECT CASE WHEN CURRENT_DATE - due_date <= 30 THEN '1-30 days' WHEN CURRENT_DATE - due_date <= 60 THEN '31-60 days' ELSE 'Over 60 days' END AS name, total - paid AS v "
                      "FROM rent.invoices WHERE (%s::bigint[] IS NULL OR owner_id = ANY(%s)) AND status IN ('issued','part_paid') AND due_date < CURRENT_DATE) a GROUP BY name ORDER BY name", (owners, owners))
    return {"kpis": [kpi("Billed", billed, pbilled, to="rent.rent_charges"), kpi("Collected", received, preceived, to="rent.payments"),
                     kpi("Collection", round(paid / billed * 100, 1) if billed else 0, round(ppaid / pbilled * 100, 1) if pbilled else 0, "percent"),
                     kpi("Overdue", overdue, to="rent.invoices?f_state=overdue", good_when="down"),
                     kpi("Occupancy", round(occupied / units * 100, 1) if units else 0, kind="percent", to="rent.units")],
            "charts": [trend(db, user, ["rent"], end), bars("Dues by building", by_building), pie("Age of overdue rent", ageing)]}


DASHBOARDS = {"personal": personal_dashboard, "farm": farm_dashboard, "rent": rent_dashboard}


@router.get("/dashboard/{module}")
def dashboard(module: str, start: date, end: date, pstart: date, pend: date, db: DB, user: CurrentUser, owner: int | None = None):
    token = _only.set(owner)
    try:
        return _dashboard(module, start, end, pstart, pend, db, user)
    finally:
        _only.reset(token)


def _dashboard(module, start, end, pstart, pend, db, user):
    if module in DASHBOARDS:
        user.require(f"{module}.overview")
        return DASHBOARDS[module](db, user, start, end, pstart, pend)
    if module != "home":
        raise HTTPException(404, "Unknown dashboard")
    allowed = [m for m in MODULES if user.level(f"{m}.overview") >= VIEW]
    if not allowed:
        return {"kpis": [], "charts": []}
    totals = {k: sum(flow(db, user, m, k, start, end) for m in allowed) for k in ("income", "expense")}
    before = {k: sum(flow(db, user, m, k, pstart, pend) for m in allowed) for k in ("income", "expense")}
    outstanding = sum(value(db, user, m, f"SELECT sum(total - paid) AS v FROM {m}.invoices WHERE {{own}} AND status IN ('issued','part_paid')") for m in allowed if m != "personal")
    kpis = [kpi("Income", totals["income"], before["income"]), kpi("Expense", totals["expense"], before["expense"], good_when="down"),
            kpi("Net", totals["income"] - totals["expense"], before["income"] - before["expense"])]
    if set(allowed) - {"personal"}:
        kpis.append(kpi("Outstanding to receive", outstanding, to="invoices", good_when="down"))
    split = [{"name": m.title(), "v": flow(db, user, m, "income", start, end) + flow(db, user, m, "expense", start, end)} for m in allowed]
    return {"kpis": kpis, "charts": [trend(db, user, allowed, end), pie("Money movement by module", [s for s in split if s["v"]])]}


@router.get("/budget-status")
def budget_status(month: str, db: DB, user: CurrentUser, owner: int | None = None):
    """Each budgeted category: its monthly limit, what was spent in the chosen month and the percentage used."""
    user.require("personal.budgets")
    try:
        first = date.fromisoformat(f"{month}-01")
    except ValueError:
        raise HTTPException(422, "Month must look like 2026-12")
    last = (first.replace(day=28) + timedelta(days=4)).replace(day=1)
    token = _only.set(owner)
    try:
        where, scoped = _scope(user, "personal", "b")
        found = many(db, "SELECT c.name, b.monthly_limit AS monthly_limit, COALESCE((SELECT sum(x.amount) FROM personal.transactions x WHERE x.owner_id = b.owner_id "
                         "AND x.category_id = b.category_id AND x.kind = 'expense' AND NOT x.is_cancelled AND x.txn_date >= %s AND x.txn_date < %s), 0) AS spent "
                         f"FROM personal.budgets b JOIN personal.categories c ON c.id = b.category_id WHERE {where} ORDER BY c.name", (first, last, *scoped))
    finally:
        _only.reset(token)
    return [{"name": r["name"], "limit": float(r["monthly_limit"]), "spent": float(r["spent"]), "used_pct": round(100 * float(r["spent"]) / float(r["monthly_limit"]))} for r in found]


def _month(text: str) -> date:
    try:
        return date.fromisoformat(f"{text}-01")
    except ValueError:
        raise HTTPException(422, "Month must look like 2026-12")


@router.get("/month-dashboard/{module}")
def month_dashboard(module: str, month: str, db: DB, user: CurrentUser, compare: str = "", owner: int | None = None):
    """One month's spending by category, with an optional second month beside it. Personal also carries each category's budget limit."""
    if module not in ("personal", "farm", "rent"):
        raise HTTPException(404, "Unknown dashboard")
    user.require("personal.budgets" if module == "personal" else f"{module}.overview")
    first = _month(month)
    months = [first.strftime("%Y-%m")] + ([_month(compare).strftime("%Y-%m")] if compare else [])
    token = _only.set(owner)
    try:
        rows = grouped(db, user, module, f"SELECT COALESCE(c.name, 'No category') AS name, to_char(t.txn_date, 'YYYY-MM') AS m, sum(t.amount) AS v, count(*) AS n "
                                         f"FROM {module}.transactions t LEFT JOIN {module}.categories c ON c.id = t.category_id "
                                         f"WHERE {{t_own}} AND NOT t.is_cancelled AND t.kind = 'expense' AND to_char(t.txn_date, 'YYYY-MM') = ANY(%s) GROUP BY 1, 2", (months,))
        limits = {}
        if module == "personal":
            where, scoped = _scope(user, "personal", "b")
            for r in many(db, f"SELECT c.name, sum(b.monthly_limit) AS v FROM personal.budgets b JOIN personal.categories c ON c.id = b.category_id WHERE {where} GROUP BY c.name", scoped):
                limits[r["name"]] = float(r["v"])
        entries = grouped(db, user, module, f"SELECT t.id, t.txn_date, COALESCE(NULLIF(t.party, ''), NULLIF(t.note, ''), '-') AS details, t.note, "
                                            f"COALESCE(c.name, 'No category') AS category, t.amount FROM {module}.transactions t LEFT JOIN {module}.categories c ON c.id = t.category_id "
                                            f"WHERE {{t_own}} AND NOT t.is_cancelled AND t.kind = 'expense' AND to_char(t.txn_date, 'YYYY-MM') = %s ORDER BY t.amount DESC, t.id LIMIT 300", (months[0],))
    finally:
        _only.reset(token)
    cats: dict[str, dict] = {}
    totals = {m: {"month": m, "spent": 0.0, "entries": 0} for m in months}
    for r in rows:
        c = cats.setdefault(r["name"], {"name": r["name"], "a": 0.0, "b": 0.0, "limit": limits.get(r["name"])})
        c["a" if r["m"] == months[0] else "b"] += float(r["v"])
        totals[r["m"]]["spent"] += float(r["v"])
        totals[r["m"]]["entries"] += r["n"]
    for name, lim in limits.items():
        cats.setdefault(name, {"name": name, "a": 0.0, "b": 0.0, "limit": lim})
    limit = sum(limits.values()) if limits else None
    return {"a": totals[months[0]], "b": totals[months[1]] if compare else None, "limit": limit,
            "categories": sorted(cats.values(), key=lambda c: -(c["a"] + c["b"])),
            "entries": [{"id": e["id"], "date": e["txn_date"].isoformat(), "details": e["details"], "note": e["note"], "category": e["category"], "amount": float(e["amount"])} for e in entries]}


DEALER = "COALESCE(NULLIF(party, ''), 'No dealer name')"


@router.get("/dealer-statement")
def dealer_statement(db: DB, user: CurrentUser, party: str = "", owner: int | None = None):
    """Credit purchases by dealer: what was bought on credit, what has been paid and what is still owed. With `party`, also each purchase."""
    user.require("farm.expenses")
    token = _only.set(owner)
    try:
        where, scoped = _scope(user, "farm")
        base = f"{where} AND on_credit AND NOT is_cancelled AND kind = 'expense'"
        dealers = many(db, f"SELECT {DEALER} AS party, sum(amount) AS bought, sum(paid_amount) AS paid, sum(amount - paid_amount) AS owed FROM farm.transactions WHERE {base} "
                           "GROUP BY 1 ORDER BY sum(amount - paid_amount) DESC, party", scoped)
        entries = many(db, f"SELECT txn_date, amount, paid_amount, amount - paid_amount AS owed, note FROM farm.transactions WHERE {base} AND {DEALER} = %s ORDER BY txn_date, id",
                       [*scoped, party]) if party else []
    finally:
        _only.reset(token)
    num = lambda r: {k: (float(v) if isinstance(v, (int, float)) or hasattr(v, "quantize") else v) for k, v in r.items()}
    return {"dealers": [num(d) for d in dealers], "entries": [num(e) for e in entries]}


@router.get("/attention")
def attention(db: DB, user: CurrentUser):
    items = []

    def add(level, text, to):
        items.append({"level": level, "text": text, "to": to})

    def rows(key, **kw):
        res = BY_KEY[key]
        if user.level(res.page) < VIEW or (res.page == "invoices" and not user.has_module(res.module)):
            return []
        return list_rows(db, user, res, size=200, **kw)["rows"]

    for module in ("rent", "farm"):
        for i in rows(f"{module}.invoices", filters={"state": "overdue"}):
            add("high", f"Overdue: {i['party_name']} owes ₹{i['balance']:,.2f} ({i['invoice_no']})", f"{module}.invoices?f_state=overdue")
    for lease in rows("rent.leases", filters={"status": "active"}):
        if lease["end_date"] and lease["end_date"] <= date.today() + timedelta(days=60):
            add("medium", f"Lease ending {lease['end_date']:%d %b %Y}: {lease.get('tenant_id_label')}", "rent.leases")
    for b in rows("personal.budgets"):
        if b["used_pct"] >= 80:
            add("high" if b["used_pct"] > 100 else "medium", f"Budget {b.get('category_id_label')}: {int(b['used_pct'])}% used", "personal.budgets")
    for module in ("personal", "farm"):
        for loan in rows(f"{module}.loans"):
            if loan["outstanding"] > 0 and loan["due_date"] and loan["due_date"] <= date.today() + timedelta(days=15):
                add("high" if loan["due_date"] < date.today() else "medium", f"Loan due {loan['due_date']:%d %b}: {loan['party']} ₹{loan['outstanding']:,.2f}", f"{module}.loans")
    for module in ("personal", "rent"):
        for r in rows(f"{module}.recurring", filters={}):
            if r["due_now"] == "waiting" and r["day_of_month"] <= date.today().day + 3:
                add("medium", f"Confirm: {r['name']} ₹{r['amount']:,.2f}", f"{module}.recurring")
    items.sort(key=lambda x: x["level"] != "high")
    return items[:30]


GROUPS = {
    "category": "SELECT category AS name, kind, sum(amount) AS v FROM core.v_money_movements WHERE module = %(m)s AND {w} GROUP BY 1, 2",
    "month": "SELECT to_char(txn_date, 'YYYY-MM') AS name, kind, sum(amount) AS v FROM core.v_money_movements WHERE module = %(m)s AND {w} GROUP BY 1, 2",
    "party": "SELECT COALESCE(NULLIF(party, ''), 'Not given') AS name, kind, sum(amount) AS v FROM core.v_money_movements WHERE module = %(m)s AND {w} GROUP BY 1, 2",
    "crop": "SELECT COALESCE(c.name, 'No crop') AS name, t.kind, sum(t.amount) AS v FROM farm.transactions t LEFT JOIN farm.crop_seasons s ON s.id = t.crop_season_id "
            "LEFT JOIN farm.crops c ON c.id = s.crop_id WHERE NOT t.is_cancelled AND {tw} GROUP BY 1, 2",
    "building": "SELECT COALESCE(b.name, 'No building') AS name, t.kind, sum(t.amount) AS v FROM rent.transactions t LEFT JOIN rent.buildings b ON b.id = t.building_id "
                "WHERE NOT t.is_cancelled AND {tw} GROUP BY 1, 2",
}


@router.get("/reports")
def report(start: date, end: date, db: DB, user: CurrentUser, group: str = "category", module: str = "", owner: int | None = None):
    user.require("reports")
    if group not in GROUPS:
        raise HTTPException(422, "Unknown grouping")
    modules = [m for m in MODULES if user.has_module(m) and (not module or m == module)]
    if group in ("crop", "building"):
        modules = [m for m in modules if m == ("farm" if group == "crop" else "rent")]
    rows: dict[str, dict] = {}
    for m in modules:
        owners = user.owners(m)
        if owner is not None:
            owners = [] if owners is not None and owner not in owners else [owner]
        where = "(%(o)s::bigint[] IS NULL OR owner_id = ANY(%(o)s)) AND txn_date BETWEEN %(a)s AND %(b)s"
        sql = GROUPS[group].replace("{w}", where).replace("{tw}", where.replace("owner_id", "t.owner_id").replace("txn_date", "t.txn_date"))
        for r in many(db, sql, {"m": m, "o": owners, "a": start, "b": end}):
            row = rows.setdefault(r["name"] or "Other", {"name": r["name"] or "Other", "income": 0.0, "expense": 0.0})
            row[r["kind"]] += float(r["v"])
    out = sorted(rows.values(), key=lambda r: r["name"]) if group == "month" else sorted(rows.values(), key=lambda r: -(r["income"] + r["expense"]))
    return [{**r, "net": r["income"] - r["expense"]} for r in out]


@router.get("/search")
def search(q: str, db: DB, user: CurrentUser):
    """By person name, crop or building, only across pages the user may open."""
    if len(q.strip()) < 2:
        return []
    results = []
    for res in RESOURCES:
        if res.key.endswith(("categories", "loan_payments")) or user.level(res.page) < VIEW or (res.page == "invoices" and not user.has_module(res.module)):
            continue
        found = list_rows(db, user, res, q=q, size=5)
        if found["total"]:
            shown = [f for f in res.fields if f.list and f.type in ("text", "tel", "ref", "date", "month", "money")][:5]
            rows = [{"id": x["id"], "cancelled": bool(x.get("is_cancelled")) or x.get("status") == "cancelled",
                     "parts": [{"type": f.type, "label": f.label, "value": x[f.name + "_label"] if f.type == "ref" else x[f.name]}
                               for f in shown if x.get(f.name) not in (None, "")]} for x in found["rows"]]
            results.append({"key": res.key, "title": res.title, "module": res.module, "total": found["total"], "rows": rows})
    return results


@router.get("/crop-compare")
def crop_compare(db: DB, user: CurrentUser):
    user.require("farm.seasons")
    res = BY_KEY["farm.seasons"]
    seasons = list_rows(db, user, res, size=500)["rows"]
    harvested = {r["crop_season_id"]: r["q"] for r in many(db, f"SELECT crop_season_id, sum({QUINTALS}) AS q FROM farm.harvests WHERE NOT is_cancelled GROUP BY crop_season_id")}
    out = []
    for s in seasons:
        profit, quintals = s["revenue"] - s["cost"], harvested.get(s["id"])
        out.append({"id": s["id"], "crop": s["crop_id_label"], "field": s["field_id_label"], "season": s["season"], "sow_date": s["sow_date"],
                    "status": s["status"], "acres": s["acres"], "cost": s["cost"], "sales": s["revenue"], "profit": profit,
                    "cost_acre": round(s["cost"] / s["acres"], 2), "profit_acre": round(profit / s["acres"], 2),
                    "yield_acre": round(quintals / s["acres"], 2) if quintals else None})
    return out


@router.get("/crop-report/{season_id}")
def crop_report(season_id: int, db: DB, user: CurrentUser):
    user.require("farm.seasons")
    res = BY_KEY["farm.seasons"]
    season = get_row(db, user, res, season_id)
    add_labels(db, res, [season])
    costs = many(db, "SELECT c.name, sum(t.amount) AS amount FROM farm.transactions t LEFT JOIN farm.categories c ON c.id = t.category_id "
                     "WHERE t.crop_season_id = %s AND t.kind = 'expense' AND NOT t.is_cancelled GROUP BY c.name ORDER BY amount DESC", (season_id,))
    harvests = many(db, "SELECT unit, sum(quantity) AS quantity FROM farm.harvests WHERE crop_season_id = %s AND NOT is_cancelled GROUP BY unit", (season_id,))
    sales = many(db, "SELECT sale_date, buyer, quantity, unit, rate, amount FROM farm.crop_sales WHERE crop_season_id = %s AND NOT is_cancelled ORDER BY sale_date", (season_id,))
    profit = season["revenue"] - season["cost"]
    return {"season": season, "costs": costs, "harvests": harvests, "sales": sales, "profit": profit,
            "per_acre": {"cost": round(season["cost"] / season["acres"], 2), "revenue": round(season["revenue"] / season["acres"], 2),
                         "profit": round(profit / season["acres"], 2),
                         "yield": [{"unit": h["unit"], "quantity": round(h["quantity"] / season["acres"], 2)} for h in harvests]}}


STEPS = {
    "personal": [("Add an account with its opening balance", "personal.accounts"), ("Set a monthly budget", "personal.budgets"),
                 ("Record an income or expense", "personal.transactions")],
    "farm": [("Add your farm", "farm.farms"), ("Add a field", "farm.fields"), ("Start a crop season", "farm.seasons"),
             ("Record a crop expense", "farm.transactions"), ("Record the harvest", "farm.harvests"), ("Record the sale", "farm.sales")],
    "rent": [("Add a building", "rent.buildings"), ("Add flats", "rent.units"), ("Add a tenant", "rent.tenants"),
             ("Create a lease", "rent.leases"), ("Generate this month's rent", "rent.rent_charges"), ("Record a payment", "rent.payments")],
}


@router.get("/steps/{module}")
def steps(module: str, db: DB, user: CurrentUser):
    out = []
    for label, key in STEPS.get(module, []):
        res = BY_KEY[key]
        page = "rent.dues" if key == "rent.payments" else res.page
        if user.level(page) < EDIT:
            continue
        owners = user.owners(module)
        done = one(db, f"SELECT 1 FROM {res.table} WHERE %s::bigint[] IS NULL OR owner_id = ANY(%s) LIMIT 1", (owners, owners)) is not None
        out.append({"label": label, "to": "rent.rent_charges" if key == "rent.payments" else key, "done": done})
    return out
