"""Admin only: users, roles and permissions, data sharing, audit log, backups."""
import re

from fastapi import APIRouter, HTTPException
from psycopg import errors
from pydantic import BaseModel

from app.core.audit import audit
from app.core.db import DB, insert, many, one
from app.core.errors import fail
from app.core.security import EDIT, VIEW, CurrentUser, effective_levels, hash_password, temp_password

router = APIRouter(prefix="/admin", tags=["admin"])


class UserIn(BaseModel):
    username: str
    full_name: str
    mobile: str = ""
    email: str = ""
    is_active: bool = True
    role_ids: list[int] = []


class RoleIn(BaseModel):
    name: str
    copy_from: int | None = None


class Permissions(BaseModel):
    levels: dict[str, int | None]   # page -> 0, 1, 2, or None (user: follow the role)


class Share(BaseModel):
    owner_id: int
    user_id: int
    module: str
    can_edit: bool = False


@router.get("/users")
def users(db: DB, user: CurrentUser, q: str = ""):
    # also used to fill the pickers on the permissions and sharing pages
    if not any(user.level(p) >= VIEW for p in ("admin.users", "admin.permissions", "admin.sharing")):
        raise HTTPException(403, "You do not have access")
    like = f"%{q.strip()}%"
    return many(db, "SELECT u.id, u.username, u.full_name, u.mobile, u.email, u.is_active, u.must_change_password, "
                    "COALESCE(array_agg(ur.role_id) FILTER (WHERE ur.role_id IS NOT NULL), '{}') AS role_ids "
                    "FROM core.users u LEFT JOIN core.user_roles ur ON ur.user_id = u.id "
                    "WHERE u.username ILIKE %s OR u.full_name ILIKE %s OR COALESCE(u.mobile,'') ILIKE %s GROUP BY u.id ORDER BY u.full_name",
                (like, like, like))


def admin_count(db) -> int:
    return one(db, "SELECT count(*) AS n FROM core.users u JOIN core.user_roles ur ON ur.user_id = u.id JOIN core.roles r ON r.id = ur.role_id "
                   "WHERE r.role_key = 'ADMIN' AND u.is_active")["n"]


def check_user(body: UserIn):
    if not re.fullmatch(r"[A-Za-z0-9._-]{3,60}", body.username.strip()):
        fail("username", "Use 3 or more letters, numbers, dot, dash or underscore")
    if not body.full_name.strip():
        fail("full_name", "Name is required")
    if body.mobile and not re.fullmatch(r"\+?[0-9]{10,15}", body.mobile.strip()):
        fail("mobile", "Enter a valid mobile number")


def save_roles(db, user_id: int, role_ids: list[int]):
    db.execute("DELETE FROM core.user_roles WHERE user_id = %s", (user_id,))
    for role_id in set(role_ids):
        db.execute("INSERT INTO core.user_roles (user_id, role_id) VALUES (%s, %s)", (user_id, role_id))


def user_values(body: UserIn) -> dict:
    return {"username": body.username.strip(), "full_name": body.full_name.strip(), "mobile": body.mobile.strip() or None,
            "email": body.email.strip() or None, "is_active": body.is_active}


@router.post("/users", status_code=201)
def create_user(body: UserIn, db: DB, user: CurrentUser):
    user.require("admin.users", EDIT)
    check_user(body)
    password = temp_password()
    try:
        user_id = insert(db, "core.users", {**user_values(body), "password_hash": hash_password(password)})
    except errors.UniqueViolation:
        fail("username", "This user name is taken")
    save_roles(db, user_id, body.role_ids)
    audit(db, user.id, "create", "core.users", user_id, new={**user_values(body), "role_ids": body.role_ids})
    return {"id": user_id, "temporary_password": password}


@router.put("/users/{user_id}")
def update_user(user_id: int, body: UserIn, db: DB, user: CurrentUser):
    user.require("admin.users", EDIT)
    check_user(body)
    db.execute("LOCK TABLE core.user_roles IN EXCLUSIVE MODE")
    old = one(db, "SELECT * FROM core.users WHERE id = %s", (user_id,))
    if not old:
        raise HTTPException(404, "User not found")
    values = user_values(body)
    try:
        db.execute("UPDATE core.users SET " + ", ".join(f"{k} = %s" for k in values) + " WHERE id = %s", [*values.values(), user_id])
    except errors.UniqueViolation:
        fail("username", "This user name is taken")
    save_roles(db, user_id, body.role_ids)
    if admin_count(db) == 0:
        raise HTTPException(409, "At least one active Admin is needed")
    audit(db, user.id, "update", "core.users", user_id, old, {**values, "role_ids": body.role_ids})
    return {"ok": True}


@router.post("/users/{user_id}/reset-password")
def reset_password(user_id: int, db: DB, user: CurrentUser):
    user.require("admin.users", EDIT)
    password = temp_password()
    done = db.execute("UPDATE core.users SET password_hash = %s, must_change_password = true, failed_attempts = 0, locked_until = NULL, "
                      "token_version = token_version + 1 WHERE id = %s", (hash_password(password), user_id))
    if not done.rowcount:
        raise HTTPException(404, "User not found")
    audit(db, user.id, "reset-password", "core.users", user_id)
    return {"temporary_password": password}


@router.get("/roles")
def roles(db: DB, user: CurrentUser):
    if user.level("admin.users") < VIEW:
        user.require("admin.permissions")
    return many(db, "SELECT * FROM core.roles ORDER BY id")


@router.post("/roles", status_code=201)
def create_role(body: RoleIn, db: DB, user: CurrentUser):
    user.require("admin.permissions", EDIT)
    name = body.name.strip()
    key = re.sub(r"[^A-Z0-9]+", "_", name.upper()).strip("_")
    if not key:
        fail("name", "Enter a role name using English letters or numbers")
    try:
        role_id = one(db, "INSERT INTO core.roles (role_key, name) VALUES (%s, %s) RETURNING id", (key[:40], name[:60]))["id"]
    except errors.UniqueViolation:
        fail("name", "This role already exists")
    if body.copy_from:
        db.execute("INSERT INTO core.role_pages (role_id, page_key, level) SELECT %s, page_key, level FROM core.role_pages WHERE role_id = %s",
                   (role_id, body.copy_from))
    audit(db, user.id, "create", "core.roles", role_id, new={"name": name})
    return {"id": role_id}


@router.get("/permissions/{kind}/{target_id}")
def permissions(kind: str, target_id: int, db: DB, user: CurrentUser):
    user.require("admin.permissions")
    pages = many(db, "SELECT key, module, label FROM core.pages WHERE NOT admin_only ORDER BY sort_order")
    if kind == "role":
        role = one(db, "SELECT role_key FROM core.roles WHERE id = %s", (target_id,))
        if not role:
            raise HTTPException(404, "Role not found")
        own = {r["page_key"]: r["level"] for r in many(db, "SELECT page_key, level FROM core.role_pages WHERE role_id = %s", (target_id,))}
        locked = role["role_key"] == "ADMIN"
        return {"locked": locked, "pages": [{**p, "level": EDIT if locked else own.get(p["key"], 0)} for p in pages]}
    if kind == "user":
        locked, effective = effective_levels(db, target_id)
        from_role = {r["page_key"]: r["level"] for r in many(db, "SELECT rp.page_key, max(rp.level) AS level FROM core.role_pages rp JOIN core.user_roles ur ON ur.role_id = rp.role_id WHERE ur.user_id = %s GROUP BY 1", (target_id,))}
        own = {r["page_key"]: r["level"] for r in many(db, "SELECT page_key, level FROM core.user_pages WHERE user_id = %s", (target_id,))}
        return {"locked": locked, "pages": [{**p, "level": effective[p["key"]], "role_level": from_role.get(p["key"], 0), "override": own.get(p["key"])} for p in pages]}
    raise HTTPException(404, "Unknown type")


@router.put("/permissions/{kind}/{target_id}")
def save_permissions(kind: str, target_id: int, body: Permissions, db: DB, user: CurrentUser):
    user.require("admin.permissions", EDIT)
    if kind not in ("role", "user"):
        raise HTTPException(404, "Unknown type")
    allowed = {r["key"] for r in many(db, "SELECT key FROM core.pages WHERE NOT admin_only")}
    if set(body.levels) - allowed:
        raise HTTPException(422, "Admin pages cannot be granted")
    if any(v not in (None, 0, 1, 2) for v in body.levels.values()):
        raise HTTPException(422, "Unknown access level")
    if kind == "role":
        role = one(db, "SELECT role_key FROM core.roles WHERE id = %s", (target_id,))
        if not role or role["role_key"] == "ADMIN":
            raise HTTPException(409, "Admin always has full access")
    old = many(db, f"SELECT page_key, level FROM core.{kind}_pages WHERE {kind}_id = %s", (target_id,))
    for page, level in body.levels.items():
        db.execute(f"DELETE FROM core.{kind}_pages WHERE {kind}_id = %s AND page_key = %s", (target_id, page))
        if level is not None and not (kind == "role" and level == 0):
            db.execute(f"INSERT INTO core.{kind}_pages ({kind}_id, page_key, level) VALUES (%s, %s, %s)", (target_id, page, level))
    audit(db, user.id, "permissions", f"core.{kind}_pages", target_id, {r["page_key"]: r["level"] for r in old}, body.levels)
    return {"ok": True}


@router.get("/shares")
def shares(db: DB, user: CurrentUser):
    user.require("admin.sharing")
    return many(db, "SELECT s.*, o.full_name AS owner_name, u.full_name AS user_name FROM core.data_shares s "
                    "JOIN core.users o ON o.id = s.owner_id JOIN core.users u ON u.id = s.user_id ORDER BY o.full_name, u.full_name")


@router.post("/shares", status_code=201)
def add_share(body: Share, db: DB, user: CurrentUser):
    user.require("admin.sharing", EDIT)
    if body.owner_id == body.user_id:
        fail("user_id", "Choose a different user")
    if body.module not in ("personal", "farm", "rent"):
        fail("module", "Choose a module")
    db.execute("INSERT INTO core.data_shares (owner_id, user_id, module, can_edit) VALUES (%s,%s,%s,%s) "
               "ON CONFLICT (owner_id, user_id, module) DO UPDATE SET can_edit = EXCLUDED.can_edit",
               (body.owner_id, body.user_id, body.module, body.can_edit))
    audit(db, user.id, "share", "core.data_shares", new=body.model_dump())
    return {"ok": True}


@router.delete("/shares/{share_id}")
def remove_share(share_id: int, db: DB, user: CurrentUser):
    user.require("admin.sharing", EDIT)
    old = one(db, "DELETE FROM core.data_shares WHERE id = %s RETURNING *", (share_id,))
    audit(db, user.id, "unshare", "core.data_shares", share_id, old)
    return {"ok": True}


@router.get("/audit")
def audit_log(db: DB, user: CurrentUser, q: str = "", page: int = 1, size: int = 20):
    user.require("admin.audit")
    like = f"%{q.strip()}%"
    base = ("FROM core.audit_log a LEFT JOIN core.users u ON u.id = a.user_id WHERE a.table_name ILIKE %s OR a.action ILIKE %s "
            "OR COALESCE(u.full_name,'') ILIKE %s")
    total = one(db, f"SELECT count(*) AS n {base}", (like, like, like))["n"]
    rows = many(db, f"SELECT a.*, u.full_name AS user_name {base} ORDER BY a.id DESC LIMIT %s OFFSET %s",
                (like, like, like, min(size, 100), (max(page, 1) - 1) * min(size, 100)))
    return {"rows": rows, "total": total}


@router.get("/backups")
def backups(db: DB, user: CurrentUser):
    user.require("admin.backups")
    return many(db, "SELECT * FROM core.backup_log ORDER BY id DESC LIMIT 100")
