@echo off
title Compartilhar Tela
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js nao encontrado. Instale em https://nodejs.org & pause & exit /b)
if not exist node_modules (echo Instalando dependencias... & call npm install --omit=dev)
node server.js --open
pause
