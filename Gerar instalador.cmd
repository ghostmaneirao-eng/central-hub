@echo off
rem Compila a Central e gera o instalador (dist\launcher_central.exe) e os pacotes .mrl dos apps desta pasta.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\construir.ps1" -Local -Instalador
pause
