@echo off
title Buscador de Vagas
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js nao encontrado. Instale em https://nodejs.org & pause & exit /b)
if not exist node_modules (echo Instalando dependencias... & call npm ci --omit=dev --no-audit --no-fund)
node server.js --open
pause
