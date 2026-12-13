"""Where modules plug in their business rules and buttons.

    @on("before_save", "farm.sales")
    def sale_amount(db, res, data, old, row): ...        # row = old values updated with new ones

    @action("rent.leases", "move_out")
    def move_out(db, user, res, row, data) -> str: ...   # returns the message to show
"""
from collections import defaultdict

from app.core.errors import fail

_events = defaultdict(list)
ACTIONS: dict[tuple[str, str], object] = {}
SYSTEM_LINKS = ("payment_id", "loan_payment_id", "deposit_entry_id")


def on(event: str, *keys: str):
    def register(fn):
        for key in keys:
            _events[event, key].append(fn)
        return fn
    return register


def action(key: str, name: str):
    def register(fn):
        ACTIONS[key, name] = fn
        return fn
    return register


def guard_system_row(old: dict):
    if any(old.get(c) for c in SYSTEM_LINKS):
        fail("id", "This entry was created automatically. Change it from the payment, loan or deposit page")


def before_save(db, res, data: dict, old: dict | None):
    if old:
        guard_system_row(old)
    for fn in _events["before_save", res.key]:
        fn(db, res, data, old, {**(old or {}), **data})


def after_create(db, res, row: dict):
    for fn in _events["after_create", res.key]:
        fn(db, res, row)


def before_remove(db, res, old: dict):
    for fn in _events["before_remove", res.key]:
        fn(db, res, old)


def after_remove(db, res, old: dict):
    for fn in _events["after_remove", res.key]:
        fn(db, res, old)
