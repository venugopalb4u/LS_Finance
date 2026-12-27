# LS Finance API image (same approach as LS Stocks and LS Nursery: GitHub builds it, Azure Container Apps runs it).
# Build context is the repository root (see .github/workflows/deploy-backend.yml), so the docs shown in the app are included.
FROM python:3.12-slim
WORKDIR /app/backend
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ /app/backend/
COPY docs/ /app/docs/
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/v1/health', timeout=8)"
# Applies any new database scripts (each runs once, recorded in core.schema_migrations), then starts the API.
CMD ["sh", "-c", "python database/run_sql.py && exec python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"]
