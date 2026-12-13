"""Database backup and restore test.

  python database\\backup.py            dated backup, copy to BACKUP_COPY_DIR, remove backups older than 30 days
  python database\\backup.py restore    restore the newest backup into <db>_restore_test and check it
"""
import os
import shutil
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import psycopg
from psycopg import sql

from app.core.config import settings

FOLDER = Path(__file__).resolve().parent / "backups"


def tool(name: str, *args: str):
    env = {**os.environ, "PGSSLMODE": settings.db_sslmode}
    if settings.db_password:
        env["PGPASSWORD"] = settings.db_password
    exe = Path(settings.pg_bin) / name
    result = subprocess.run([str(exe), "-h", settings.db_host, "-p", str(settings.db_port), "-U", settings.db_user, *args],
                            env=env, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip()[:450])


def log(kind: str, file: str, ok: bool, message: str):
    with psycopg.connect(settings.dsn()) as db:
        db.execute("INSERT INTO core.backup_log (kind, file_name, ok, message) VALUES (%s,%s,%s,%s)", (kind, file, ok, message[:500]))


def backup():
    FOLDER.mkdir(exist_ok=True)
    target = FOLDER / f"{settings.db_name}_{datetime.now():%Y-%m-%d_%H%M%S}.dump"
    tool("pg_dump", "-d", settings.db_name, "-F", "c", "-f", str(target))
    message = "Saved on this PC only. Set BACKUP_COPY_DIR in .env to keep a second copy"
    if settings.backup_copy_dir:
        Path(settings.backup_copy_dir).mkdir(parents=True, exist_ok=True)
        shutil.copy2(target, settings.backup_copy_dir)
        message = f"Saved, and copied to {settings.backup_copy_dir}"
    limit = datetime.now() - timedelta(days=30)
    for old in FOLDER.glob(f"{settings.db_name}_*.dump"):
        if datetime.fromtimestamp(old.stat().st_mtime) < limit:
            old.unlink()
    log("backup", target.name, True, message)
    print(f"{target.name}: {message}")


def restore_test():
    files = sorted(FOLDER.glob(f"{settings.db_name}_*.dump"))
    if not files:
        raise RuntimeError("No backup to restore. Run a backup first")
    test_db = f"{settings.db_name}_restore_test"
    with psycopg.connect(settings.dsn("postgres"), autocommit=True) as db:
        db.execute(sql.SQL("DROP DATABASE IF EXISTS {}").format(sql.Identifier(test_db)))
        db.execute(sql.SQL("CREATE DATABASE {} TEMPLATE template0 ENCODING 'UTF8'").format(sql.Identifier(test_db)))
    tool("pg_restore", "-d", test_db, "--no-owner", str(files[-1]))
    with psycopg.connect(settings.dsn(test_db)) as db:
        users = db.execute("SELECT count(*) FROM core.users").fetchone()[0]
    message = f"Restored into {test_db}; {users} users found"
    log("restore", files[-1].name, True, message)
    print(message)


if __name__ == "__main__":
    kind = "restore" if sys.argv[1:] == ["restore"] else "backup"
    try:
        restore_test() if kind == "restore" else backup()
    except Exception as e:
        print(f"{kind.upper()} FAILED: {e}")
        try:
            log(kind, "", False, str(e))
        finally:
            sys.exit(1)
