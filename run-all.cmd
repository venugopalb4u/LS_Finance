@echo off
start "LS Finance API" cmd /k "%~dp0run-backend.cmd"
start "LS Finance Web" cmd /k "%~dp0run-frontend.cmd"
