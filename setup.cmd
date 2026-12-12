@echo off
REM Clean reinstall of backend packages, then runs start.cmd (which does the rest).
cd /d "%~dp0backend"
if exist node_modules rmdir /s /q node_modules
call "%~dp0start.cmd"
