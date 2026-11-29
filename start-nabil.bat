@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo             NABIL AI
echo       Personal AI Assistant
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang.
  echo Silakan install Node.js 20 atau lebih baru dari https://nodejs.org/
  pause
  exit /b 1
)

if not exist .env (
  copy .env.example .env >nul
  echo File .env sudah dibuat dari .env.example.
  echo Buka file .env dan masukkan Gemini API Key Anda.
  echo.
)

if not exist node_modules (
  echo Menginstall komponen NABIL AI untuk pertama kali...
  call npm install
  if errorlevel 1 (
    echo Instalasi gagal. Periksa koneksi internet dan coba lagi.
    pause
    exit /b 1
  )
)

echo Menjalankan NABIL AI...
echo Buka browser di http://localhost:3000
start "" http://localhost:3000
call npm start
pause
