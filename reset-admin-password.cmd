@echo off
REM Forgotten admin password: prints a new temporary one
cd /d "%~dp0backend"
.venv\Scripts\python -m app.create_admin reset
pause
