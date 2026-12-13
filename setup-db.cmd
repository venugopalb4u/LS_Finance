@echo off
REM First-time setup: Python packages, database, tables, first Admin login, website packages
cd /d "%~dp0backend"
set "PY=python"
if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
if not exist .venv "%PY%" -m venv .venv || goto :end
.venv\Scripts\pip install -q -r requirements.txt || goto :end
.venv\Scripts\python -m app.setup_env || goto :end
.venv\Scripts\python database\run_sql.py || goto :end
.venv\Scripts\python -m app.create_admin || goto :end
cd /d "%~dp0frontend"
if not exist node_modules call npm install
echo.
echo Setup finished. Run run-all.cmd and open http://localhost:5180
:end
pause
