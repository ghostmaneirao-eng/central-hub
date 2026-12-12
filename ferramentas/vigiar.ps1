# Auto-atualizacao da Central pelo codigo-fonte (pedido 2026-12-08).
# Vigia ui\src, ui\index.html e src-tauri (src, motor, Cargo.toml, tauri.conf.json). A cada alteracao,
# espera 4 s sem mudanca, compila (construir.ps1 -Local -Rapido) e deixa o Central.novo.exe + .sha256 ao
# lado do Central.exe: a Central aberta se troca sozinha assim que nenhum app dela estiver rodando.
# Os programas em Apps\ nao precisam disto: a propria Central reinicia o app quando o codigo dele muda.
# Uso: "Vigiar e atualizar.cmd" (fica aberto; Ctrl+C para parar) ou escondido pela Inicializacao do Windows
# (ferramentas\ligar-vigia.ps1 cria o atalho; o log fica em Logs\vigiar.log).
$ErrorActionPreference = 'Continue'
$proj = Split-Path $PSScriptRoot
# Um vigia so: o atalho da Inicializacao do Windows e o .cmd manual nao rodam juntos.
$mutex = New-Object Threading.Mutex($false, 'Global\CentralVigiar')
if (-not $mutex.WaitOne(0)) { Write-Host 'O vigia ja esta rodando.'; exit 0 }
# Rodando escondido (Inicializacao do Windows): tudo vai para Logs\vigiar.log.
if ($args -contains '-Oculto') {
  New-Item -ItemType Directory -Force (Join-Path $proj 'Logs') | Out-Null
  Start-Transcript -Path (Join-Path $proj 'Logs\vigiar.log') -Append | Out-Null
}
$alvos = @(
  @{ Pasta = (Join-Path $proj 'ui\src'); Filtro = '*' },
  @{ Pasta = (Join-Path $proj 'ui'); Filtro = 'index.html' },
  @{ Pasta = (Join-Path $proj 'src-tauri\src'); Filtro = '*' },
  @{ Pasta = (Join-Path $proj 'src-tauri\motor'); Filtro = '*' },
  @{ Pasta = (Join-Path $proj 'src-tauri'); Filtro = '*.toml' },
  @{ Pasta = (Join-Path $proj 'src-tauri'); Filtro = 'tauri.conf.json' }
)
# Eventos ficam na fila mesmo durante a compilacao: nada salvo enquanto compila se perde.
$n = 0
foreach ($a in $alvos) {
  if (-not (Test-Path $a.Pasta)) { continue }
  $w = New-Object IO.FileSystemWatcher $a.Pasta, $a.Filtro
  $w.IncludeSubdirectories = ($a.Filtro -eq '*')
  $w.NotifyFilter = [IO.NotifyFilters]'FileName, LastWrite, DirectoryName'
  foreach ($ev in 'Changed', 'Created', 'Deleted', 'Renamed') { Register-ObjectEvent $w $ev -SourceIdentifier "central$($n)$ev" | Out-Null }
  $w.EnableRaisingEvents = $true
  $n++
}
Write-Host "Vigiando o codigo da Central em $proj. Ctrl+C para parar." -ForegroundColor Cyan
$ultima = $null
while ($true) {
  $e = Wait-Event -Timeout 1
  if ($e) {
    Get-Event | Where-Object { $_.SourceIdentifier -like 'central*' } | ForEach-Object {
      $nome = $_.SourceEventArgs.Name
      if ($nome -notmatch '(~$|\.tmp$|\.swp$)') {
        if (-not $ultima) { Write-Host "Mudou: $nome" -ForegroundColor DarkGray }
        $ultima = Get-Date
      }
      Remove-Event -EventIdentifier $_.EventIdentifier
    }
  }
  if ($ultima -and ((Get-Date) - $ultima).TotalSeconds -ge 4) {
    $ultima = $null
    Write-Host "== compilando ($(Get-Date -Format HH:mm:ss))" -ForegroundColor Cyan
    powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'construir.ps1') -Local -Rapido
    if ($LASTEXITCODE -ne 0) { Write-Host 'Falhou; corrija e salve de novo.' -ForegroundColor Red }
  }
}
