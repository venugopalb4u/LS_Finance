from conftest import PASSWORD, Api, make_user

from app.records.registry import RESOURCES


def test_signed_out_is_refused(client):
    assert client.get("/api/v1/records/personal.accounts").status_code == 401


def test_user_without_role_sees_nothing(nobody):
    for res in RESOURCES:
        nobody.get(f"/records/{res.key}", status=403)
    assert nobody.get("/meta")["resources"] == []
    assert nobody.get("/search", params={"q": "ab"}) == []
    assert nobody.get("/attention") == []
    nobody.get("/documents", status=403)


def test_roles_limit_modules(person, farmer, manager):
    person.get("/records/rent.tenants", status=403)
    person.get("/lookup/rent.buildings", status=403)
    farmer.get("/records/rent.leases", status=403)
    manager.get("/records/farm.fields", status=403)
    manager.get("/records/personal.transactions", status=403)
    person.get("/records/farm.invoices", status=403)
    for page in ("users", "roles", "shares", "audit", "backups"):
        manager.get(f"/admin/{page}", status=403)


def test_each_user_sees_only_own_data_until_shared(admin, farmer, client):
    other = make_user(client, "sita", "FARMER")
    farm = farmer.add("farm.farms", name="North land", acres=5)
    assert other.rows("farm.farms") == []
    other.get(f"/records/farm.farms/{farm['id']}", status=404)
    other.put(f"/records/farm.farms/{farm['id']}", {"name": "x"}, status=404)
    other.delete(f"/records/farm.farms/{farm['id']}", status=404)
    other.add("farm.fields", status=422, farm_id=farm["id"], name="Sneaky", acres=1)
    other.add("farm.farms", status=403, name="For someone else", acres=1, owner_id=farmer.id)

    admin.post("/admin/shares", {"owner_id": farmer.id, "user_id": other.id, "module": "farm", "can_edit": False})
    assert [f["name"] for f in other.rows("farm.farms")] == ["North land"]
    other.put(f"/records/farm.farms/{farm['id']}", {"name": "x"}, status=404)       # view only
    admin.post("/admin/shares", {"owner_id": farmer.id, "user_id": other.id, "module": "farm", "can_edit": True})
    other.put(f"/records/farm.farms/{farm['id']}", {"name": "North land 2"})


def test_permission_changes_apply_on_next_request(admin, client):
    user = make_user(client, "gopal", "ACCOUNTANT")
    user.get("/records/rent.tenants")
    user.add("rent.tenants", status=403, name="A", mobile="9000000000")            # view only
    admin.put(f"/admin/permissions/user/{user.id}", {"levels": {"rent.tenants": 0}})
    user.get("/records/rent.tenants", status=403)
    admin.put(f"/admin/permissions/user/{user.id}", {"levels": {"rent.tenants": 2}})
    user.add("rent.tenants", name="A", mobile="9000000000")
    admin.put(f"/admin/permissions/user/{user.id}", {"levels": {"rent.tenants": None}})
    user.add("rent.tenants", status=403, name="B", mobile="9000000000")
    admin.put(f"/admin/permissions/user/{user.id}", {"levels": {"admin.users": 2}}, status=422)


def test_admin_safety(admin):
    roles = {r["role_key"]: r["id"] for r in admin.get("/admin/roles")}
    admin.put(f"/admin/permissions/role/{roles['ADMIN']}", {"levels": {"docs": 0}}, status=409)
    admin.put(f"/admin/users/{admin.id}", {"username": "boss", "full_name": "Boss", "role_ids": []}, status=409)
    admin.put(f"/admin/users/{admin.id}", {"username": "boss", "full_name": "Boss", "is_active": False, "role_ids": [roles["ADMIN"]]}, status=409)


def test_new_user_must_change_password_and_lockout(admin, client):
    made = admin.post("/admin/users", {"username": "temp.user", "full_name": "Temp", "role_ids": []})
    token = client.post("/api/v1/auth/login", json={"username": "temp.user", "password": made["temporary_password"]}).json()["token"]
    api = Api(client, token)
    api.get("/meta", status=403)
    new_token = api.post("/auth/password", {"current": made["temporary_password"], "new": PASSWORD})["token"]
    api.get("/me", status=401)                       # old token stops working
    Api(client, new_token).get("/meta")
    for _ in range(5):
        assert client.post("/api/v1/auth/login", json={"username": "temp.user", "password": "wrong"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"username": "temp.user", "password": PASSWORD}).status_code == 429


def test_audit_never_stores_passwords(admin):
    assert "password_hash" not in str(admin.get("/admin/audit", params={"size": 100}))


def test_act_as_role(admin, farmer, client):
    roles = {r["role_key"]: r["id"] for r in admin.get("/admin/roles")}
    assert len(admin.get("/me")["roles"]) >= 5
    acting = Api(client, admin.headers["Authorization"].split()[1])
    acting.headers["X-Active-Role"] = str(roles["FARMER"])
    me = acting.get("/me")
    assert me["active_role"] == roles["FARMER"] and not me["is_admin"] and me["levels"]["admin.users"] == 0
    acting.get("/admin/users", status=403)
    acting.get("/records/rent.tenants", status=403)
    farmer.add("farm.farms", name="Only the farmer's", acres=1)
    assert acting.rows("farm.farms") == []                     # own records only, not everyone's
    assert admin.rows("farm.farms")

    both = make_user(client, "two.roles", "FARMER")
    admin.put(f"/admin/users/{both.id}", {"username": "two.roles", "full_name": "Two", "role_ids": [roles["FARMER"], roles["PROPERTY"]]})
    both.get("/records/rent.tenants")
    both.get("/records/farm.farms")
    both.headers["X-Active-Role"] = str(roles["PROPERTY"])
    both.get("/records/rent.tenants")
    both.get("/records/farm.farms", status=403)
    both.headers["X-Active-Role"] = str(roles["ADMIN"])        # not their role: ignored, no extra rights
    assert both.get("/me")["active_role"] is None
    both.get("/admin/users", status=403)


def test_each_user_keeps_a_theme(farmer, manager):
    assert farmer.get("/me")["theme"] == "blue"
    farmer.put("/me", {"full_name": "Ravi", "theme": "navy"})
    assert farmer.get("/me")["theme"] == "navy" and manager.get("/me")["theme"] == "blue"
    farmer.put("/me", {"full_name": "Ravi"})                                   # other changes keep it
    assert farmer.get("/me")["theme"] == "navy"
    farmer.put("/me", {"full_name": "Ravi", "theme": "green"}, status=422)
