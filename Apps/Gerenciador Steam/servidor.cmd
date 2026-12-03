@echo off
rem Usado pela Central (acao "Abrir"): sobe o servidor; a pagina aparece dentro da Central.
cd /d "%~dp0"
node server.js %*
