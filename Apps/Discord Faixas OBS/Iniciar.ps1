# Abre Discord e OBS (se estiverem fechados) e supervisiona o bot: reinicia se cair ou travar (heartbeat 45 s).
param([switch]$SemDiscord, [switch]$SemObs, [switch]$SemServidor)
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot

if (-not $SemDiscord -and -not (Get-Process Discord -EA SilentlyContinue)) {
  $d = "$env:LOCALAPPDATA\Discord\Update.exe"; if (Test-Path $d) { Start-Process $d '--processStart Discord.exe' }
}
if (-not $SemObs -and -not (Get-Process obs64 -EA SilentlyContinue)) {
  $o = "C:\Program Files\obs-studio\bin\64bit"; if (Test-Path "$o\obs64.exe") { Start-Process "$o\obs64.exe" -WorkingDirectory $o }
  # espera o WebSocket do OBS (porta 4455) antes de ligar o bot
  for ($i = 0; $i -lt 60; $i++) { if ((Test-NetConnection 127.0.0.1 -Port 4455 -WarningAction SilentlyContinue).TcpTestSucceeded) { break }; Start-Sleep 1 }
}
if ($SemServidor) { exit 0 }
if (-not (Test-Path node_modules)) { npm install --omit=dev --no-audit --no-fund }

$hb = Join-Path $PSScriptRoot 'logs\heartbeat'
while ($true) {
  $p = Start-Process node 'server.js' -PassThru -NoNewWindow
  $null = $p.Handle   # sem isso o PowerShell 5.1 perde o ExitCode
  Start-Sleep 20
  while (-not $p.HasExited) {
    Start-Sleep 15
    if ((Test-Path $hb) -and ((Get-Date) - (Get-Item $hb).LastWriteTime).TotalSeconds -gt 45) {
      Write-Host 'Bot travado (sem heartbeat): reiniciando...'; Stop-Process $p -Force; break
    }
  }
  if ($p.ExitCode -eq 1) { Write-Host 'O bot saiu com erro (porta ocupada ou config). Veja logs\bot.log.'; break }
  Write-Host 'Bot caiu: reiniciando em 3 s...'; Start-Sleep 3
}
