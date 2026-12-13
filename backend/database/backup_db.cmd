@echo off
REM Dated backup, copy to BACKUP_COPY_DIR (see backend\.env), keeps 30 days.
REM Daily at 23:30:  schtasks /Create /SC DAILY /ST 23:30 /TN "LS_Finance DB Backup" /TR "\"%~f0\""
cd /d "%~dp0.."
.venv\Scripts\python database\backup.py
