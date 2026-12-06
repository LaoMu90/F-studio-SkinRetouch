import React from 'react';
import {CheckCircle2, Download, HardDriveDownload, Monitor, X} from 'lucide-react';

interface WindowsInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onTriggerPWAInstall: () => Promise<boolean>;
  onNotify: (msg: string) => void;
}

function downloadTextFile(content: string, filename: string) {
  // Use CRLF line endings so Windows 11 cmd.exe executes .bat cleanly
  const crlf = content.replace(/\r?\n/g, '\r\n');
  const blob = new Blob([crlf], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function buildWindows11InstallerBat(appUrl: string): string {
  return `@echo off
chcp 65001 >nul
title Cai dat F-studio cho Windows 11
color 0E

echo ============================================================
echo   CAI DAT UNG DUNG F-studio TREN WINDOWS 11
echo ============================================================
echo.

set "APP_URL=${appUrl}"
set "INSTALL_DIR=%LOCALAPPDATA%\\F-studio"
set "BROWSER_EXE="

if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
    set "BROWSER_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"
) else if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
    set "BROWSER_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"
) else if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
    set "BROWSER_EXE=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"
) else if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
    set "BROWSER_EXE=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"
)

if "%BROWSER_EXE%"=="" (
    echo [LOI] Khong tim thay Microsoft Edge hoac Google Chrome tren Windows 11.
    pause
    exit /b 1
)

if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo [1/3] Dang tao trinh khoi chay cua so doc lap F-studio...
(
    echo @echo off
    echo start "" "%BROWSER_EXE%" --app="%APP_URL%" --window-size=1440,920
) > "%INSTALL_DIR%\\F-studio.bat"

echo [2/3] Dang tao loi tat F-studio tren Desktop va Start Menu...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; ^
   $desktop = [Environment]::GetFolderPath('Desktop'); ^
   $startMenu = Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'; ^
   foreach ($dir in @($desktop, $startMenu)) { ^
     $sc = $ws.CreateShortcut((Join-Path $dir 'F-studio.lnk')); ^
     $sc.TargetPath = '%BROWSER_EXE%'; ^
     $sc.Arguments = '--app=%APP_URL% --window-size=1440,920'; ^
     $sc.WorkingDirectory = '%INSTALL_DIR%'; ^
     $sc.Description = 'F-studio - Chinh anh chan dung & chinh mau chuyen nghiep'; ^
     $sc.Save(); ^
   }"

echo [3/3] Dang khoi chay F-studio...
start "" "%BROWSER_EXE%" --app="%APP_URL%" --window-size=1440,920

echo.
echo ============================================================
echo   HOAN TAT! Ban co the mo F-studio tu Desktop hoac Start Menu.
echo ============================================================
timeout /t 4 >nul
`;
}

function buildWindows11ExeBuilderBat(): string {
  return `@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title F-studio - Dong goi file cai dat Windows 11 (.exe)
color 0E

echo ============================================================
echo   F-studio - DONG GOI FILE CAI DAT DOC LAP (.exe) WINDOWS 11
echo ============================================================
echo.

REM Luon chuyen ve thu muc chua file .bat nay (tranh loi C:\\WINDOWS\\system32 khi Run as administrator)
cd /d "%~dp0"

set "PROJECT_DIR="
if exist "%~dp0package.json" (
    set "PROJECT_DIR=%~dp0"
) else if exist "%~dp0..\\package.json" (
    for %%I in ("%~dp0..") do set "PROJECT_DIR=%%~fI"
)

if "%PROJECT_DIR%"=="" (
    echo [HUONG DAN] Khong tim thay file package.json trong thu muc hien tai:
    echo   %CD%
    echo.
    echo Hay chon thu muc ma nguon F-studio ban da tai (Download ZIP) va giai nen...
    for /f "usebackq delims=" %%D in (\`powershell -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'Chon thu muc goc ma nguon F-studio (noi chua file package.json)'; if ($f.ShowDialog() -eq 'OK') { Write-Output $f.SelectedPath }"\`) do (
        set "PROJECT_DIR=%%D"
    )
)

if "%PROJECT_DIR%"=="" (
    echo [HUY] Ban chua chon thu muc ma nguon F-studio.
    echo Luu y: Neu muon cai dat nhanh ngay lap tuc khong can tai ma nguon,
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
    echo Hay dam bao ban da tai ban ma nguon F-studio moi nhat.
    pause
    exit /b 1
)

echo Thu muc du an: %CD%
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] Can cai dat Node.js LTS truoc tai: https://nodejs.org/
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
echo [3/4] Dang cai dat Electron va trinh dong goi NSIS...
call npm install --no-save --legacy-peer-deps electron electron-builder
if %errorlevel% neq 0 (
    echo [LOI] Khong the cai dat electron-builder.
    pause
    exit /b 1
)

echo.
echo [4/4] Dang dong goi F-studio-Setup-1.0.0-Win11-x64.exe...
call npx electron-builder --win nsis --config electron-builder.json
if %errorlevel% neq 0 (
    echo [LOI] Dong goi file .exe that bai.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   HOAN TAT! File cai dat .exe nam trong thu muc:
echo   %CD%\\release\\
echo ============================================================
if exist "%CD%\\release" explorer "%CD%\\release"
pause
`;
}

export const WindowsInstallModal: React.FC<WindowsInstallModalProps> = ({
  isOpen,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  onTriggerPWAInstall,
  onNotify,
}) => {
  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleDownloadWin11Bat = () => {
    downloadTextFile(buildWindows11InstallerBat(appUrl), 'CaiDat-F-studio-Win11.bat');
    onNotify('Đã tải tệp CaiDat-F-studio-Win11.bat. Nhấp đúp để cài trên Windows 11.');
  };

  const handleDownloadExeBuilder = () => {
    downloadTextFile(buildWindows11ExeBuilderBat(), 'DongGoi-F-studio-EXE-Win11.bat');
    onNotify('Đã tải tệp đóng gói .exe cho Windows 11.');
  };

  const handleDirectInstall = async () => {
    const ok = await onTriggerPWAInstall();
    if (ok) {
      onNotify('Đã cài đặt F-studio thành ứng dụng trên thiết bị của bạn.');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="win11-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#141418] border border-[#27272E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#23232A]">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-4 h-4 text-[#E5B03B]" />
            <h2 id="win11-modal-title" className="text-[15px] font-semibold text-[#F4F4F6]">
              Cài đặt F-studio trên Windows 11
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại cài đặt"
            className="p-1.5 rounded-md text-[#8E8E9A] hover:text-[#F4F4F6] hover:bg-[#23232A] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isInstalled && (
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>F-studio đang chạy ở chế độ ứng dụng độc lập trên máy của bạn.</span>
            </div>
          )}

          {/* Option 1: Direct 1-click Windows 11 App (PWA) */}
          <div className="rounded-lg border border-[#27272E] bg-[#101014] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[13px] font-semibold text-[#F4F4F6]">
                1. Cài đặt trực tiếp 1 chạm (Edge / Chrome)
              </h3>
              <span className="text-[11px] text-[#E5B03B] font-medium shrink-0">Khuyên dùng</span>
            </div>
            <p className="text-xs text-[#9E9EA8] leading-relaxed">
              Cài F-studio thành cửa sổ phần mềm độc lập trên Windows 11, tự tạo biểu tượng ở Start
              Menu, ghim lên Taskbar và hỗ trợ chỉnh sửa làm mịn da ngay cả khi ngoại tuyến.
            </p>
            {isInstallable ? (
              <button
                type="button"
                onClick={handleDirectInstall}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5B03B] hover:bg-[#EEBF55] text-[#0B0B0D] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Cài đặt ngay lên Windows 11</span>
              </button>
            ) : isIOS ? (
              <p className="text-[11.5px] text-[#C8C8D2]">
                Trên iOS Safari: nhấn nút <strong>Chia sẻ (Share)</strong> rồi chọn{' '}
                <strong>Thêm vào màn hình chính</strong>.
              </p>
            ) : (
              <p className="text-[11.5px] text-[#8E8E9A]">
                Mở ứng dụng trực tiếp bằng Microsoft Edge hoặc Chrome và nhấn biểu tượng{' '}
                <span className="text-[#D4D4DC] font-medium">Cài đặt ứng dụng</span> trên thanh địa
                chỉ, hoặc dùng tệp cài đặt Windows 11 ở mục 2 bên dưới.
              </p>
            )}
          </div>

          {/* Option 2: Downloadable Windows 11 Setup .bat */}
          <div className="rounded-lg border border-[#27272E] bg-[#101014] p-4 space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[#F4F4F6]">
              2. Tải tệp cài đặt nhanh Windows 11 (.bat)
            </h3>
            <p className="text-xs text-[#9E9EA8] leading-relaxed">
              Tải về và nhấp đúp tệp <span className="font-mono-num text-[#D4D4DC]">CaiDat-F-studio-Win11.bat</span>.
              Tệp sẽ tự động cài lối tắt <strong>F-studio</strong> ra Desktop &amp; Start Menu và mở ở
              chế độ ứng dụng Windows 11 không thanh trình duyệt.
            </p>
            <button
              type="button"
              onClick={handleDownloadWin11Bat}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E1E26] hover:bg-[#2A2A35] border border-[#343442] text-[#F4F4F6] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E5B03B]" />
              <span>Tải CaiDat-F-studio-Win11.bat</span>
            </button>
          </div>

          {/* Option 3: Build Standalone .exe NSIS Installer via Electron */}
          <div className="rounded-lg border border-[#27272E] bg-[#101014] p-4 space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[#F4F4F6]">
              3. Đóng gói tệp cài đặt .exe độc lập (Electron NSIS)
            </h3>
            <p className="text-xs text-[#9E9EA8] leading-relaxed">
              Dự án đã tích hợp sẵn cấu hình Electron và trình đóng gói NSIS (<span className="font-mono-num text-[#D4D4DC]">electron/main.cjs</span>,{' '}
              <span className="font-mono-num text-[#D4D4DC]">electron-builder.json</span>,{' '}
              <span className="font-mono-num text-[#D4D4DC]">windows/build-win11-installer.bat</span>). Khi tải mã
              nguồn về máy Windows 11 có Node.js, chỉ cần nhấp đúp tệp đóng gói để xuất{' '}
              <span className="font-mono-num text-[#D4D4DC]">F-studio-Setup-Win11-x64.exe</span>.
            </p>
            <button
              type="button"
              onClick={handleDownloadExeBuilder}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#18181F] hover:bg-[#23232D] border border-[#2C2C38] text-[#C8C8D2] hover:text-[#F4F4F6] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <HardDriveDownload className="w-3.5 h-3.5 text-[#E5B03B]" />
              <span>Tải script đóng gói .exe</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end px-5 py-3.5 border-t border-[#23232A] bg-[#101014]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#C8C8D2] hover:text-[#F4F4F6] hover:bg-[#23232A] rounded-lg transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
