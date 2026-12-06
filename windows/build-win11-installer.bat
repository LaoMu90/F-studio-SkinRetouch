@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title F-studio - Dong goi file cai dat Windows 11 (.exe)
color 0E

echo ============================================================
echo   F-studio - TRINH DONG GOI FILE CAI DAT WINDOWS 11 (.exe)
echo ============================================================
echo.

REM Luon chuyen ve thu muc chua file .bat nay (tranh loi C:\WINDOWS\system32 khi Run as administrator)
cd /d "%~dp0"

set "PROJECT_DIR="
if exist "%~dp0package.json" (
    set "PROJECT_DIR=%~dp0"
) else if exist "%~dp0..\package.json" (
    for %%I in ("%~dp0..") do set "PROJECT_DIR=%%~fI"
)

if "%PROJECT_DIR%"=="" (
    echo [HUONG DAN] Khong tim thay file package.json trong thu muc hien tai:
    echo   %CD%
    echo.
    echo Hay chon thu muc ma nguon F-studio ban da tai (Download ZIP) va giai nen...
    for /f "usebackq delims=" %%D in (`powershell -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'Chon thu muc goc ma nguon F-studio (noi chua file package.json)'; if ($f.ShowDialog() -eq 'OK') { Write-Output $f.SelectedPath }"`) do (
        set "PROJECT_DIR=%%D"
    )
)

if "%PROJECT_DIR%"=="" (
    echo [HUY] Ban chua chon thu muc ma nguon F-studio.
    echo Luu y: Neu chi muon cai dat nhanh F-studio len Windows 11 khong can tai ma nguon,
    echo hay dung file CaiDat-F-studio-Win11.bat trong muc "Cai dat Win 11".
    pause
    exit /b 1
)

cd /d "%PROJECT_DIR%"
if not exist "package.json" (
    echo [LOI] Thu muc "%PROJECT_DIR%" khong chua file package.json.
    echo Vui long tai ma nguon du an (Download ZIP), giai nen va chon dung thu muc goc.
    pause
    exit /b 1
)

if not exist "electron-builder.json" (
    echo [LOI] Thu muc "%PROJECT_DIR%" khong chua file electron-builder.json.
    echo Hay dam bao ban da tai phien ban ma nguon F-studio moi nhat.
    pause
    exit /b 1
)

echo Thu muc du an: %CD%
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] Chua cai dat Node.js tren may tinh Windows 11 nay.
    echo Vui long tai va cai dat Node.js LTS tai: https://nodejs.org/
    pause
    exit /b 1
)

set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo [1/4] Dang cai dat cac thu vien ung dung...
call npm install --legacy-peer-deps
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
call npm install --no-save --legacy-peer-deps electron electron-builder
if %errorlevel% neq 0 (
    echo [LOI] Khong the cai dat electron-builder.
    pause
    exit /b 1
)

echo.
echo [4/4] Dang tao file cai dat F-studio-Setup-1.0.0-Win11-x64.exe...
call npx electron-builder --win nsis --config electron-builder.json
if %errorlevel% neq 0 (
    echo [LOI] Dong goi file .exe that bai.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   HOAN TAT! File cai dat Windows 11 da duoc tao trong thu muc:
echo   %CD%\release\
echo ============================================================
if exist "%CD%\release" explorer "%CD%\release"
pause
