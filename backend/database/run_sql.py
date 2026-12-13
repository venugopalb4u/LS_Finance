"""Creates the database if missing and applies each SQL script once.

Order: schema/, seed/, migrations/ (once each, recorded), then views/ (re-applied every time).
Usage, from the backend folder:  .venv\\Scripts\\python database\\run_sql.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import psycopg
from psycopg import sql

from app.core.config import settings

ROOT = Path(__file__).resolve().parent


def ensure_database():
    try:
        psycopg.connect(settings.dsn()).close()
        return                                   # already there (also the case for cloud databases)
    except psycopg.OperationalError:
        pass
    with psycopg.connect(settings.dsn("postgres"), autocommit=True) as conn:
        if not conn.execute("SELECT 1 FROM pg_database WHERE datname = %s", (settings.db_name,)).fetchone():
            conn.execute(sql.SQL("CREATE DATABASE {} ENCODING 'UTF8' TEMPLATE template0")
                         .format(sql.Identifier(settings.db_name)))
            print(f"Created database {settings.db_name}")


def apply_all():
    ensure_database()
    with psycopg.connect(settings.dsn()) as conn:
        conn.execute("CREATE SCHEMA IF NOT EXISTS core")
        conn.execute("CREATE TABLE IF NOT EXISTS core.schema_migrations "
                     "(name VARCHAR(200) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())")
        done = {r[0] for r in conn.execute("SELECT name FROM core.schema_migrations")}
        for folder in ("schema", "seed", "migrations"):
            for path in sorted((ROOT / folder).glob("*.sql")):
                name = f"{folder}/{path.name}"
                if name in done:
                    continue
                conn.execute(path.read_text(encoding="utf-8"))
                conn.execute("INSERT INTO core.schema_migrations (name) VALUES (%s)", (name,))
                print(f"Applied {name}")
        for path in sorted((ROOT / "views").glob("*.sql")):
            conn.execute(path.read_text(encoding="utf-8"))
    print("Database is up to date.")


if __name__ == "__main__":
    apply_all()
