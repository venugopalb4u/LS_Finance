"""Writes backend/.env on first setup. The database password is typed here and stays on this PC."""
import getpass
import secrets
from pathlib import Path

ENV = Path(__file__).resolve().parents[1] / ".env"


def main():
    if ENV.exists():
        print(".env already exists. Keeping it.")
        return
    host = input("PostgreSQL host [localhost]: ").strip() or "localhost"
    port = input("PostgreSQL port [5432]: ").strip() or "5432"
    user = input("PostgreSQL user [postgres]: ").strip() or "postgres"
    password = getpass.getpass("PostgreSQL password (not shown while typing): ")
    quoted = "'" + password.replace("\\", "\\\\").replace("'", "\\'") + "'"
    ENV.write_text(f"DB_HOST={host}\nDB_PORT={port}\nDB_USER={user}\nDB_PASSWORD={quoted}\nDB_NAME=LS_Finance\n"
                   f"JWT_SECRET={secrets.token_urlsafe(48)}\nBACKUP_COPY_DIR=\n", encoding="utf-8")
    print("Saved backend/.env")


if __name__ == "__main__":
    main()
