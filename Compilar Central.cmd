@echo off
rem Compila a Central a partir deste codigo-fonte e atualiza o Central.exe desta pasta.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\construir.ps1" -Local
pause
