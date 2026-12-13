from typing import Annotated

from fastapi import Depends
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.core.config import settings

pool = ConnectionPool(kwargs={"row_factory": dict_row}, conninfo=settings.dsn(), min_size=1, max_size=10, open=False)


def get_db():
    # one request = one transaction: committed on success, rolled back on any error
    with pool.connection() as conn:
        yield conn


DB = Annotated[Connection, Depends(get_db, scope="function")]


def one(db: Connection, sql: str, params=()):
    return db.execute(sql, params).fetchone()


def many(db: Connection, sql: str, params=()):
    return db.execute(sql, params).fetchall()


def insert(db: Connection, table: str, values: dict) -> int:
    cols = ", ".join(values)
    marks = ", ".join(["%s"] * len(values))
    return db.execute(f"INSERT INTO {table} ({cols}) VALUES ({marks}) RETURNING id", list(values.values())).fetchone()["id"]


def update(db: Connection, table: str, row_id: int, values: dict):
    if values:
        sets = ", ".join(f"{c} = %s" for c in values)
        db.execute(f"UPDATE {table} SET {sets} WHERE id = %s", [*values.values(), row_id])
