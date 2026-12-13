# Prints automaticos da Central com dados simulados (servidor do Vite, porta 1430) por um navegador sem janela.
# Serve para conferir o visual depois de uma mudanca; NAO substitui abrir o Central.exe de verdade.
# Uso:
#   npm run dev --prefix ui                      (em outro terminal, se a porta 1430 ainda nao estiver aberta)
#   powershell -File ferramentas\prints.ps1 [-Saida docs\midia\prints] [-Janelas main,panel-baixador]
# As janelas sao as do simulador (ui\src\dev\simulado.ts): main, instalador, panel-<id do app> (id do central.json: baixador, limpeza, aewhisper, faixas).
param(
  [string]$Saida = '',
  [string[]]$Janelas = @('main', 'panel-baixador', 'panel-limpeza', 'panel-aewhisper', 'panel-faixas', 'instalador'),
  [int]$Largura = 1280, [int]$Altura = 800
)
$ErrorActionPreference = 'Stop'
$Janelas = $Janelas -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }   # com -File a lista chega como um texto so
$proj = Split-Path $PSScriptRoot
if (-not $Saida) { $Saida = Join-Path $proj ('docs\midia\prints\' + (Get-Date -Format 'yyyy-MM-dd')) }
New-Item -ItemType Directory -Force $Saida | Out-Null

$nav = @(
  "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $nav) { throw 'Nenhum navegador Chromium encontrado (Brave, Edge ou Chrome).' }

try { Invoke-WebRequest 'http://localhost:1430/' -UseBasicParsing -TimeoutSec 5 | Out-Null }
catch { throw 'A porta 1430 nao responde. Rode antes: npm run dev --prefix ui' }

$perfil = Join-Path $env:TEMP 'central-prints'
$ruins = @()
foreach ($j in $Janelas) {
  $arq = Join-Path $Saida "$j.png"
  if (Test-Path $arq) { Remove-Item $arq }
  $argumentos = @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=`"$perfil`"", "--window-size=$Largura,$Altura",
    '--virtual-time-budget=6000', "--screenshot=`"$arq`"", "http://localhost:1430/?janela=$j")
  $p = Start-Process -FilePath $nav -ArgumentList $argumentos -PassThru -WindowStyle Hidden
  # tela com animacao sem fim pode nunca "assentar" o tempo virtual: limite de 40 s por print
  if (-not $p.WaitForExit(40000)) {
    Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id)" | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    $ruins += "$j (passou de 40 s)"; continue
  }
  if (-not (Test-Path $arq)) { $ruins += "$j (nao gerou)"; continue }
  # print quase vazio (< 15 KB) costuma ser tela em branco: avisa em vez de fingir que deu certo
  if ((Get-Item $arq).Length -lt 15KB) { $ruins += "$j (provavelmente em branco)" }
  Write-Host ("{0,-22} {1,8:N0} bytes" -f $j, (Get-Item $arq -ErrorAction SilentlyContinue).Length)
}
Write-Host "Prints em: $Saida"
if ($ruins) { Write-Host ('Conferir: ' + ($ruins -join '; ')) -ForegroundColor Yellow; exit 1 }
