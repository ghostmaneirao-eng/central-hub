@echo off
title Criar atalho
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0criar_atalho.ps1"
echo.
echo Pronto: "Download Tool" esta na area de trabalho e no menu Iniciar (Ctrl+Alt+D abre).
pause
