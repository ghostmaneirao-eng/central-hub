@echo off
rem Liga o servidor mesmo que o Node tenha sido instalado depois de a Central abrir
rem (o PATH da Central fica como era quando ela abriu e o "node" nao seria reconhecido).
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles(x86)%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%APPDATA%\npm"
cd /d "%~dp0"
node server.js %*
