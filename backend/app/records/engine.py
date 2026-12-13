"""One engine for all record screens: list, lookup, create, update, cancel / delete."""
import re
from datetime import date
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, HTTPException, Request
from psycopg import errors

from app.core.audit import audit
from app.core.db import DB, insert, many, one, update
from app.core.errors import fail
from app.core.security import EDIT, VIEW, CurrentUser, User
from app.records import hooks as rules
from app.records.definitions import R
from app.records.registry import BY_KEY, LOOKUPS

router = APIRouter(tags=["records"])


def resource(key: str) -> R:
    if key not in BY_KEY:
        raise HTTPException(404, "Unknown page")
    return BY_KEY[key]


def require(user: User, res: R, level: int):
    user.require(res.page, level)
    if res.page == "invoices" and not user.has_module(res.module):
        raise HTTPException(403, "You do not have access")


def clean(fields, body: dict, partial: bool = False) -> dict:
    """Checks and converts form values. Only listed form fields are ever written."""
    out, problems = {}, {}
    for f in fields:
        if not f.form:
            continue
        if f.name not in body:
            if partial:
                continue
            value = date.today().isoformat() if f.default == "today" else date.today().strftime("%Y-%m") if f.default == "month" else f.default
        else:
            value = body[f.name]
        if isinstance(value, str):
            value = value.strip()
        if value is None or value == "":
            if f.required:
                problems[f.name] = f"{f.label} is required"
            else:
                out[f.name] = f.default if f.type in ("money", "number", "bool") else None
            continue
        try:
            if f.type in ("money", "number"):
                value = Decimal(str(value))
                if not value.is_finite() or value >= Decimal("1e11") or value < 0 and f.name != "opening_balance":
                    raise ValueError
                value = value.quantize(Decimal("0.01"))
                if f.required and value <= 0 and f.name not in ("acres",):
                    problems[f.name] = f"{f.label} must be above zero"
            elif f.type in ("int", "ref"):
                value = int(value)
            elif f.type == "date":
                value = date.fromisoformat(str(value)[:10])
            elif f.type == "month":
                if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", str(value)):
                    raise ValueError
            elif f.type == "bool":
                value = value in (True, 1, "1", "true", "True", "yes", "Yes")
            elif f.type == "select":
                match = [v for v, label in f.options if str(value).lower() in (v.lower(), label.lower())]
                if not match:
                    raise ValueError
                value = match[0]
            elif f.type == "tel":
                if not re.fullmatch(r"\+?[0-9 -]{10,15}", str(value)):
                    problems[f.name] = "Enter a valid mobile number"
            else:
                value = str(value)[:300]
            out[f.name] = value
        except (ValueError, InvalidOperation, TypeError):
            problems[f.name] = f"Enter a valid {f.label.lower()}"
    if problems:
        raise HTTPException(422, {"fields": problems, "message": next(iter(problems.values()))})
    return out


def check_refs(db, user: User, res: R, fields, data: dict, owner: int | None) -> int | None:
    """Referenced records must be usable by this user and belong to the same owner."""
    for f in fields:
        if f.type != "ref" or not data.get(f.name):
            continue
        row = one(db, f"SELECT * FROM ({LOOKUPS[f.ref]}) q WHERE id = %s", (data[f.name],))
        if not row or row["owner_id"] is not None and not user.may_use(res.module, row["owner_id"], write=True):
            fail(f.name, f"{f.label} was not found")
        if row["owner_id"] is not None:
            if owner is not None and row["owner_id"] != owner:
                fail(f.name, f"{f.label} belongs to a different owner")
            owner = row["owner_id"]
    return owner


def select_sql(res: R) -> str:
    extra = "".join(f", ({sql}) AS {name}" for name, (_, _, sql) in res.computed.items())
    return f"SELECT t.*{extra} FROM {res.table} t"


def scope(user: User, res: R, write: bool = False):
    owners = user.owners(res.module, write)
    if owners is None:
        return "TRUE", []
    return ("(owner_id = ANY(%s) OR owner_id IS NULL)" if res.globals and not write else "owner_id = ANY(%s)"), [owners]


def get_row(db, user: User, res: R, row_id: int, write: bool = False) -> dict:
    where, params = scope(user, res, write)
    row = one(db, f"SELECT * FROM ({select_sql(res)}) x WHERE id = %s AND {where}", [row_id, *params])
    if not row:
        raise HTTPException(404, "Record not found")
    return row


def list_rows(db, user: User, res: R, *, q="", date_from="", date_to="", filters=None, sort="", direction="desc", page=1, size=20):
    require(user, res, VIEW)
    where, params = scope(user, res)
    clauses = [where]
    for name, value in (("from", date_from), ("to", date_to)):
        if value and res.date:
            try:
                params.append(date.fromisoformat(value))
            except ValueError:
                raise HTTPException(422, "Invalid date")
            clauses.append(f"{res.date} {'>=' if name == 'from' else '<='} %s")
    for name, value in (filters or {}).items():
        if name in res.filters and value != "":
            clauses.append(f"{name}::text = %s")
            params.append(value)
    q = q.strip()
    if q:
        like = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        ors = [f"{c} ILIKE %s" for c in res.search]
        ors += [f"{f.name} IN (SELECT id FROM ({LOOKUPS[f.ref]}) l WHERE label ILIKE %s)" for f in res.fields if f.type == "ref"]
        if ors:
            clauses.append("(" + " OR ".join(ors) + ")")
            params += [like] * len(ors)
    base = f"FROM ({select_sql(res)}) x WHERE " + " AND ".join(clauses)
    split_keys = res.split[1:]
    money_cols = [f.name for f in res.fields if f.type == "money"] + [n for n, (_, t, _) in res.computed.items() if t == "money"]
    counted = res.live or ("NOT is_cancelled" if res.soft else "")
    live = f" FILTER (WHERE {counted})" if counted else ""
    sums = "".join(f", COALESCE(sum({c}){live}, 0) AS {c}" for c in money_cols)
    totals = one(db, f"SELECT count(*) AS n{sums} {base}", params)
    count = totals.pop("n")
    split = {}
    if res.split:
        column, amount = res.split
        for key in split_keys:
            totals.pop(key, None)
        split = {r["k"]: r["v"] for r in many(db, f"SELECT {column} AS k, sum({amount}) AS v FROM (SELECT * {base}) s "
                                                  f"{'WHERE NOT is_cancelled ' if res.soft else ''}GROUP BY {column}", params)}
    sortable = {f.name for f in res.fields} | set(res.computed)
    by = next((f"(SELECT label FROM ({LOOKUPS[f.ref]}) l WHERE l.id = x.{sort})" for f in res.fields if f.name == sort and f.type == "ref"), sort)
    order = f"{by} {'ASC' if direction == 'asc' else 'DESC'} NULLS LAST, id DESC" if sort in sortable else res.order
    rows = many(db, f"SELECT x.* {base} ORDER BY {order} LIMIT %s OFFSET %s", [*params, size, (page - 1) * size])
    add_labels(db, res, rows)
    return {"rows": rows, "total": count, "totals": totals, "split": split}


def add_labels(db, res: R, rows: list[dict]):
    for f in res.fields:
        ids = list({r[f.name] for r in rows if f.type == "ref" and r.get(f.name)})
        if ids:
            labels = {x["id"]: x["label"] for x in many(db, f"SELECT id, label FROM ({LOOKUPS[f.ref]}) q WHERE id = ANY(%s)", (ids,))}
            for r in rows:
                r[f.name + "_label"] = labels.get(r.get(f.name))
    owners = list({r["owner_id"] for r in rows if r.get("owner_id")})
    if owners:
        names = {x["id"]: x["full_name"] for x in many(db, "SELECT id, full_name FROM core.users WHERE id = ANY(%s)", (owners,))}
        for r in rows:
            r["owner_name"] = names.get(r.get("owner_id"))


def create_record(db, user: User, res: R, body: dict) -> dict:
    require(user, res, EDIT)
    if not res.create:
        raise HTTPException(405, "Records here are created automatically")
    data = clean(res.fields, body)
    owner = check_refs(db, user, res, res.fields, data, None)
    if owner is None:
        owner = int(body.get("owner_id") or user.id)
    if not user.may_use(res.module, owner, write=True):
        raise HTTPException(403, "You cannot add records for this owner")
    try:
        rules.before_save(db, res, data, None)
        row_id = insert(db, res.table, {**data, "owner_id": owner})
        row = one(db, f"SELECT * FROM {res.table} WHERE id = %s", (row_id,))
        rules.after_create(db, res, row)
    except errors.UniqueViolation:
        raise HTTPException(409, "This record already exists")
    except (errors.CheckViolation, errors.NotNullViolation):
        raise HTTPException(422, "One of the values is not allowed")
    audit(db, user.id, "create", res.table, row_id, new=row)
    return row


@router.get("/records/{key}")
def list_records(key: str, request: Request, db: DB, user: CurrentUser, q: str = "", sort: str = "", dir: str = "desc",
                 page: int = 1, size: int = 20):
    params = request.query_params
    filters = {k[2:]: v for k, v in params.items() if k.startswith("f_")}
    return list_rows(db, user, resource(key), q=q, date_from=params.get("from", ""), date_to=params.get("to", ""),
                     filters=filters, sort=sort, direction=dir, page=max(page, 1), size=min(max(size, 1), 5000))


@router.get("/records/{key}/{row_id}")
def get_record(key: str, row_id: int, db: DB, user: CurrentUser):
    res = resource(key)
    require(user, res, VIEW)
    row = get_row(db, user, res, row_id)
    add_labels(db, res, [row])
    return row


@router.post("/records/{key}", status_code=201)
def create(key: str, body: dict, db: DB, user: CurrentUser):
    return create_record(db, user, resource(key), body)


@router.put("/records/{key}/{row_id}")
def edit(key: str, row_id: int, body: dict, db: DB, user: CurrentUser):
    res = resource(key)
    require(user, res, EDIT)
    if not res.edit:
        raise HTTPException(405, "This record cannot be edited. Cancel it and add it again")
    get_row(db, user, res, row_id, write=True)
    old = one(db, f"SELECT * FROM {res.table} WHERE id = %s FOR UPDATE", (row_id,))
    if old.get("is_cancelled"):
        raise HTTPException(409, "This record is cancelled")
    data = clean(res.fields, body, partial=True)
    check_refs(db, user, res, res.fields, {**old, **data}, old["owner_id"])
    try:
        rules.before_save(db, res, data, old)
        update(db, res.table, row_id, data)
    except errors.UniqueViolation:
        raise HTTPException(409, "This record already exists")
    except (errors.CheckViolation, errors.NotNullViolation):
        raise HTTPException(422, "One of the values is not allowed")
    row = one(db, f"SELECT * FROM {res.table} WHERE id = %s", (row_id,))
    audit(db, user.id, "update", res.table, row_id, old, row)
    return row


@router.delete("/records/{key}/{row_id}")
def remove(key: str, row_id: int, db: DB, user: CurrentUser):
    res = resource(key)
    require(user, res, EDIT)
    if not res.delete:
        raise HTTPException(405, "This record cannot be removed here")
    get_row(db, user, res, row_id, write=True)
    old = one(db, f"SELECT * FROM {res.table} WHERE id = %s FOR UPDATE", (row_id,))
    if old.get("is_cancelled"):
        raise HTTPException(409, "Already cancelled")
    rules.before_remove(db, res, old)
    try:
        if res.soft:
            db.execute(f"UPDATE {res.table} SET is_cancelled = true WHERE id = %s", (row_id,))
        else:
            db.execute(f"DELETE FROM {res.table} WHERE id = %s", (row_id,))
    except errors.ForeignKeyViolation:
        raise HTTPException(409, "Other records use this one, so it cannot be deleted")
    rules.after_remove(db, res, old)
    audit(db, user.id, "cancel" if res.soft else "delete", res.table, row_id, old)
    return {"ok": True}


@router.get("/lookup/{name}")
def lookup(name: str, db: DB, user: CurrentUser):
    """Names for dropdowns. Needs access to at least one page of that module."""
    if name not in LOOKUPS:
        raise HTTPException(404, "Unknown list")
    module = name.split(".")[0]
    if not user.has_module(module):
        raise HTTPException(403, "You do not have access")
    owners = user.owners(module, write=True)
    return many(db, f"SELECT q.*, u.full_name AS owner_name FROM ({LOOKUPS[name]}) q LEFT JOIN core.users u ON u.id = q.owner_id "
                    f"WHERE %s::bigint[] IS NULL OR q.owner_id IS NULL OR q.owner_id = ANY(%s) ORDER BY q.label", (owners, owners))
