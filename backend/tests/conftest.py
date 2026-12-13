"""Runs against a disposable database whose name ends in _test (it is dropped and rebuilt).

  set TEST_DB_NAME=LS_Finance_test   (default)
  .venv\\Scripts\\python -m pytest
"""
import os

TEST_DB = os.environ.get("TEST_DB_NAME", "LS_Finance_test")
assert TEST_DB.lower().endswith("_test"), "Tests drop the database; its name must end in _test"
os.environ["DB_NAME"] = TEST_DB
os.environ.setdefault("JWT_SECRET", "test-secret-test-secret-test-secret-123")

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql

from app.core.config import settings
from app.core.security import hash_password
from app.main import app
from database.run_sql import apply_all

PASSWORD = "Passw0rd!x"


class Api:
    def __init__(self, client, token):
        self.client, self.headers = client, {"Authorization": f"Bearer {token}"}

    def get(self, url, status=200, **kw):
        return self._check(self.client.get("/api/v1" + url, headers=self.headers, **kw), status)

    def post(self, url, body=None, status=None, **kw):
        response = self.client.post("/api/v1" + url, headers=self.headers, **({"json": body or {}} if "files" not in kw else {}), **kw)
        return self._check(response, status or (response.status_code if response.status_code < 300 else 200))

    def put(self, url, body, status=200):
        return self._check(self.client.put("/api/v1" + url, headers=self.headers, json=body), status)

    def delete(self, url, status=200):
        return self._check(self.client.delete("/api/v1" + url, headers=self.headers), status)

    def add(self, key, status=None, **values):
        return self.post(f"/records/{key}", values, status)

    def rows(self, key, **params):
        return self.get(f"/records/{key}", params=params)["rows"]

    @staticmethod
    def _check(response, status):
        assert response.status_code == status, f"{response.request.method} {response.request.url} -> {response.status_code} {response.text}"
        return response.json() if "json" in response.headers.get("content-type", "") else response.content


@pytest.fixture(scope="session")
def client():
    with psycopg.connect(settings.dsn("postgres"), autocommit=True) as db:
        db.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(sql.Identifier(TEST_DB)))
    apply_all()
    with TestClient(app) as c:
        yield c


def make_user(client, username, role):
    with psycopg.connect(settings.dsn()) as db:
        user_id = db.execute("INSERT INTO core.users (username, full_name, password_hash, must_change_password) VALUES (%s,%s,%s,false) RETURNING id",
                             (username, username.title(), hash_password(PASSWORD))).fetchone()[0]
        if role:
            db.execute("INSERT INTO core.user_roles SELECT %s, id FROM core.roles WHERE role_key = %s", (user_id, role))
    token = client.post("/api/v1/auth/login", json={"username": username, "password": PASSWORD}).json()["token"]
    api = Api(client, token)
    api.id = user_id
    return api


@pytest.fixture(scope="session")
def admin(client):
    return make_user(client, "boss", "ADMIN")


@pytest.fixture(scope="session")
def farmer(client):
    return make_user(client, "ravi", "FARMER")


@pytest.fixture(scope="session")
def manager(client):
    return make_user(client, "meena", "PROPERTY")


@pytest.fixture(scope="session")
def person(client):
    return make_user(client, "kiran", "PERSONAL")


@pytest.fixture(scope="session")
def nobody(client):
    return make_user(client, "newbie", None)
