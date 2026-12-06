@echo off
chcp 65001 >nul
title F-studio - Tao File Cai Dat Windows 11 (.exe)
color 0E

echo ============================================================
echo   F-studio - TRINH DONG GOI FILE CAI DAT WINDOWS 11 (.exe)
echo ============================================================
echo.

cd /d "%~dp0.."

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] Chua cai dat Node.js tren may tinh Windows 11 nay.
    echo Vui long tai va cai dat Node.js LTS tai: https://nodejs.org/
    pause
    exit /b 1
)

echo [1/4] Dang cai dat cac thu vien ung dung...
call npm install
if %errorlevel% neq 0 (
    echo [LOI] Khong the cai dat thu vien npm.
    pause
    exit /b 1
)

echo.
echo [2/4] Dang bien dich ma nguon F-studio...
call npm run build
if %errorlevel% neq 0 (
    echo [LOI] Bien dich F-studio that bai.
    pause
    exit /b 1
)

echo.
echo [3/4] Dang cai dat Electron va trinh dong goi NSIS cho Windows 11...
call npm install --no-save electron electron-builder
if %errorlevel% neq 0 (
    echo [LOI] Khong the cai dat electron-builder.
    pause
    exit /b 1
)

echo.
echo [4/4] Dang tao file cai dat F-studio-Setup-Win11-x64.exe...
call npx electron-builder --win nsis --config electron-builder.json
if %errorlevel% neq 0 (
    echo [LOI] Dong goi file .exe that bai.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   HOAN TAT! File cai dat Windows 11 da duoc tao trong thu muc:
echo   %~dp0..\release\
echo ============================================================
explorer "%~dp0..\release"
pause
