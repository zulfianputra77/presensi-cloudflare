@echo off
setlocal
title Migrasi Data Lokal JSON ke PostgreSQL - Sistem Absensi Sekolah
cd /d "%~dp0"

echo ==============================================================
echo   MIGRASI DATA LAMA (absensi-local-db.json) KE POSTGRESQL
echo ==============================================================
echo.

set "NODE_BIN=node"
if exist "runtime\node.exe" set "NODE_BIN=runtime\node.exe"
if exist "runtime\node.exe" goto CHECK_SCRIPT

where node >nul 2>nul
if errorlevel 1 goto NODE_NOT_FOUND

:CHECK_SCRIPT
set "MIGRATE_SCRIPT="
if exist "scripts\migrate-local-to-postgres.mjs" set "MIGRATE_SCRIPT=scripts\migrate-local-to-postgres.mjs"
if not "%MIGRATE_SCRIPT%"=="" goto CHECK_ENV
if exist "migrate-local-to-postgres.mjs" set "MIGRATE_SCRIPT=migrate-local-to-postgres.mjs"
if "%MIGRATE_SCRIPT%"=="" goto SCRIPT_MISSING

:CHECK_ENV
if not exist ".env" goto ENV_MISSING

if not exist "node_modules\pg\package.json" goto NEED_INSTALL

:RUN_MIGRATE
"%NODE_BIN%" "%MIGRATE_SCRIPT%" %*
if errorlevel 1 goto MIGRATE_FAILED

echo.
pause
exit /b 0

:NODE_NOT_FOUND
echo [ERROR] Node.js tidak ditemukan di komputer ini.
echo.
pause
exit /b 1

:SCRIPT_MISSING
echo [ERROR] File "scripts\migrate-local-to-postgres.mjs" belum ada di folder:
echo         %CD%
echo.
echo Cara memperbaiki:
echo 1. Buat folder bernama "scripts" di dalam %CD%
echo 2. Salin file "migrate-local-to-postgres.mjs" ke dalam folder "scripts\" tersebut
echo    atau taruh sejajar di %CD%\migrate-local-to-postgres.mjs
echo 3. Jalankan ulang migrate-to-postgres.bat ini.
echo.
pause
exit /b 1

:ENV_MISSING
echo [ERROR] File .env belum ditemukan! Pastikan PostgreSQL sudah diatur di .env.
echo.
pause
exit /b 1

:NEED_INSTALL
echo [ERROR] Folder node_modules\pg belum terpasang. Jalankan npm install terlebih dahulu.
echo.
pause
exit /b 1

:MIGRATE_FAILED
echo.
echo [ERROR] Proses migrasi gagal. Periksa pesan error di atas.
echo.
pause
exit /b 1
