"""Creates the first Admin with a temporary password. Does nothing if an Admin already exists.

  python -m app.create_admin          first-time setup
  python -m app.create_admin reset    forgotten password: new temporary password for the user 'admin'
"""
import sys

import psycopg

from app.core.config import settings
from app.core.security import hash_password, temp_password


def show(password: str):
    print("\n  User name:           admin")
    print(f"  Temporary password:  {password}\n  You will be asked to change it at sign-in.\n")


def main(reset: bool = False):
    password = temp_password()
    with psycopg.connect(settings.dsn()) as db:
        if reset:
            done = db.execute("UPDATE core.users SET password_hash = %s, must_change_password = true, is_active = true, failed_attempts = 0, "
                              "locked_until = NULL, token_version = token_version + 1 WHERE lower(username) = 'admin'", (hash_password(password),))
            if not done.rowcount:
                sys.exit("There is no user named 'admin'. Ask another Admin to reset your password.")
            db.execute("INSERT INTO core.user_roles SELECT u.id, r.id FROM core.users u, core.roles r "
                       "WHERE lower(u.username) = 'admin' AND r.role_key = 'ADMIN' ON CONFLICT DO NOTHING")
        else:
            if db.execute("SELECT 1 FROM core.user_roles ur JOIN core.roles r ON r.id = ur.role_id WHERE r.role_key = 'ADMIN'").fetchone():
                print("An Admin already exists. Nothing changed.")
                return
            user_id = db.execute("INSERT INTO core.users (username, full_name, password_hash) VALUES ('admin', 'Administrator', %s) RETURNING id",
                                 (hash_password(password),)).fetchone()[0]
            db.execute("INSERT INTO core.user_roles SELECT %s, id FROM core.roles WHERE role_key = 'ADMIN'", (user_id,))
    show(password)


if __name__ == "__main__":
    main(sys.argv[1:] == ["reset"])
