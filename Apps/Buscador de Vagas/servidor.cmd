@echo off
rem Usado pela Central (acao "Abrir"): sobe o servidor; a pagina aparece dentro da Central.
cd /d "%~dp0"
if not exist node_modules call npm ci --omit=dev --no-audit --no-fund
if errorlevel 1 exit /b 1
node server.js %*
