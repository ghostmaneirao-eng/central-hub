@echo off
chcp 65001 >nul
netstat -ano | findstr /R /C:"127.0.0.1:5000 .*LISTENING" >nul && (
  echo O servidor do AeWhisper ja esta rodando na porta 5000.
  timeout /t 4 >nul
  exit /b 0
)
> "%APPDATA%\AeWhisper\server_dir.txt" echo %~dp0server
call "%~dp0server\start_server.bat"
pause
