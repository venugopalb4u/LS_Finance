"""Runs the row and page buttons registered by the modules, and handles bill attachments."""
from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import Response

from app.core.audit import audit
from app.core.db import DB, insert, many, one
from app.core.security import EDIT, VIEW, CurrentUser
from app.records.engine import clean, get_row, require, resource
from app.records.hooks import ACTIONS

router = APIRouter(tags=["actions"])
MAX_FILE = 5 * 1024 * 1024
FILE_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}


def find_action(res, key: str, row: bool):
    for a in res.actions:
        if a["key"] == key and a["row"] == row and (res.key, key) in ACTIONS:
            return a, ACTIONS[res.key, key]
    raise HTTPException(404, "Unknown action")


@router.post("/actions/{key}/{name}")
def page_action(key: str, name: str, body: dict, db: DB, user: CurrentUser):
    res = resource(key)
    require(user, res, EDIT)
    spec, run = find_action(res, name, row=False)
    data = clean(spec["fields"], body)
    message = run(db, user, res, None, data)
    audit(db, user.id, name, res.table, new={k: str(v) for k, v in data.items()})
    return {"message": message}


@router.post("/actions/{key}/{row_id}/{name}")
def row_action(key: str, row_id: int, name: str, body: dict, db: DB, user: CurrentUser):
    res = resource(key)
    require(user, res, EDIT)
    spec, run = find_action(res, name, row=True)
    get_row(db, user, res, row_id, write=True)
    db.execute(f"SELECT 1 FROM {res.table} WHERE id = %s FOR UPDATE", (row_id,))
    row = get_row(db, user, res, row_id, write=True)          # read after locking
    if spec["when"]:
        column, allowed = spec["when"]
        if not (row[column] > 0 if allowed == ("positive",) else row[column] in allowed):
            raise HTTPException(409, "This is not possible for this record now")
    data = clean(spec["fields"], body)
    message = run(db, user, res, row, data)
    audit(db, user.id, name, res.table, row_id, new={k: str(v) for k, v in data.items()})
    return {"message": message}


def money_record(db, user, key: str, row_id: int, level: int):
    res = resource(key)
    if not res.attachments:
        raise HTTPException(404, "Attachments are not used here")
    require(user, res, level)
    return res, get_row(db, user, res, row_id, write=level == EDIT)


@router.get("/attachments/{key}/{row_id}")
def list_files(key: str, row_id: int, db: DB, user: CurrentUser):
    res, _ = money_record(db, user, key, row_id, VIEW)
    return many(db, f"SELECT id, file_name, content_type FROM {res.schema}.attachments WHERE record_id = %s ORDER BY id", (row_id,))


@router.post("/attachments/{key}/{row_id}", status_code=201)
def add_file(key: str, row_id: int, file: UploadFile, db: DB, user: CurrentUser):
    res, row = money_record(db, user, key, row_id, EDIT)
    content = file.file.read(MAX_FILE + 1)
    if len(content) > MAX_FILE:
        raise HTTPException(413, "The file is larger than 5 MB")
    if file.content_type not in FILE_TYPES:
        raise HTTPException(415, "Only photos (JPG, PNG, WEBP) and PDF files are allowed")
    file_id = insert(db, f"{res.schema}.attachments", {"owner_id": row["owner_id"], "record_id": row_id, "file_name": (file.filename or "bill")[:200],
                                                       "content_type": file.content_type, "data": content})
    audit(db, user.id, "attach", f"{res.schema}.attachments", file_id)
    return {"id": file_id}


@router.get("/attachments/{key}/{row_id}/{file_id}")
def get_file(key: str, row_id: int, file_id: int, db: DB, user: CurrentUser):
    res, _ = money_record(db, user, key, row_id, VIEW)
    f = one(db, f"SELECT * FROM {res.schema}.attachments WHERE id = %s AND record_id = %s", (file_id, row_id))
    if not f:
        raise HTTPException(404, "File not found")
    return Response(bytes(f["data"]), media_type=f["content_type"], headers={"X-Content-Type-Options": "nosniff"})
