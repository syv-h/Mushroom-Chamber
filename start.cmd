@echo off
REM ==========================================================
REM  Mushroom Chamber - start everything (double-click me)
REM  Checks/repairs setup, then starts backend (:3333) and
REM  frontend (:5173) in their own windows and opens the browser.
REM  Close the two server windows to stop.
REM ==========================================================
setlocal
set ROOT=%~dp0

where node >nul 2>nul || (echo Node.js not found. Install Node 24+ from nodejs.org. & pause & exit /b 1)

echo ===== Checking backend =====
cd /d "%ROOT%backend"
if not exist node_modules\sqlite3 (
  echo Installing backend packages...
  call npm install || goto :fail
)
if not exist .env copy .env.example .env >nul
findstr /r /c:"^APP_KEY=..*" .env >nul || (
  echo Generating APP_KEY...
  call node ace generate:key || goto :fail
)
call node ace migration:run || goto :fail
call node ace db:seed || goto :fail

echo ===== Checking frontend =====
cd /d "%ROOT%frontend"
if not exist node_modules (
  echo Installing frontend packages...
  call npm install || goto :fail
)

echo ===== Starting servers =====
start "Mushroom BACKEND :3333" cmd /k "cd /d "%ROOT%backend" && npm run dev"
start "Mushroom FRONTEND :5173" cmd /k "cd /d "%ROOT%frontend" && npm run dev"
echo Waiting for servers to start...
timeout /t 10 /nobreak >nul
start "" http://localhost:5173
exit /b 0

:fail
echo.
echo *** START FAILED - scroll up for the first error and send it to Claude ***
pause
exit /b 1
