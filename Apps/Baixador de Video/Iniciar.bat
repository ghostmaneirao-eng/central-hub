@echo off
title Download Tool
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Python nao encontrado.
  echo Instale em https://www.python.org/downloads/ marcando "Add python.exe to PATH".
  pause
  exit /b
)

set "STAMP=%~dp0.pip_atualizado"
set "PRECISA=1"
if exist "%STAMP%" (
  forfiles /P "%~dp0." /M ".pip_atualizado" /D -7 >nul 2>nul || set "PRECISA=0"
)
if "%PRECISA%"=="1" (
  echo Atualizando dependencias ^(1x por semana^): yt-dlp, curl-cffi, pillow, pystray...
  python -m pip install -q -U -r "%~dp0requirements.txt"
  if errorlevel 1 (
    echo Instalacao completa falhou; tentando o basico...
    python -m pip install -q -U yt-dlp requests pillow
    python -m pip install -q -U curl-cffi >nul 2>nul
  )
  python -m pip install -q -U uiautomation pystray >nul 2>nul
  echo ok> "%STAMP%"
)

if not exist "%~dp0ffmpeg.exe" (
  where ffmpeg >nul 2>nul
  if errorlevel 1 (
    echo.
    echo ATENCAO: ffmpeg nao encontrado. Video/audio nao serao convertidos.
    echo Instale com:  winget install Gyan.FFmpeg   e depois abra este arquivo de novo.
    echo.
    pause
  )
)

if not exist "%~dp0.atalho_criado" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0criar_atalho.ps1" >nul 2>nul
  echo ok> "%~dp0.atalho_criado"
)

rem janela nova (pywebview); se faltar algo, o app.py abre a janela classica sozinho
start "" pythonw "%~dp0app.py"
exit
