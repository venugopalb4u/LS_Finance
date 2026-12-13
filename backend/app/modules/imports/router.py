"""Excel import: download a template, preview with errors, then import. Uses the same checks as the forms."""
from datetime import date, datetime
from io import BytesIO

from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import Response
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font

from app.core.audit import audit
from app.core.db import DB, many
from app.core.security import EDIT, CurrentUser
from app.records.engine import create_record, require, resource
from app.records.registry import LOOKUPS

router = APIRouter(tags=["import"])
MAX_ROWS = 2000
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def importable(user, key: str):
    res = resource(key)
    user.require("import", EDIT)
    require(user, res, EDIT)
    if not res.importable:
        raise HTTPException(404, "Import is not available for this page")
    return res


def choices(db, user, res, f) -> list[dict]:
    owners = user.owners(res.module, write=True)
    return many(db, f"SELECT * FROM ({LOOKUPS[f.ref]}) q WHERE %s::bigint[] IS NULL OR owner_id IS NULL OR owner_id = ANY(%s) ORDER BY label", (owners, owners))


def by_name(user, rows) -> dict:
    """label -> id. Your own record wins; a name used by several other owners maps to None."""
    found: dict[str, list] = {}
    for c in rows:
        found.setdefault(c["label"].strip().lower(), []).append(c)
    out = {}
    for label, matches in found.items():
        mine = [c for c in matches if c["owner_id"] == user.id] or matches
        out[label] = mine[0]["id"] if len(mine) == 1 else None
    return out


@router.get("/import/{key}/template")
def template(key: str, db: DB, user: CurrentUser):
    res = importable(user, key)
    fields = [f for f in res.fields if f.form]
    book = Workbook()
    sheet = book.active
    sheet.title = "Data"
    help_sheet = book.create_sheet("Allowed values")
    for col, f in enumerate(fields, 1):
        cell = sheet.cell(1, col, f.label + (" *" if f.required else ""))
        cell.font = Font(bold=True)
        sheet.column_dimensions[cell.column_letter].width = 22
        values = [label for _, label in f.options] if f.type == "select" else [c["label"] for c in choices(db, user, res, f)] if f.type == "ref" else \
            ["Yes", "No"] if f.type == "bool" else ["YYYY-MM-DD"] if f.type == "date" else []
        help_sheet.cell(1, col, f.label).font = Font(bold=True)
        help_sheet.column_dimensions[cell.column_letter].width = 28
        for row, v in enumerate(values, 2):
            help_sheet.cell(row, col, v)
    out = BytesIO()
    book.save(out)
    return Response(out.getvalue(), media_type=XLSX, headers={"Content-Disposition": f'attachment; filename="{key}-template.xlsx"'})


@router.post("/import/{key}")
def upload(key: str, file: UploadFile, db: DB, user: CurrentUser, commit: bool = False):
    res = importable(user, key)
    content = file.file.read(3 * 1024 * 1024 + 1)
    if len(content) > 3 * 1024 * 1024:
        raise HTTPException(413, "The file is larger than 3 MB")
    try:
        sheet = load_workbook(BytesIO(content), read_only=True, data_only=True).worksheets[0]
        rows = list(sheet.iter_rows(values_only=True))
    except Exception:
        raise HTTPException(422, "This is not a readable Excel (.xlsx) file")
    if len(rows) < 2:
        raise HTTPException(422, "The file has no data rows")
    if len(rows) > MAX_ROWS + 1:
        raise HTTPException(422, f"Import at most {MAX_ROWS} rows at a time")
    by_label = {f.label.lower(): f for f in res.fields if f.form}
    columns = [by_label.get(str(h or "").replace("*", "").strip().lower()) for h in rows[0]]
    missing = [f.label for f in by_label.values() if f.required and f not in columns and f.default in (None, "today")]
    if missing:
        raise HTTPException(422, "Missing columns: " + ", ".join(missing))
    refs = {f.name: by_name(user, choices(db, user, res, f)) for f in columns if f and f.type == "ref"}

    errors, good, preview = [], 0, []
    with db.transaction(force_rollback=not commit):
        for number, values in enumerate(rows[1:], 2):
            if all(v in (None, "") for v in values):
                continue
            body, problem = {}, None
            for f, v in zip(columns, values):
                if not f or v in (None, ""):
                    continue
                if isinstance(v, (datetime, date)):
                    v = v.strftime("%Y-%m-%d")
                if isinstance(v, float) and v.is_integer():
                    v = int(v)                              # Excel stores mobile numbers as 9000000001.0
                if f.type == "ref":
                    name = str(v).strip().lower()
                    found = refs[f.name].get(name)
                    if not found:
                        problem = f"{f.label} '{v}' " + ("is used by more than one owner" if name in refs[f.name] else "was not found")
                    v = found
                body[f.name] = str(v) if f.type in ("text", "tel", "textarea") else v
            if not problem:
                try:
                    with db.transaction():          # a bad row does not undo the good ones
                        create_record(db, user, res, body)
                except HTTPException as e:
                    problem = e.detail["message"] if isinstance(e.detail, dict) else str(e.detail)
            if problem:
                errors.append({"row": number, "message": problem})
            else:
                good += 1
            if len(preview) < 10:
                preview.append({"row": number, "values": [str(v) if v is not None else "" for v in values], "error": problem})
        if commit and errors:
            raise HTTPException(422, f"{len(errors)} rows have errors. Nothing was imported")
        if commit:
            audit(db, user.id, "import", res.table, new={"rows": good})
    return {"headers": [str(h or "") for h in rows[0]], "preview": preview, "ok_rows": good, "errors": errors[:100], "imported": commit}
