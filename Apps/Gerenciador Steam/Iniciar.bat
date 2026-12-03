@echo off
title Gerenciador Steam
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js nao encontrado. Instale em https://nodejs.org & pause & exit /b)
node server.js --open
pause
