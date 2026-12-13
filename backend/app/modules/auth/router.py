from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.audit import audit
from app.core.db import DB, many, one, pool
from app.core.errors import fail
from app.core.security import AnyUser, CurrentUser, User, check_password, hash_password, make_token, switchable_roles
from app.records.registry import RESOURCES

router = APIRouter(tags=["sign in"])
MAX_ATTEMPTS, LOCK_MINUTES = 5, 15
THEMES = ("blue", "navy", "indigo")


class Login(BaseModel):
    username: str
    password: str


class Password(BaseModel):
    current: str
    new: str


class Profile(BaseModel):
    full_name: str
    language: str = "en"
    upi_id: str = ""
    theme: str | None = None


@router.post("/auth/login")
def login(body: Login, db: DB):
    name = body.username.strip().lower()
    row = one(db, "SELECT * FROM core.users WHERE lower(username) = %s OR mobile = %s OR lower(email) = %s ORDER BY (lower(username) = %s) DESC LIMIT 1",
              (name, name, name, name))
    wrong = HTTPException(401, "Wrong user name or password")
    if not row or not row["is_active"]:
        raise wrong
    now = datetime.now(timezone.utc)
    if row["locked_until"] and row["locked_until"] > now:
        raise HTTPException(429, f"Too many wrong passwords. Try again after {LOCK_MINUTES} minutes")
    if not check_password(body.password, row["password_hash"]):
        attempts = row["failed_attempts"] + 1
        locked = now + timedelta(minutes=LOCK_MINUTES) if attempts >= MAX_ATTEMPTS else None
        with pool.connection() as own:            # saved even though this request fails
            own.execute("UPDATE core.users SET failed_attempts = %s, locked_until = %s WHERE id = %s",
                        (0 if locked else attempts, locked, row["id"]))
        raise wrong
    db.execute("UPDATE core.users SET failed_attempts = 0, locked_until = NULL WHERE id = %s", (row["id"],))
    audit(db, row["id"], "login", "core.users", row["id"])
    return {"token": make_token(row["id"], row["token_version"])}


def describe(db, user: User) -> dict:
    return {"id": user.id, "username": user.username, "full_name": user.full_name, "language": user.language, "upi_id": user.upi_id, "theme": user.theme,
            "must_change_password": user.must_change_password, "is_admin": user.is_admin, "levels": user.levels,
            "active_role": user.active_role, "roles": [{"id": r["id"], "key": r["role_key"], "name": r["name"]} for r in switchable_roles(db, user.id)],
            "pages": many(db, "SELECT key, module, label FROM core.pages ORDER BY sort_order")}


@router.get("/me")
def me(db: DB, user: AnyUser):
    return describe(db, user)


@router.get("/meta")
def meta(db: DB, user: CurrentUser):
    """Screen definitions, only for the pages this user may open."""
    owners = many(db, "SELECT id, full_name FROM core.users WHERE is_active ORDER BY full_name")
    return {
        "resources": [
            {"key": r.key, "page": r.page, "title": r.title, "singular": r.singular, "hint": r.hint, "date": bool(r.date), "create": r.create,
             "edit": r.edit, "delete": r.delete, "soft": r.soft, "importable": r.importable, "attachments": r.attachments, "steps": r.steps,
             "next": r.next, "actions": [{**a, "fields": [vars(f) for f in a["fields"]]} for a in r.actions],
             "fields": [vars(f) for f in r.fields], "computed": [{"name": n, "label": lab, "type": t} for n, (lab, t, _) in r.computed.items()],
             "filters": r.filters, "choices": r.choices, "split": r.split}
            for r in RESOURCES if user.level(r.page) > 0 and (r.page != "invoices" or user.has_module(r.module))
        ],
        "owners": {m: [o for o in owners if user.may_use(m, o["id"], write=True)] for m in ("personal", "farm", "rent")},
    }


@router.post("/auth/password")
def change_password(body: Password, db: DB, user: AnyUser):
    row = one(db, "SELECT * FROM core.users WHERE id = %s", (user.id,))
    if not check_password(body.current, row["password_hash"]):
        fail("current", "Current password is wrong")
    if len(body.new) < 8 or body.new.isalpha() or body.new.isdigit():
        fail("new", "Use at least 8 characters with letters and numbers")
    if body.new == body.current:
        fail("new", "Choose a different password")
    db.execute("UPDATE core.users SET password_hash = %s, must_change_password = false, token_version = token_version + 1 WHERE id = %s",
               (hash_password(body.new), user.id))
    audit(db, user.id, "password", "core.users", user.id)
    return {"token": make_token(user.id, row["token_version"] + 1)}


@router.put("/me")
def save_profile(body: Profile, db: DB, user: AnyUser):
    if not body.full_name.strip():
        fail("full_name", "Name is required")
    upi = body.upi_id.strip()
    if upi and "@" not in upi:
        fail("upi_id", "A UPI ID looks like name@bank")
    db.execute("UPDATE core.users SET full_name = %s, language = %s, upi_id = %s WHERE id = %s",
               (body.full_name.strip()[:120], "te" if body.language == "te" else "en", upi[:80] or None, user.id))
    if body.theme:
        if body.theme not in THEMES:
            fail("theme", "Unknown theme")
        db.execute("UPDATE core.users SET theme = %s WHERE id = %s", (body.theme, user.id))
    return {"ok": True}
