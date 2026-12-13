@echo off
cd /d "%~dp0backend"
.venv\Scripts\python database\run_sql.py || exit /b 1
.venv\Scripts\uvicorn app.main:app --reload --port 8100
