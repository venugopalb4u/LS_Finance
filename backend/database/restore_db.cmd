@echo off
REM Proves the newest backup can be restored, into a separate <db>_restore_test database
cd /d "%~dp0.."
.venv\Scripts\python database\backup.py restore
pause
