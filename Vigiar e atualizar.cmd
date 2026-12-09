@echo off
rem Fica vigiando o codigo da Central e atualiza o Central.exe sozinho a cada alteracao.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\vigiar.ps1"
pause
