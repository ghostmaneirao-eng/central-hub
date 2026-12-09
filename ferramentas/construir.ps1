# Build de distribuicao da Central: interface, testes, clippy, release e SHA-256 do .exe.
# Com -Instalador, usa o motor embutido (src-tauri\motor\central.ps1, "pack -Instalador") para gerar
# tambem o launcher_central.exe (Central.exe + zip com os pacotes) e os .mrl de cada app.
# Uso:
#   powershell -File ferramentas\construir.ps1
#   powershell -File ferramentas\construir.ps1 -Instalador [-Apps aewhisper,limpeza] [-Raiz C:\...\Central]
# Os pacotes saem em dist\ e nao levam os arquivos "privado" de cada central.json (tokens, configs pessoais).
# -Local poe o .exe novo na raiz do projeto (Central local, sem instalar): troca o Central.exe se estiver
# fechado, ou deixa Central.novo.exe + .sha256 para a Central aberta se atualizar sozinha.
# Sem -Raiz, os pacotes saem dos Apps do proprio projeto (Recursos\Central\Apps).
# -Rapido (usado pelo vigiar.ps1) pula cargo test e clippy: so interface + release.
param([switch]$Instalador, [switch]$Local, [switch]$Rapido, [string[]]$Apps = @(), [string]$Raiz = '')
$ErrorActionPreference = 'Continue'
$env:Path += ";C:\Program Files\Git\cmd"
$proj = Split-Path $PSScriptRoot
Push-Location (Join-Path $proj 'src-tauri')
try {
  # A interface (ui\dist) entra embutida no .exe: tem que ser gerada antes do cargo.
  Write-Host '== interface' -ForegroundColor Cyan
  $u = npm --prefix (Join-Path $proj 'ui') run build 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { Write-Host $u; throw 'build da interface falhou' }
  if (-not $Rapido) {
    Write-Host '== testes' -ForegroundColor Cyan
    $t = cargo test 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { Write-Host $t; throw 'testes falharam' }
    Write-Host '== clippy' -ForegroundColor Cyan
    $c = cargo clippy --all-targets 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0 -or $c -match '(?m)^(warning|error)') { Write-Host $c; throw 'clippy com avisos' }
  }
  Write-Host '== release' -ForegroundColor Cyan
  cargo build --release 2>&1 | Out-String | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'build release falhou' }
  $exe = Join-Path $proj 'src-tauri\target\release\central-hub.exe'
  $dist = Join-Path $proj 'dist'
  New-Item -ItemType Directory -Force $dist | Out-Null
  $destino = Join-Path $dist 'Central.exe'
  Copy-Item $exe $destino -Force
  $hash = (Get-FileHash $destino -Algorithm SHA256).Hash.ToLower()
  Set-Content (Join-Path $dist 'Central.exe.sha256') $hash -Encoding ASCII
  Write-Host "OK: $destino ($([int]((Get-Item $destino).Length/1MB)) MB) sha256 $hash" -ForegroundColor Green

  if ($Local) {
    $alvo = Join-Path $proj 'Central.exe'
    $aberta = Get-Process -Name Central -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $alvo }
    if ($aberta) {
      Copy-Item $destino (Join-Path $proj 'Central.novo.exe') -Force
      Set-Content (Join-Path $proj 'Central.novo.exe.sha256') $hash -Encoding ASCII
      Write-Host 'Central local aberta: ela se atualiza sozinha quando estiver livre.' -ForegroundColor Green
    } else {
      Copy-Item $destino $alvo -Force
      Write-Host "Central local atualizada: $alvo" -ForegroundColor Green
    }
  }

  if ($Instalador) {
    Write-Host '== instalador e pacotes' -ForegroundColor Cyan
    if (-not $Raiz) { $Raiz = $proj }   # Central local: os Apps ficam no proprio projeto
    if (-not (Test-Path (Join-Path $Raiz 'Apps'))) { throw "Sem pasta Apps em $Raiz (use -Raiz)." }
    if (-not $Apps.Count) {
      $Apps = @(Get-ChildItem (Join-Path $Raiz 'Apps') -Directory | ForEach-Object {
        $m = Join-Path $_.FullName 'central.json'
        if (Test-Path $m) { try { (Get-Content -Raw -Encoding UTF8 $m | ConvertFrom-Json).id } catch {} }
      } | Where-Object { $_ })
    }
    $motor = Join-Path $proj 'src-tauri\motor\central.ps1'
    $saida = powershell -NoProfile -ExecutionPolicy Bypass -File $motor pack -Raiz $Raiz -Apps ($Apps -join ',') -Saida $dist -Instalador -CentralExe $destino 2>&1 | Out-String
    Write-Host $saida
    $setup = Join-Path $dist 'launcher_central.exe'
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $setup)) { throw 'o motor nao gerou o instalador' }
    $hs = (Get-FileHash $setup -Algorithm SHA256).Hash.ToLower()
    Set-Content (Join-Path $dist 'launcher_central.exe.sha256') $hs -Encoding ASCII
    Write-Host "OK: $setup ($([int]((Get-Item $setup).Length/1MB)) MB) sha256 $hs; apps: $($Apps -join ', ')" -ForegroundColor Green
  }
} catch {
  Write-Host "FALHOU: $_" -ForegroundColor Red
  exit 1
} finally {
  Pop-Location
}
