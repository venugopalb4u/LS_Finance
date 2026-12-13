"""Passwords, tokens, the signed-in user and the two access checks: page permission and data ownership."""
import secrets
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Annotated

import bcrypt
import jwt
from fastapi import Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings
from app.core.db import DB, many, one

NONE, VIEW, EDIT = 0, 1, 2
MODULES = ("personal", "farm", "rent")
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode()[:72], bcrypt.gensalt()).decode()


def check_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode()[:72], hashed.encode())


def temp_password() -> str:
    return "Ls-" + secrets.token_urlsafe(7)


def secret() -> str:
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("JWT_SECRET in backend/.env must be at least 32 characters. Run setup-db.cmd.")
    return settings.jwt_secret


def make_token(user_id: int, version: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=settings.token_hours)
    return jwt.encode({"sub": str(user_id), "ver": version, "exp": exp}, secret(), algorithm="HS256")


def held_roles(db, user_id: int) -> list[dict]:
    return many(db, "SELECT r.id, r.role_key, r.name FROM core.user_roles ur JOIN core.roles r ON r.id = ur.role_id WHERE ur.user_id = %s ORDER BY r.id", (user_id,))


def switchable_roles(db, user_id: int) -> list[dict]:
    """Roles the user may act as: their own, or every role for an Admin (who can do all of it anyway)."""
    held = held_roles(db, user_id)
    if any(r["role_key"] == "ADMIN" for r in held):
        return many(db, "SELECT id, role_key, name FROM core.roles ORDER BY id")
    return held


def effective_levels(db, user_id: int, acting: dict | None = None) -> tuple[bool, dict[str, int]]:
    """Highest level among the user's roles, then settings made for this user. Admin pages: Admin role only.
    With `acting`, only that role counts; a user setting may still remove a page, or add one inside the role's modules."""
    roles = [acting] if acting else held_roles(db, user_id)
    pages = many(db, "SELECT key, module, admin_only FROM core.pages ORDER BY sort_order")
    if any(r["role_key"] == "ADMIN" for r in roles):
        return True, {p["key"]: EDIT for p in pages}
    levels = {p["key"]: NONE for p in pages}
    for r in many(db, "SELECT page_key, max(level) AS level FROM core.role_pages WHERE role_id = ANY(%s) GROUP BY page_key", ([r["id"] for r in roles],)):
        levels[r["page_key"]] = r["level"]
    own_modules = {p["module"] for p in pages if levels[p["key"]]}
    module_of = {p["key"]: p["module"] for p in pages}
    for r in many(db, "SELECT page_key, level FROM core.user_pages WHERE user_id = %s", (user_id,)):
        if not acting or r["level"] < levels[r["page_key"]] or module_of[r["page_key"]] in own_modules:
            levels[r["page_key"]] = r["level"]
    for p in pages:
        if p["admin_only"]:
            levels[p["key"]] = NONE
    return False, levels


@dataclass
class User:
    id: int
    username: str
    full_name: str
    language: str
    upi_id: str | None
    must_change_password: bool
    is_admin: bool
    levels: dict[str, int] = field(default_factory=dict)
    read: dict[str, set[int]] = field(default_factory=dict)
    write: dict[str, set[int]] = field(default_factory=dict)
    active_role: int | None = None     # set while acting as one role
    theme: str = "blue"

    def level(self, page: str) -> int:
        return self.levels.get(page, NONE)

    def require(self, page: str, level: int = VIEW):
        if self.level(page) < level:
            raise HTTPException(403, "You do not have access")

    def has_module(self, module: str) -> bool:
        return any(v > 0 for k, v in self.levels.items() if k.startswith(module + "."))

    def owners(self, module: str, write: bool = False) -> list[int] | None:
        """Owner ids whose records may be used. None means everyone (Admin)."""
        if self.is_admin:
            return None
        return sorted((self.write if write else self.read).get(module, {self.id}))

    def may_use(self, module: str, owner_id: int | None, write: bool = False) -> bool:
        allowed = self.owners(module, write)
        return allowed is None or owner_id in allowed


def load_user(db, user_id: int, role_id: int | None = None) -> User:
    row = one(db, "SELECT * FROM core.users WHERE id = %s", (user_id,))
    # a role the user may not use is ignored; acting as Admin is the same as not acting
    acting = next((r for r in switchable_roles(db, user_id) if r["id"] == role_id and r["role_key"] != "ADMIN"), None) if role_id else None
    is_admin, levels = effective_levels(db, user_id, acting)
    user = User(row["id"], row["username"], row["full_name"], row["language"], row["upi_id"],
                row["must_change_password"], is_admin, levels)
    user.active_role = acting["id"] if acting else None
    user.theme = row["theme"]
    for m in MODULES:
        user.read[m], user.write[m] = {user.id}, {user.id}
    for s in many(db, "SELECT owner_id, module, can_edit FROM core.data_shares WHERE user_id = %s", (user_id,)):
        user.read[s["module"]].add(s["owner_id"])
        if s["can_edit"]:
            user.write[s["module"]].add(s["owner_id"])
    return user


def any_user(db: DB, cred: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
             x_active_role: Annotated[int | None, Header()] = None) -> User:
    """Signed in, possibly still using a temporary password."""
    try:
        data = jwt.decode(cred.credentials if cred else "", secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Please sign in again")
    row = one(db, "SELECT is_active, token_version FROM core.users WHERE id = %s", (int(data["sub"]),))
    if not row or not row["is_active"] or row["token_version"] != data["ver"]:
        raise HTTPException(401, "Please sign in again")
    return load_user(db, int(data["sub"]), x_active_role)     # permissions are read on every request


def current_user(user: Annotated[User, Depends(any_user)]) -> User:
    if user.must_change_password:
        raise HTTPException(403, "Change your temporary password first")
    return user


CurrentUser = Annotated[User, Depends(current_user)]
AnyUser = Annotated[User, Depends(any_user)]
