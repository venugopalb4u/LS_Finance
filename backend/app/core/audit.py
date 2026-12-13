import json

HIDDEN = {"password_hash", "data"}


def audit(db, user_id: int | None, action: str, table: str, record_id=None, old: dict | None = None, new: dict | None = None):
    def dump(row):
        if row is None:
            return None
        return json.dumps({k: v for k, v in row.items() if k not in HIDDEN}, default=str)

    db.execute("INSERT INTO core.audit_log (user_id, action, table_name, record_id, old_data, new_data) VALUES (%s,%s,%s,%s,%s,%s)",
               (user_id, action, table, None if record_id is None else str(record_id), dump(old), dump(new)))
