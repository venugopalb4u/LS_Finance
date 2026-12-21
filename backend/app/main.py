from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.core.config import BACKEND_DIR, settings
from app.core.db import DB, pool
from app.core.security import CurrentUser, secret
from app.modules.admin import router as admin
from app.modules.auth import router as auth
from app.modules.farm import rules as _farm_rules  # noqa: F401  (registers the module's rules)
from app.modules.imports import router as imports
from app.modules.insights import router as insights
from app.modules.invoices import router as invoices
from app.modules.rent import rules as _rent_rules  # noqa: F401
from app.records import actions, engine, shared as _shared_rules  # noqa: F401

DOCS_DIR = BACKEND_DIR.parent / "docs"
WEB_DIR = BACKEND_DIR.parent / "frontend" / "dist"
DOCS = (("PROJECT_REPORT", "Project Report"), ("USER_GUIDE", "User Guide"), ("USE_CASES", "Use Cases"),
        ("WORKFLOWS", "Workflows"), ("DATA_MODEL", "Data Model"),
        ("IMPLEMENTATION_AND_DEPLOYMENT", "Implementation & Deployment"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    secret()                 # stop early when the setup is incomplete
    pool.open(wait=True, timeout=15)
    yield
    pool.close()


app = FastAPI(title="LS Finance API", version="1.0.0", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
                   allow_origin_regex=r"^https?://localhost$",   # the Android app's own page
                   allow_methods=["*"], allow_headers=["*"])

api = APIRouter(prefix="/api/v1")
for module in (auth, admin, engine, actions, invoices, insights, imports):
    api.include_router(module.router)


@api.get("/documents")
def documents(user: CurrentUser):
    user.require("docs")
    return [{"name": name, "title": title, "text": (DOCS_DIR / f"{name}.md").read_text(encoding="utf-8")}
            for name, title in DOCS if (DOCS_DIR / f"{name}.md").exists()]


@api.get("/health")
def health(db: DB):
    db.execute("SELECT 1")
    return {"ok": True}


app.include_router(api)


@app.get("/{path:path}", include_in_schema=False)
def website(path: str):
    """Serves the built website (frontend/dist) so one process can host everything."""
    if path.startswith("api/") or not WEB_DIR.exists():
        raise HTTPException(404, "Not found")
    target = (WEB_DIR / path).resolve()
    if path and target.is_file() and target.is_relative_to(WEB_DIR.resolve()):
        return FileResponse(target)
    return FileResponse(WEB_DIR / "index.html")
