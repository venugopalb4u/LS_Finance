@echo off
rem Same as run-backend.cmd, but other devices on your Wi-Fi (your phone) can reach it.
rem Use only on a network you trust. In the app, enter  http://<this PC's IP>:8100
cd /d "%~dp0backend"
.venv\Scripts\python database\run_sql.py || exit /b 1
.venv\Scripts\uvicorn app.main:app --host 0.0.0.0 --port 8100
