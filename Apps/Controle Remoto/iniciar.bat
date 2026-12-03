@echo off
cd /d "%~dp0"
title Controle remoto do PC
node server.js --open
pause
