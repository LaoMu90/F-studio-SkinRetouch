@echo off
chcp 65001 >nul
title Khoi chay F-studio tren Windows 11

cd /d "%~dp0.."

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] Vui long cai dat Node.js LTS (https://nodejs.org/) truoc khi chay F-studio.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Dang cai dat thu vien lan dau...
    call npm install --legacy-peer-deps
)

echo Dang khoi dong may chu F-studio tai http://localhost:3000 ...
start "" /B cmd /c "npm run dev"

timeout /t 4 /nobreak >nul

set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if exist "%EDGE%" (
    start "" "%EDGE%" --app=http://localhost:3000 --window-size=1440,920
) else if exist "%CHROME%" (
    start "" "%CHROME%" --app=http://localhost:3000 --window-size=1440,920
) else (
    start "" http://localhost:3000
)
