@echo off
setlocal enabledelayedexpansion

REM ============================================================================
REM KelolaKerja — Auto Install Script (Windows)
REM Penggunaan:
REM   install.bat                Cek prasyarat, siapkan .env, npm install, build
REM   install.bat --dev          Setelah install, jalankan server development
REM   install.bat --start        Setelah install & build, jalankan production
REM   install.bat --with-lint    Jalankan pengecekan TypeScript (npm run lint)
REM   install.bat --skip-build   Lewati tahap npm run build
REM   install.bat --help         Tampilkan bantuan
REM ============================================================================

cd /d "%~dp0"

set "MODE=install"
set "WITH_LINT=0"
set "SKIP_BUILD=0"
set "MIN_NODE_MAJOR=20"

:parse_args
if "%~1"=="" goto args_done
if /I "%~1"=="--dev" (
    set "MODE=dev"
) else if /I "%~1"=="--start" (
    set "MODE=start"
) else if /I "%~1"=="--with-lint" (
    set "WITH_LINT=1"
) else if /I "%~1"=="--skip-build" (
    set "SKIP_BUILD=1"
) else if /I "%~1"=="--help" (
    goto show_help
) else if /I "%~1"=="-h" (
    goto show_help
) else (
    echo [ERR]  Opsi tidak dikenal: %~1
    goto show_help_err
)
shift
goto parse_args

:show_help
echo KelolaKerja - Auto Install Script (Windows)
echo.
echo Penggunaan:
echo   install.bat [opsi]
echo.
echo Opsi:
echo   --dev          Jalankan server development (npm run dev) setelah instalasi
echo   --start        Jalankan server production setelah instalasi dan build
echo   --with-lint    Jalankan pengecekan tipe TypeScript (npm run lint)
echo   --skip-build   Lewati tahap npm run build
echo   -h, --help     Tampilkan pesan bantuan ini
exit /b 0

:show_help_err
exit /b 1

:args_done
echo.
echo ================================================
echo   KelolaKerja - Instalasi Otomatis (Windows)
echo ================================================
echo.

REM 1. Cek package.json
if not exist "package.json" (
    echo [ERR]  File package.json tidak ditemukan di direktori saat ini.
    goto fail
)

REM 2. Cek Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERR]  Node.js belum terpasang. Unduh Node.js v%MIN_NODE_MAJOR%+ dari https://nodejs.org/
    goto fail
)

for /f "delims=" %%v in ('node -v') do set "NODE_RAW=%%v"
for /f "tokens=1 delims=." %%m in ("%NODE_RAW:v=%") do set "NODE_MAJOR=%%m"
if %NODE_MAJOR% LSS %MIN_NODE_MAJOR% (
    echo [ERR]  Versi Node.js Anda ^(%NODE_RAW%^) terlalu lama. Diperlukan Node.js v%MIN_NODE_MAJOR% atau lebih baru.
    goto fail
)
echo [OK]   Node.js terdeteksi: %NODE_RAW%

REM 3. Cek npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERR]  npm belum terpasang. Pastikan npm ikut terpasang bersama Node.js.
    goto fail
)
for /f "delims=" %%v in ('npm -v') do set "NPM_VER=%%v"
echo [OK]   npm terdeteksi: %NPM_VER%

REM 4. Siapkan .env
if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [OK]   File .env dibuat dari .env.example ^(isi token Telegram jika diperlukan^).
    ) else (
        echo [WARN] File .env.example tidak ditemukan; melewati pembuatan .env.
    )
) else (
    echo [INFO] File .env sudah ada ^(tidak ditimpa^).
)

REM 5. Install dependensi
echo [INFO] Memasang dependensi npm...
call npm install
if errorlevel 1 (
    echo [ERR]  Gagal memasang dependensi npm.
    goto fail
)
echo [OK]   Dependensi npm berhasil dipasang.

REM 6. Opsional: lint
if "%WITH_LINT%"=="1" (
    echo [INFO] Menjalankan pengecekan TypeScript ^(npm run lint^)...
    call npm run lint
    if errorlevel 1 (
        echo [ERR]  Pengecekan TypeScript menemukan error.
        goto fail
    )
    echo [OK]   Pengecekan TypeScript selesai tanpa error.
)

REM 7. Build produksi
if "%MODE%"=="dev" (
    echo [INFO] Mode --dev dipilih; melewati build produksi agar langsung jalan.
) else if "%SKIP_BUILD%"=="1" (
    echo [INFO] Melewati tahap build produksi ^(--skip-build^).
) else (
    echo [INFO] Mem-build aplikasi untuk produksi ^(npm run build^)...
    call npm run build
    if errorlevel 1 (
        echo [ERR]  Build produksi gagal.
        goto fail
    )
    echo [OK]   Build produksi selesai di folder dist\.
)

echo.
echo ================================================
echo [OK]   Instalasi KelolaKerja selesai!
echo ================================================
echo.

if "%PORT%"=="" set "PORT=3000"

if "%MODE%"=="dev" (
    echo [INFO] Menjalankan server development di http://localhost:%PORT% ...
    call npm run dev
    exit /b %errorlevel%
)

if "%MODE%"=="start" (
    echo [INFO] Menjalankan server production di http://localhost:%PORT% ...
    set "NODE_ENV=production"
    call npx tsx server.ts
    exit /b %errorlevel%
)

echo Langkah selanjutnya:
echo   - Mode development : npm run dev
echo   - Mode production  : set NODE_ENV=production ^&^& npx tsx server.ts
echo   - Edit .env        : notepad .env ^(opsional^)
echo   - Buka browser     : http://localhost:%PORT%
echo.
exit /b 0

:fail
echo.
echo Instalasi dihentikan karena error di atas.
exit /b 1
