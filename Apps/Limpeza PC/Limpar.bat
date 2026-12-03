@echo off
setlocal
title Limpeza Profunda do Windows 10
cd /d "%~dp0"

:: --- Pede permissao de Administrador automaticamente ---
>nul 2>&1 net session
if %errorlevel% neq 0 (
    echo Solicitando permissao de Administrador...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

if not exist "%~dp0Limpeza-PC.ps1" (
    echo ERRO: Limpeza-PC.ps1 precisa estar na mesma pasta que este arquivo.
    pause
    exit /b 1
)

cls
echo ============================================================
echo        LIMPEZA PROFUNDA DO WINDOWS 10
echo ============================================================
echo.
echo Sera feito:
echo   - Temporarios do usuario e do Windows, prefetch, miniaturas
echo   - Cache de navegadores (Chrome, Edge, Firefox, Brave, Opera)
echo     (cookies, senhas e historico NAO sao apagados)
echo   - Cache de Discord, Teams, Spotify, Steam, shaders
echo   - Relatorios de erro, dumps de memoria, logs do Windows
echo   - Cache do Windows Update e atualizacoes antigas (DISM)
echo   - Lixeira e cache DNS
echo   - Limpeza de memoria RAM
echo   - Analise de processos de apps fechados que seguem ativos
echo   - Log completo salvo na pasta "Logs"
echo.
echo DICA: feche seus navegadores e programas antes para limpar mais.
echo.
choice /C SN /N /M "Deseja iniciar a limpeza? (S = Sim / N = Nao): "
if errorlevel 2 (
    echo Cancelado.
    timeout /t 2 >nul
    exit /b
)

set "ARGS=-Auto"

echo.
choice /C SN /N /M "Encerrar tambem processos de apps ja fechados que continuam em segundo plano? (S/N): "
if errorlevel 2 (echo   - Processos: apenas analisar e registrar no log.) else (set "ARGS=%ARGS% -KillProcesses" & echo   - Processos: serao encerrados.)

echo.
choice /C SN /N /M "Remover Windows.old / restos de upgrade? Nao da para voltar ao Windows anterior (S/N): "
if errorlevel 2 (echo   - Windows.old: mantido.) else (set "ARGS=%ARGS% -WindowsOld" & echo   - Windows.old: sera removido.)

echo.
echo Iniciando limpeza... aguarde (o DISM pode levar alguns minutos).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Limpeza-PC.ps1" %ARGS%

echo.
echo ============================================================
echo  Limpeza finalizada. O log foi aberto no Bloco de Notas.
echo ============================================================
pause
endlocal
