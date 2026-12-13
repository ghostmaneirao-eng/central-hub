# central.ps1 - Motor de operacoes
# Responsabilidades EXCLUSIVAS deste script:
#   - doctor: checar pre-requisitos no PC
#   - lint: varrer pastas atras de problemas de compatibilidade (wmic, caminho fixo, PowerShell 2...)
#   - pack: gerar pacotes .mrl (zip + hash SHA-256 + bloqueio de segredos); .capp e o nome legado, ainda aceito no install
#   - install: plano + extracao + atalhos + estado
#   - list: JSON dos apps
#   - loja / loja-instalar: versoes publicadas no repositorio privado do GitHub (Releases), baixar e instalar
#   - desinstalar-app / desinstalar
#
# O Rust (Central/src-tauri) cuida de:
#   - Processos (Job Object, start/stop, parar quem ocupa a porta)
#   - Proxy local
#   - Monitor de filesystem e de portas (monitor.rs)
#   - Limpeza de disco (cleaner)
#   - Auto-update (atualizacao.rs: so troca com o SHA-256 conferido)
#
# NAO mover logica entre os dois sem atualizar este comentario.
#
# ==========================================================================================
# central.ps1 - o MOTOR da Central: instala, exporta e verifica. Um arquivo so, em PowerShell 5.1
# (ja vem no Windows 10 e 11), sem instalar nada para rodar.
#
#   central.ps1 doctor   [-Json]                        verifica o PC (Windows, runtimes, espaco)
#   central.ps1 lint     <pasta> [-Md arquivo.md]       varredura: caminhos fixos, segredos, o que quebra no Windows 11
#   central.ps1 pack     -Apps a,b [-Saida pasta] [-Instalador] [-Completo] [-ComDados]   cria pacotes .mrl (e o launcher_central.exe)
#   central.ps1 install  <arquivo.mrl|.capp|pasta>      instala um pacote (ou uma pasta com central.json)
#   central.ps1 list     [-Json]                        apps instalados
#   central.ps1 loja     [-Json]                        o que há de novo no GitHub
#   central.ps1 loja-instalar <id|central>              baixa (SHA-256 conferido) e instala ou atualiza
#   central.ps1 desinstalar                             remove a Central deste PC
#
# Opcoes comuns:  -Raiz <pasta> (padrao: onde a Central esta)   -Sim (nao perguntar)   -SoPlano (so mostra o que faria)
# O resultado para a Central ler vem numa linha  RESULTADO:{json}  no final.
# ==========================================================================================
[CmdletBinding()]
param(
  [Parameter(Position = 0)][string]$Comando = 'ajuda',
  [Parameter(Position = 1)][string]$Alvo = '',
  [string[]]$Apps = @(),
  [string]$Raiz = '',
  [string]$Saida = '',
  [string]$Md = '',
  [string]$CentralExe = '',
  [string]$ChaveClasses = 'Software\Classes',
  [string]$ChaveDesinstalar = 'Software\Microsoft\Windows\CurrentVersion\Uninstall',
  [switch]$Instalador, [switch]$PorApp, [switch]$Completo, [switch]$ComDados, [switch]$Json, [switch]$Sim, [switch]$SemPrereq, [switch]$SoPlano,
  [switch]$SemAbrir, [switch]$SemRegistro, [switch]$Forcar, [switch]$SemAtalhos
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding($false) } catch {}   # saida em UTF-8 (a Central le com acentos certos)
$Script:Versao = '1.9.0'
$Script:MinBuild = 19041            # Windows 10 2004: exigido pela captura de audio por processo e pelo WebView2 atual
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$Apps = @($Apps | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
# modo de TESTE (variavel de ambiente CENTRAL_TESTE=1): nunca instala programas, nao cria atalhos, nao abre a Central e so escreve no registro em HKCU\Software\CentralTeste
if ($env:CENTRAL_TESTE -eq '1') { $SemAtalhos = [switch]$true; $SemAbrir = [switch]$true; $SemPrereq = [switch]$true; $Sim = [switch]$true; $ChaveClasses = 'Software\CentralTeste\Classes'; $ChaveDesinstalar = 'Software\CentralTeste\Uninstall' }

# ---------------------------------------------------------------- utilitarios
function Get-Raiz {
  if ($Raiz) { return [IO.Path]::GetFullPath($Raiz) }
  if ($env:CENTRAL_ROOT) { return [IO.Path]::GetFullPath($env:CENTRAL_ROOT) }
  $pai = Split-Path $PSScriptRoot -Parent                        # <raiz>\Engine\central.ps1  ou  <raiz>\Central\Engine\central.ps1
  foreach ($c in @($pai, (Split-Path $pai -Parent))) { if ($c -and (Test-Path (Join-Path $c 'Apps'))) { return $c } }
  return $pai
}
$Script:RaizAtual = Get-Raiz
$Script:LogFile = $null
function Initialize-Log {
  try { $d = if ($env:CENTRAL_LOG_DIR) { $env:CENTRAL_LOG_DIR } else { Join-Path $Script:RaizAtual 'Logs' }; New-Item -ItemType Directory -Force $d | Out-Null; $Script:LogFile = Join-Path $d 'engine.log' } catch { $Script:LogFile = $null }
}
function Log([string]$m, [string]$n = 'info') {
  $cor = switch ($n) { 'ok' { 'Green' } 'aviso' { 'Yellow' } 'erro' { 'Red' } 'titulo' { 'Cyan' } default { 'Gray' } }
  Write-Host $m -ForegroundColor $cor
  if ($Script:LogFile) { try { Add-Content -Path $Script:LogFile -Value ("{0} [{1}] {2}" -f (Get-Date -Format 's'), $n, $m) -Encoding UTF8 } catch {} }
}
function Emit-Resultado($obj) { Write-Host ('RESULTADO:' + ($obj | ConvertTo-Json -Depth 8 -Compress)) }   # Write-Host: nao e engolido por quem chama a funcao
function Recorta-Trecho([string]$linha) {   # esconde o valor do segredo e corta em 110 caracteres
  $t = $linha.Trim() -replace '(?i)([:=]\s*["''])[A-Za-z0-9_\-\.\+/=]{6,}', '$1***'
  if ($t.Length -gt 110) { $t = $t.Substring(0, 110) }
  return $t
}
function Fail([string]$m, [int]$code = 1) { Log $m 'erro'; Emit-Resultado @{ ok = $false; erro = $m }; exit $code }
function Ask-Sim([string]$texto, [string]$titulo = 'Central') {
  if ($Sim -or $Script:SemPerguntar) { return $true }
  try { Add-Type -AssemblyName System.Windows.Forms; return ([System.Windows.Forms.MessageBox]::Show($texto, $titulo, 'YesNo', 'Question') -eq 'Yes') }
  catch { $r = Read-Host "$texto [s/N]"; return $r -match '^(s|y)' }
}
function Atualizar-Path { $env:Path = (@([Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), $env:Path) -join ';' -split ';' | Where-Object { $_ } | Select-Object -Unique) -join ';'; Garantir-Python }
# Num Windows limpo, "python" e so o atalho da Microsoft Store, e o instalador do Python pode deixar no PATH apenas o "py".
# Os passos de instalacao e os apps chamam "python": aqui o Python de verdade entra na frente do PATH deste processo
# (-Gravar: tambem no PATH do usuario, para os apps acharem depois).
function Garantir-Python([switch]$Gravar) {
  $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try {
    $c = Get-Command python -ErrorAction SilentlyContinue
    if ($c -and $c.Source -notmatch '\\WindowsApps\\') { return }
    $real = $null
    if (Get-Command py -ErrorAction SilentlyContinue) { $real = (& py -3 -c 'import sys;print(sys.executable)' 2>$null | Select-Object -First 1) }
    if (-not $real) {
      $real = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs\Python'), $env:ProgramFiles -Filter 'Python3*' -Directory -ErrorAction SilentlyContinue |
        ForEach-Object { Join-Path $_.FullName 'python.exe' } | Where-Object { Test-Path $_ } |
        Sort-Object { [int]((Split-Path (Split-Path $_ -Parent) -Leaf) -replace '\D', '') } -Descending | Select-Object -First 1
    }
    if (-not $real -or -not (Test-Path "$real")) { return }
    $d = Split-Path "$real" -Parent
    $env:Path = "$d;$d\Scripts;$env:Path"
    if ($Gravar) {
      $u = [string][Environment]::GetEnvironmentVariable('Path', 'User')
      if (($u -split ';') -notcontains $d) { [Environment]::SetEnvironmentVariable('Path', ("$d;$d\Scripts;" + $u).TrimEnd(';'), 'User'); Log "  Python colocado no PATH do usuario: $d" }
    }
  } finally { $ErrorActionPreference = $eap }
}
# winget: num Windows recem-instalado o "Instalador de Aplicativo" ja vem no sistema, mas pode ainda nao estar registrado para o usuario.
function Achar-Winget {
  if (Get-Command winget -ErrorAction SilentlyContinue) { return $true }
  $w = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps'
  if (-not (Test-Path (Join-Path $w 'winget.exe'))) { try { Add-AppxPackage -RegisterByFamilyName -MainPackage 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe' -ErrorAction Stop } catch {} }
  if ((Test-Path (Join-Path $w 'winget.exe')) -and (($env:Path -split ';') -notcontains $w)) { $env:Path += ";$w" }
  return [bool](Get-Command winget -ErrorAction SilentlyContinue)
}
function Tamanho-Legivel([double]$b) { if ($b -ge 1GB) { '{0:N1} GB' -f ($b / 1GB) } elseif ($b -ge 1MB) { '{0:N1} MB' -f ($b / 1MB) } else { '{0:N0} KB' -f ($b / 1KB) } }

# ---------------------------------------------------------------- regras de arquivos
$Script:IgnorarPadrao = @('.git', 'node_modules', '__pycache__', '*.pyc', '.venv', 'venv', 'target', 'logs', 'Logs', '*.log', '.webview', '.janela*',
  'Thumbs.db', 'desktop.ini', '*.bak', '*.old', '*.antes*', '.DS_Store', '_backup', '.pip_atualizado', '.atalho_criado', '.instalado*', '*.capp', '*.mrl')
$Script:IgnorarCompleto = @($Script:IgnorarPadrao | Where-Object { $_ -ne 'node_modules' }) + '.git-historico-local'   # modo completo: guarda o app como esta, com as dependencias prontas
function Test-Casa([string]$rel, [string[]]$padroes) {
  $rel = $rel -replace '\\', '/'
  $seg = $rel.Split('/')
  foreach ($p in $padroes) {
    if (-not $p) { continue }
    $pp = $p -replace '\\', '/'
    if ($pp.Contains('/')) { if ($rel -like $pp -or $rel -like ($pp + '/*')) { return $true } }
    else { foreach ($s in $seg) { if ($s -like $pp) { return $true } } }
  }
  return $false
}
function Get-Arquivos([string]$pasta, [string[]]$ignorar) {
  $base = (Resolve-Path $pasta).Path.TrimEnd('\')
  $out = New-Object System.Collections.Generic.List[object]
  $pilha = New-Object System.Collections.Generic.Stack[string]; $pilha.Push($base)
  while ($pilha.Count) {
    $d = $pilha.Pop()
    foreach ($e in [IO.Directory]::GetFileSystemEntries($d)) {
      $rel = $e.Substring($base.Length + 1)
      if (Test-Casa $rel $ignorar) { continue }
      if ([IO.Directory]::Exists($e)) { $pilha.Push($e) } else { $out.Add([pscustomobject]@{ Rel = ($rel -replace '\\', '/'); Cam = $e; Tam = ([IO.FileInfo]$e).Length }) }
    }
  }
  return $out.ToArray()     # sem a virgula na frente: o PowerShell "desembrulha" a lista; quem chama usa @(...)
}

# ---------------------------------------------------------------- segredos e caminhos pessoais
$Script:RegrasSegredo = @(
  @{ id = 'chave-privada'; grave = $true;  re = '-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----'; dica = 'Chave privada dentro do pacote.' },
  @{ id = 'token';          grave = $true;  re = '(?i)(refresh_token|access_token|authtoken|ngrok_?token|tunnel_?token|api[_-]?key|secret|passw(or)?d|senha)["'']?\s*[:=]\s*["''][A-Za-z0-9_\-\.\+/=]{16,}["'']'; dica = 'Parece um token/senha escrito no arquivo.' },
  @{ id = 'jwt';            grave = $true;  re = 'eyJ[A-Za-z0-9_\-]{15,}\.[A-Za-z0-9_\-]{15,}\.[A-Za-z0-9_\-]{5,}'; dica = 'Parece um JWT (login) dentro do arquivo.' },
  @{ id = 'caminho-pessoal'; grave = $false; re = '(?i)[A-Z]:\\Users\\[^\\"''\s]+\\'; dica = 'Caminho de um usuario especifico: nao existe em outro PC.' }
)
$Script:ExtTexto = @('.json', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.pyw', '.ps1', '.psm1', '.bat', '.cmd', '.txt', '.md', '.html', '.css', '.cfg', '.ini', '.yml', '.yaml', '.toml', '.xml', '.env', '.rs', '.sh', '.jsx', '.vbs', '.sql')
function Find-Segredos($arquivos, [int]$max = 400) {
  $ach = New-Object System.Collections.Generic.List[object]
  foreach ($a in $arquivos) {
    $ext = [IO.Path]::GetExtension($a.Cam).ToLower()
    $nome = [IO.Path]::GetFileName($a.Cam).ToLower()
    if (($Script:ExtTexto -notcontains $ext) -and ($nome -notmatch '^\.env')) { continue }
    if ($a.Tam -gt 2MB) { continue }
    try { $linhas = [IO.File]::ReadAllLines($a.Cam) } catch { continue }
    for ($i = 0; $i -lt $linhas.Length; $i++) {
      $l = $linhas[$i]; if ($l.Length -gt 4000) { continue }
      foreach ($r in $Script:RegrasSegredo) {
        if ($l -match $r.re) { $ach.Add([pscustomobject]@{ arquivo = $a.Rel; linha = $i + 1; regra = $r.id; grave = $r.grave; dica = $r.dica; trecho = (Recorta-Trecho $l) }); if ($ach.Count -ge $max) { return $ach.ToArray() } }
      }
    }
  }
  return $ach.ToArray()
}

# ---------------------------------------------------------------- manifesto e achar apps
function Read-Json([string]$f) { (Get-Content -Raw -Encoding UTF8 $f | ConvertFrom-Json) }
function Get-AppsInstalados {
  $lista = @()
  $apps = Join-Path $Script:RaizAtual 'Apps'
  if (Test-Path $apps) {
    foreach ($d in Get-ChildItem $apps -Directory -ErrorAction SilentlyContinue) {
      $m = Join-Path $d.FullName 'central.json'
      if (Test-Path $m) { try { $j = Read-Json $m; $lista += [pscustomobject]@{ id = $j.id; nome = $j.name; pasta = $d.FullName; manifesto = $j } } catch {} }
    }
  }
  return $lista
}
function Get-Pacote($manifesto) {   # bloco "pacote" com valores padrao
  $p = if ($manifesto.PSObject.Properties['pacote']) { $manifesto.pacote } else { $null }
  $get = { param($n, $pad) if ($p -and $p.PSObject.Properties[$n]) { $p.$n } else { $pad } }
  return [pscustomobject]@{
    versao = (& $get 'versao' '1.0.0'); requer = @(& $get 'requer' @()); instalar = @(& $get 'instalar' @())
    ignorar = @(& $get 'ignorar' @()); privado = @(& $get 'privado' @()); ignorarCompleto = @(& $get 'ignorarCompleto' @())
    compartilhavel = [bool](& $get 'compartilhavel' $true); aviso = (& $get 'aviso' ''); necessidades = @(& $get 'necessidades' @())
  }
}

# ---------------------------------------------------------------- requisitos (runtimes)
$Script:Winget = @{ node = 'OpenJS.NodeJS.LTS'; python = 'Python.Python.3.12'; ffmpeg = 'Gyan.FFmpeg'; ollama = 'Ollama.Ollama'; cloudflared = 'Cloudflare.cloudflared'; git = 'Git.Git'; vcredist = 'Microsoft.VCRedist.2015+.x64'; webview2 = 'Microsoft.EdgeWebView2Runtime' }
function Get-VersaoCmd([string]$cmd, [string[]]$args2) {
  try { $c = Get-Command $cmd -ErrorAction Stop; $o = & $c.Source @args2 2>&1 | Out-String; if ($o -match '(\d+)\.(\d+)(\.(\d+))?') { return [version]("{0}.{1}.{2}" -f $Matches[1], $Matches[2], $(if ($Matches[4]) { $Matches[4] } else { 0 })) } } catch {}
  return $null
}
function Test-Requisito([string]$req) {
  $opcional = $req.EndsWith('?'); $req = $req.TrimEnd('?')
  if ($req -notmatch '^(?<n>[a-z0-9]+)(?<op>>=|==)?(?<v>[0-9\.]+)?$') { return @{ req = $req; ok = $false; detalhe = 'requisito invalido'; opcional = $opcional } }
  $n = $Matches.n; $op = $Matches.op; $vmin = $Matches.v; $ver = $null; $achou = $false; $det = ''
  switch ($n) {
    'node'     { $ver = Get-VersaoCmd 'node' @('--version'); $achou = [bool]$ver }
    'python'   {
      $ver = Get-VersaoCmd 'py' @('-3', '--version'); if (-not $ver) { $ver = Get-VersaoCmd 'python' @('--version') }
      if ($op -eq '==' -and $vmin) { $v2 = Get-VersaoCmd 'py' @("-$vmin", '--version'); if ($v2) { $ver = $v2 } }
      $achou = [bool]$ver
    }
    'ffmpeg'   { $ver = Get-VersaoCmd 'ffmpeg' @('-version'); $achou = [bool]$ver; if (-not $achou -and (Test-Path 'C:\ffmpeg\bin\ffmpeg.exe')) { $achou = $true; $det = 'C:\ffmpeg\bin' }; if (-not $achou -and (Test-Path (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\ffmpeg.exe'))) { $achou = $true; $det = 'WinGet\Links' } }
    'ollama'   { $ver = Get-VersaoCmd 'ollama' @('--version'); $achou = [bool]$ver }
    'git'      { $ver = Get-VersaoCmd 'git' @('--version'); $achou = [bool]$ver }
    'vcredist' {
      foreach ($k in @('HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\VisualStudio\14.0\VC\Runtimes\x64')) {
        $v = Get-ItemProperty $k -ErrorAction SilentlyContinue; if ($v -and $v.Installed -eq 1) { $achou = $true; try { $ver = [version](($v.Version -replace '[^\d\.]', '')) } catch {}; break } }
    }
    'cloudflared' { $ver = Get-VersaoCmd 'cloudflared' @('--version'); $achou = [bool]$ver; if (-not $achou -and (Test-Path (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\cloudflared.exe'))) { $achou = $true; $det = 'WinGet\Links' } }
    'webview2' {
      foreach ($k in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')) {
        $pv = (Get-ItemProperty $k -ErrorAction SilentlyContinue).pv; if ($pv) { $ver = [version]($pv -replace '[^\d\.]', ''); $achou = $true; break } }
    }
    default    { return @{ req = $req; ok = $false; detalhe = "requisito desconhecido: $n"; opcional = $opcional } }
  }
  $ok = $achou
  if ($achou -and $ver -and $vmin) {
    $vm = [version]($(if ($vmin -match '^\d+$') { "$vmin.0" } else { $vmin }))
    if ($op -eq '>=') { $ok = ($ver -ge $vm) } elseif ($op -eq '==') { $ok = ($ver.Major -eq $vm.Major -and $ver.Minor -eq $vm.Minor) }
  }
  return @{ req = $req; nome = $n; ok = $ok; versao = "$ver"; detalhe = $det; opcional = $opcional; achou = $achou }
}
# Node sem o winget (Windows 10 recem-formatado) ou sem administrador: baixa a versao LTS oficial (zip de nodejs.org)
# para %LOCALAPPDATA%\Programs\nodejs e poe no PATH do usuario. Nao pede permissao nenhuma.
function Install-NodePortatil {
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $lts = (Invoke-RestMethod -UseBasicParsing 'https://nodejs.org/dist/index.json') | Where-Object { $_.lts -and ($_.files -contains 'win-x64-zip') } | Select-Object -First 1
    if (-not $lts) { return $false }
    $nome = "node-$($lts.version)-win-x64"; $zip = Join-Path $env:TEMP "$nome.zip"; $tmp = Join-Path $env:TEMP ('central-node-' + [guid]::NewGuid().ToString('N').Substring(0, 6))
    Log "  Baixando o Node $($lts.version) de nodejs.org (sem o winget)..." 'info'
    Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$($lts.version)/$nome.zip" -OutFile $zip
    $soma = (Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$($lts.version)/SHASUMS256.txt").Content -split "`n" | Where-Object { $_ -match [regex]::Escape("$nome.zip") } | Select-Object -First 1
    if (-not $soma -or ((Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower() -ne ($soma -split '\s+')[0].ToLower())) { Log '  O Node baixado nao confere com o SHA-256 publicado: descartado.' 'erro'; Remove-Item $zip -Force -ErrorAction SilentlyContinue; return $false }
    $dest = Join-Path $env:LOCALAPPDATA 'Programs\nodejs'
    [void](Expand-Seguro $zip $tmp "$nome/")
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    New-Item -ItemType Directory -Force (Split-Path $dest -Parent) | Out-Null; Move-Item $tmp $dest
    Remove-Item $zip -Force -ErrorAction SilentlyContinue
    $u = [string][Environment]::GetEnvironmentVariable('Path', 'User')
    if (($u -split ';') -notcontains $dest) { [Environment]::SetEnvironmentVariable('Path', ($u.TrimEnd(';') + ";$dest").TrimStart(';'), 'User') }
    Atualizar-Path
    return $true
  } catch { Log "  Nao consegui baixar o Node: $($_.Exception.Message)" 'aviso'; return $false }
}
function Install-Requisito($r) {
  $ok = Install-RequisitoWinget $r
  if (-not $ok -and $r.nome -eq 'node' -and (Install-NodePortatil)) { $ok = [bool](Test-Requisito ($r.req + $(if ($r.opcional) { '?' } else { '' }))).ok }
  return $ok
}
function Install-RequisitoWinget($r) {
  $ErrorActionPreference = 'Continue'   # stderr do winget nao pode virar erro fatal (PowerShell 5.1)
  $id = $Script:Winget[$r.nome]
  if (-not $id) { return $false }
  if (-not (Achar-Winget)) { Log "  winget nao encontrado: instale $($r.nome) manualmente (ou o 'Instalador de Aplicativo' pela Microsoft Store) e instale o pacote de novo." 'aviso'; return $false }
  Log "  Instalando $($r.nome) com o winget (pode aparecer um pedido de permissao do Windows)..." 'info'
  $args2 = @('install', '--id', $id, '-e', '--source', 'winget', '--silent', '--accept-package-agreements', '--accept-source-agreements')   # --source winget: a fonte da Loja (msstore) costuma falhar em PC novo e derrubava a busca
  if ($r.nome -eq 'python') { $args2 += @('--scope', 'user') }
  & winget @args2 2>&1 | ForEach-Object { if ("$_".Trim().Length -gt 3) { Log ('    ' + "$_".Trim()) } }
  Atualizar-Path
  if ($r.nome -eq 'python') { Garantir-Python -Gravar }
  $novo = Test-Requisito ($r.req + $(if ($r.opcional) { '?' } else { '' }))
  if ($novo.ok) { $Script:WingetAqui += $id }
  return $novo.ok
}
function Ensure-Requisitos([string[]]$reqs) {
  $faltam = @(); $pend = @()
  foreach ($q in ($reqs | Select-Object -Unique)) { $t = Test-Requisito $q; if (-not $t.ok) { $faltam += $t } }
  if (-not $faltam.Count) { return @{ ok = $true; pendencias = @() } }
  $obrig = @($faltam | Where-Object { -not $_.opcional })
  $txt = ($faltam | ForEach-Object { '  - ' + $_.req + $(if ($_.opcional) { ' (opcional)' } else { '' }) + $(if ($_.versao) { "  [achei $($_.versao)]" } else { '' }) }) -join "`n"
  Log "Faltam no seu PC:`n$txt" 'aviso'
  if ($SemPrereq -or $SoPlano) { return @{ ok = ($obrig.Count -eq 0); pendencias = @($obrig | ForEach-Object { $_.req }) } }
  if (-not (Ask-Sim "Para esses programas funcionarem, preciso instalar:`n`n$txt`n`nPosso instalar agora (pelo winget, oficial da Microsoft)?")) { return @{ ok = $false; pendencias = @($faltam | ForEach-Object { $_.req }) } }
  foreach ($f in $faltam) { if (-not (Install-Requisito $f)) { if (-not $f.opcional) { $pend += $f.req } } }
  return @{ ok = ($pend.Count -eq 0); pendencias = $pend }
}

# ---------------------------------------------------------------- doctor
function Invoke-Doctor {
  $os = Get-CimInstance Win32_OperatingSystem
  $build = [int]$os.BuildNumber
  $win11 = ($build -ge 22000)
  $arq = $env:PROCESSOR_ARCHITECTURE; if ($env:PROCESSOR_ARCHITEW6432) { $arq = $env:PROCESSOR_ARCHITEW6432 }
  $itens = New-Object System.Collections.Generic.List[object]
  function Add-Item($nome, $estado, $detalhe, $como = '') { $itens.Add([pscustomobject]@{ nome = $nome; estado = $estado; detalhe = $detalhe; como = $como }) }
  Add-Item 'Windows' $(if ($build -ge $Script:MinBuild) { 'ok' } else { 'erro' }) ("{0} (build {1}){2}" -f $os.Caption, $build, $(if ($win11) { ' - Windows 11' } else { ' - Windows 10' })) $(if ($build -lt $Script:MinBuild) { "Atualize para o Windows 10 2004 (build $Script:MinBuild) ou mais novo." } else { '' })
  Add-Item 'Processador' $(if ($arq -in 'AMD64', 'ARM64') { 'ok' } else { 'erro' }) ("$arq" + $(if ($arq -eq 'ARM64') { ' (os programas x64 rodam pela emulacao do Windows 11)' } else { '' })) $(if ($arq -notin 'AMD64', 'ARM64') { 'A Central precisa de Windows de 64 bits.' } else { '' })
  $pol = Get-ExecutionPolicy
  Add-Item 'PowerShell' 'ok' ("{0} (politica de scripts: {1}; o instalador contorna isso so para ele mesmo)" -f $PSVersionTable.PSVersion, $pol)
  $wv = Test-Requisito 'webview2'
  Add-Item 'WebView2 (a janela da Central)' $(if ($wv.ok) { 'ok' } else { 'aviso' }) $(if ($wv.ok) { "versao $($wv.versao)" } else { 'nao encontrado' }) $(if (-not $wv.ok) { 'O instalador instala sozinho (ja vem no Windows 11).' } else { '' })
  foreach ($r in @(@('node>=20', 'Node.js'), @('python>=3.10', 'Python'), @('ffmpeg', 'FFmpeg'), @('ollama?', 'Ollama (IA local, opcional)'), @('cloudflared', 'Cloudflare Tunnel (link público)'))) {
    $t = Test-Requisito $r[0]
    Add-Item $r[1] $(if ($t.ok) { 'ok' } else { 'info' }) $(if ($t.ok) { "versao $($t.versao)" } else { 'nao instalado (so e instalado se algum app pedir)' })
  }
  $wg = Get-Command winget -ErrorAction SilentlyContinue
  Add-Item 'winget (instalador de programas)' $(if ($wg) { 'ok' } else { 'aviso' }) $(if ($wg) { 'disponivel' } else { 'nao encontrado' }) $(if (-not $wg) { 'No Windows 10, instale "Instalador de Aplicativo" na Microsoft Store. Sem ele, instale Node/Python manualmente.' } else { '' })
  try { $drv = (Get-PSDrive -Name ([IO.Path]::GetPathRoot($Script:RaizAtual).Substring(0, 1))).Free; Add-Item 'Espaco livre' $(if ($drv -ge 2GB) { 'ok' } else { 'aviso' }) (Tamanho-Legivel $drv) $(if ($drv -lt 2GB) { 'Libere ao menos 2 GB para instalar com folga.' } else { '' }) } catch {}
  $lp = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -ErrorAction SilentlyContinue).LongPathsEnabled
  Add-Item 'Caminhos longos' $(if ($lp -eq 1) { 'ok' } else { 'info' }) $(if ($lp -eq 1) { 'ativados' } else { 'desativados (os pacotes ficam em pastas curtas, sem problema)' })
  $adm = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  Add-Item 'Permissao' 'ok' $(if ($adm) { 'administrador' } else { 'usuario comum (a Central instala so na sua pasta, nao precisa de administrador)' })
  Add-Item 'wmic (ferramenta antiga)' 'info' $(if (Get-Command wmic -ErrorAction SilentlyContinue) { 'presente' } else { 'ausente (normal no Windows 11 24H2 em diante; a Central nao usa)' })
  $res = [pscustomobject]@{ ok = (-not ($itens | Where-Object estado -eq 'erro')); windows = $os.Caption; build = $build; windows11 = $win11; arquitetura = $arq; raiz = $Script:RaizAtual; itens = $itens }
  if ($Json) { Emit-Resultado $res; return }
  Log "== Verificacao do PC ==" 'titulo'
  foreach ($i in $itens) { $cor = switch ($i.estado) { 'ok' { 'ok' } 'erro' { 'erro' } 'aviso' { 'aviso' } default { 'info' } }; Log ("  [{0}] {1}: {2}" -f $i.estado.ToUpper().PadRight(5), $i.nome, $i.detalhe) $cor; if ($i.como) { Log ("          -> " + $i.como) 'aviso' } }
  Emit-Resultado $res
  if (-not $res.ok) { exit 2 }
}

# ---------------------------------------------------------------- lint (varredura de compatibilidade e caminhos)
$Script:RegrasLint = @(
  @{ id = 'wmic';          grave = 'erro';  re = '(?i)\bwmic(\.exe)?\b';                         dica = 'wmic foi REMOVIDO do Windows 11 (24H2+). Use Get-CimInstance (PowerShell).' },
  @{ id = 'ps2';           grave = 'erro';  re = '(?i)powershell(\.exe)?\s+(-\w+\s+)*-Version\s+2'; dica = 'PowerShell 2.0 nao existe no Windows 11.' },
  @{ id = 'vbs';           grave = 'aviso'; re = '(?i)\b(cscript|wscript)(\.exe)?\b';           dica = 'VBScript esta sendo descontinuado no Windows 11; prefira PowerShell.' },
  @{ id = 'ie';            grave = 'aviso'; re = '(?i)iexplore(\.exe)?|Internet Explorer\\Quick Launch'; dica = 'Internet Explorer foi removido; fixar na barra por atalho nao funciona no Windows 11.' },
  @{ id = 'caminho-fixo';  grave = 'erro';  re = '(?i)[A-Z]:\\Users\\[^\\"''\s%]+\\';           dica = 'Caminho de um usuario especifico: quebra em outro PC. Use %USERPROFILE%, %APPDATA% ou caminho relativo.' },
  @{ id = 'unidade-fixa';  grave = 'aviso'; re = '(?i)["''\s=]D:\\|["''\s=]E:\\';               dica = 'Unidade fixa (D:, E:) pode nao existir em outro PC.' },
  @{ id = 'edge-caminho';  grave = 'aviso'; re = '(?i)Program Files \(x86\)\\Microsoft\\Edge';   dica = 'Caminho fixo do Edge; procure tambem em Program Files e use o navegador padrao se faltar.' },
  @{ id = 'taskkill-exp';  grave = 'aviso'; re = '(?i)taskkill[^\r\n]*explorer';                dica = 'Reiniciar o Explorer e agressivo no Windows 11 (barra de tarefas nova).' },
  @{ id = 'hklm-escrita';  grave = 'aviso'; re = '(?i)reg(\.exe)?\s+add\s+"?HKLM|New-ItemProperty[^\r\n]*HKLM';  dica = 'Escrever em HKLM exige administrador; prefira HKCU.' },
  @{ id = 'winver-8';      grave = 'aviso'; re = '(?i)Windows 7|Windows 8(\.1)?|windows version 6\.';  dica = 'Referencia a Windows antigo.' }
)
function Invoke-Lint([string[]]$pastas) {
  $res = New-Object System.Collections.Generic.List[object]; $nArq = 0
  $extLint = @('.bat', '.cmd', '.ps1', '.psm1', '.py', '.pyw', '.js', '.mjs', '.ts', '.tsx', '.rs', '.json', '.vbs', '.jsx', '.html', '.md')
  foreach ($p in $pastas) {
    if (-not (Test-Path $p)) { continue }
    $arqs = @(Get-Arquivos $p ($Script:IgnorarPadrao + @('dist', 'gen', 'icons', '.ae-venv', '.venv', 'venv', 'workspace', '_cache', '_dados', 'package-lock.json', 'Cargo.lock', '*.min.js', '*.map')))
    foreach ($a in $arqs) {
      if ($extLint -notcontains [IO.Path]::GetExtension($a.Cam).ToLower()) { continue }
      if ($a.Tam -gt 1.5MB) { continue }
      $nArq++
      try { $linhas = [IO.File]::ReadAllLines($a.Cam) } catch { continue }
      for ($i = 0; $i -lt $linhas.Length; $i++) {
        $l = $linhas[$i]; if ($l.Length -gt 3000) { continue }
        foreach ($r in $Script:RegrasLint) {
          if ($l -match $r.re) {
            # ignora quando a propria linha so cita a regra (comentario explicando) ou e um teste/mock
            if ($a.Rel -match '(?i)Engine[\\/](central\.ps1|tests[\\/])') { continue }   # o proprio motor cita as regras no texto
            if ($a.Rel -match '(?i)(\.test\.|[\\/]test[\\/]|mock\.|README|LEIA|\.md$)' -and $r.id -ne 'wmic') { continue }
            $res.Add([pscustomobject]@{ pasta = (Split-Path $p -Leaf); arquivo = $a.Rel; linha = $i + 1; regra = $r.id; gravidade = $r.grave; dica = $r.dica; trecho = $l.Trim().Substring(0, [Math]::Min(120, $l.Trim().Length)) })
          }
        }
      }
    }
  }
  return [pscustomobject]@{ arquivos = $nArq; achados = $res.ToArray() }
}
function Invoke-LintCmd {
  $pastas = @(); if ($Alvo) { $pastas += $Alvo }; $pastas += $Apps
  if (-not $pastas.Count) { Fail 'Diga a pasta: central.ps1 lint <pasta>' }
  $r = Invoke-Lint $pastas
  $por = $r.achados | Group-Object regra | Sort-Object Count -Descending
  Log "== Varredura: $($r.arquivos) arquivos, $($r.achados.Count) achados ==" 'titulo'
  foreach ($g in $por) { $g1 = $g.Group[0]; Log ("  {0,4}x  {1}  [{2}]  {3}" -f $g.Count, $g.Name, $g1.gravidade, $g1.dica) $(if ($g1.gravidade -eq 'erro') { 'erro' } else { 'aviso' }) }
  if ($Md) {
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.AppendLine('# Varredura de compatibilidade (Windows 11) e portabilidade'); [void]$sb.AppendLine('')
    [void]$sb.AppendLine("Gerado em $(Get-Date -Format 'yyyy-MM-dd HH:mm'): $($r.arquivos) arquivos analisados, $($r.achados.Count) achados."); [void]$sb.AppendLine('')
    foreach ($g in $por) { $g1 = $g.Group[0]; [void]$sb.AppendLine("## $($g.Name) - $($g.Count) ocorrencia(s) - $($g1.gravidade)"); [void]$sb.AppendLine($g1.dica); [void]$sb.AppendLine('')
      foreach ($x in ($g.Group | Select-Object -First 25)) { [void]$sb.AppendLine("- ``$($x.pasta)/$($x.arquivo):$($x.linha)``  ``$($x.trecho -replace '`', "'")``") }
      if ($g.Count -gt 25) { [void]$sb.AppendLine("- ... e mais $($g.Count - 25)") }; [void]$sb.AppendLine('') }
    [IO.File]::WriteAllText($Md, $sb.ToString(), (New-Object Text.UTF8Encoding($true))); Log "Relatorio: $Md" 'ok'
  }
  Emit-Resultado @{ ok = $true; arquivos = $r.arquivos; total = $r.achados.Count; porRegra = @($por | ForEach-Object { @{ regra = $_.Name; n = $_.Count; gravidade = $_.Group[0].gravidade } }) }
}

# ---------------------------------------------------------------- zip
function New-Zip([string]$destino, $entradas) {   # entradas: @{ Nome; Cam } ou @{ Nome; Texto }
  if (Test-Path $destino) { Remove-Item $destino -Force }
  New-Item -ItemType Directory -Force (Split-Path $destino -Parent) | Out-Null
  $zip = [IO.Compression.ZipFile]::Open($destino, 'Create')
  try {
    foreach ($e in $entradas) {
      if ($e.ContainsKey('Texto')) { $en = $zip.CreateEntry($e.Nome, 'Optimal'); $w = New-Object IO.StreamWriter($en.Open(), (New-Object Text.UTF8Encoding($false))); $w.Write($e.Texto); $w.Dispose() }
      else { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $e.Cam, $e.Nome, 'Optimal') }
    }
  } finally { $zip.Dispose() }
}
function Test-NomeSeguro([string]$n) {
  $n = $n -replace '\\', '/'
  if ($n.StartsWith('/') -or $n -match '^[A-Za-z]:' -or $n -match '(^|/)\.\.(/|$)' -or $n.Contains([char]0)) { return $false }
  return $true
}
function Expand-Seguro([string]$zipFile, [string]$destino, [string]$prefixo = '') {
  $dest = [IO.Path]::GetFullPath($destino).TrimEnd('\') + '\'
  $zip = [IO.Compression.ZipFile]::OpenRead($zipFile); $n = 0; $total = 0L
  try {
    if ($zip.Entries.Count -gt 50000) { throw 'Pacote com arquivos demais.' }
    foreach ($e in $zip.Entries) {
      $nome = $e.FullName -replace '\\', '/'
      if ($prefixo -and -not $nome.StartsWith($prefixo)) { continue }
      if (-not (Test-NomeSeguro $nome)) { throw "Pacote recusado: caminho perigoso dentro do zip ($nome)." }
      $rel = $nome.Substring($prefixo.Length); if (-not $rel -or $nome.EndsWith('/')) { continue }
      $alvo = [IO.Path]::GetFullPath((Join-Path $dest ($rel -replace '/', '\')))
      if (-not $alvo.StartsWith($dest, [StringComparison]::OrdinalIgnoreCase)) { throw "Pacote recusado: tentativa de escrever fora da pasta ($nome)." }
      $total += $e.Length; if ($total -gt 3GB) { throw 'Pacote grande demais (limite de 3 GB descompactado).' }
      New-Item -ItemType Directory -Force (Split-Path $alvo -Parent) | Out-Null
      [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $alvo, $true); $n++
    }
  } finally { $zip.Dispose() }
  return $n
}
function Read-EntradaZip([string]$zipFile, [string]$nome) {
  $zip = [IO.Compression.ZipFile]::OpenRead($zipFile)
  try { $e = $zip.GetEntry($nome); if (-not $e) { return $null }; $r = New-Object IO.StreamReader($e.Open(), [Text.Encoding]::UTF8); $t = $r.ReadToEnd(); $r.Dispose(); return $t } finally { $zip.Dispose() }
}

# ---------------------------------------------------------------- pack
function Find-AppPorId([string]$id) { Get-AppsInstalados | Where-Object { $_.id -eq $id } | Select-Object -First 1 }
# Segredo achado no pacote: so segue se a pessoa DIGITAR a palavra FORCAR (nao existe mais -Forcar no pack).
# Sem teclado (a Central chama o motor sem entrada) a resposta vem vazia e o pacote fica bloqueado.
function Confirma-Segredos([string]$id, $graves) {
  $tipos = @($graves | ForEach-Object { $_.regra } | Select-Object -Unique) -join ', '
  Log "  $id : $(@($graves).Count) segredo(s) grave(s) [$tipos]. Enviar assim expoe chaves/senhas a quem receber o pacote." 'erro'
  Write-Host 'Digite FORCAR para prosseguir: ' -NoNewline
  $r = $null; try { $r = [Console]::In.ReadLine() } catch {}
  Write-Host ''
  return ($r -ceq 'FORCAR')
}
function New-Capp($app, [string]$destDir) {
  $m = $app.manifesto; $pk = Get-Pacote $m
  if (-not $pk.compartilhavel) { Log "  $($app.id): NAO compartilhavel - $($pk.aviso)" 'aviso'; return $null }
  # -Completo: o app COMO ESTA (dependencias prontas, ex.: node_modules), para reinstalar sem internet; -ComDados leva tambem as SUAS configuracoes (backup pessoal)
  $completo = [bool]($Completo -or $ComDados)
  $ign = if ($completo) { $Script:IgnorarCompleto + $pk.ignorar + $pk.ignorarCompleto + $(if ($ComDados) { @() } else { $pk.privado }) } else { $Script:IgnorarPadrao + $pk.ignorar + $pk.privado }
  $arqs = @(Get-Arquivos $app.pasta $ign)
  if ($ComDados) { Log "  $($app.id): este pacote leva as SUAS configuracoes e dados: guarde so com voce, NAO compartilhe." 'aviso' }
  Log ("  {0}: {1} arquivos, {2}" -f $app.id, $arqs.Count, (Tamanho-Legivel (($arqs | Measure-Object Tam -Sum).Sum))) 'info'
  $seg = @(Find-Segredos @($arqs | Where-Object { $_.Rel -notmatch '(^|/)node_modules/' -and -not ($ComDados -and (Test-Casa $_.Rel $pk.privado)) }))
  $graves = @($seg | Where-Object grave); $leves = @($seg | Where-Object { -not $_.grave })
  foreach ($s in ($graves | Select-Object -First 8)) { Log ("    SEGREDO em {0}:{1} [{2}] {3}" -f $s.arquivo, $s.linha, $s.regra, $s.trecho) 'erro' }
  foreach ($s in ($leves | Select-Object -First 5)) { Log ("    aviso {0}:{1} [{2}]" -f $s.arquivo, $s.linha, $s.regra) 'aviso' }
  if ($graves.Count -and -not (Confirma-Segredos $app.id $graves)) { Log "  $($app.id): pacote BLOQUEADO (tire os segredos ou liste esses arquivos em pacote.privado)." 'erro'; return @{ id = $app.id; bloqueado = $true; segredos = $graves.Count } }
  $hashes = [ordered]@{}; $entradas = New-Object System.Collections.Generic.List[object]
  foreach ($a in $arqs) { if ($a.Rel -eq 'central.json') { continue }; $hashes[$a.Rel] = (Get-FileHash -Algorithm SHA256 $a.Cam).Hash.ToLower(); $entradas.Add(@{ Nome = 'app/' + $a.Rel; Cam = $a.Cam }) }
  $mjson = Get-Content -Raw -Encoding UTF8 (Join-Path $app.pasta 'central.json'); $hashes['central.json'] = ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($mjson))) -replace '-', '').ToLower()
  $cab = [ordered]@{ formato = 1; id = $app.id; nome = $m.name; versao = $pk.versao; criado = (Get-Date -Format 's'); motor = $Script:Versao; requer = $pk.requer; necessidades = @($pk.necessidades); completo = $completo; comDados = [bool]$ComDados; arquivos = $hashes }
  $lista = @(@{ Nome = 'capp.json'; Texto = ($cab | ConvertTo-Json -Depth 5) }, @{ Nome = 'app/central.json'; Texto = $mjson }) + $entradas.ToArray()
  $suf = if ($ComDados) { '-backup' } elseif ($Completo) { '-completo' } else { '' }
  $nomeArq = "{0}{1}.mrl" -f $app.id, $suf;   # sem versão no nome: a versão fica dentro do pacote (capp.json)
   $dest = Join-Path $destDir $nomeArq
  New-Zip $dest $lista
  Log ("  -> {0} ({1})" -f $nomeArq, (Tamanho-Legivel (Get-Item $dest).Length)) 'ok'
  return @{ id = $app.id; nome = $m.name; arquivo = $dest; tamanho = (Get-Item $dest).Length; versao = $pk.versao; avisos = $leves.Count }
}
function Invoke-Pack {
  if (-not $Apps.Count -and -not $Instalador) { Fail 'Diga os apps: central.ps1 pack -Apps jogatina,screenshare' }   # o instalador so da Central pode sair sem apps (os apps entram depois, por pacote .mrl)
  $dest = if ($Saida) { $Saida } else { Join-Path ([Environment]::GetFolderPath('Desktop')) 'Central-Pacote' }
  New-Item -ItemType Directory -Force $dest | Out-Null
  $pastaCapp = if ($Instalador) { Join-Path $dest '_capps' } else { $dest }; New-Item -ItemType Directory -Force $pastaCapp | Out-Null
  Log "== Criando pacotes em $dest ==" 'titulo'
  $feitos = @(); $bloq = @()
  foreach ($id in $Apps) {
    $app = Find-AppPorId $id; if (-not $app) { Log "  $id : nao esta na pasta Apps (apps de fora dela, como o Hub, nao sao exportados)." 'aviso'; continue }
    $r = New-Capp $app $pastaCapp
    if ($r -and $r.arquivo) { $feitos += $r } elseif ($r) { $bloq += $r }
  }
  if (-not $feitos.Count -and -not $Instalador) { Fail 'Nenhum pacote foi criado.' 3 }
  $setup = $null
  if ($Instalador) { if ($PorApp) { $setup = @(); foreach ($f in $feitos) { $nomeS = ((([string]$f.nome).Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '') -replace '\s+', '-') -replace '[^A-Za-z0-9\-]', ''; $nomeS += '-Setup.exe'; $setup += New-Setup $dest @($f) -SemCentral -NomeSetup $nomeS } } else { $setup = New-Setup $dest $feitos } }
  Emit-Resultado @{ ok = $true; pasta = $dest; pacotes = @($feitos | ForEach-Object { $_.arquivo }); bloqueados = @($bloq | ForEach-Object { $_.id }); instalador = $setup }
}

# ---------------------------------------------------------------- instalador unico (o proprio Central.exe)
# O instalador e o Central.exe com um zip anexado no fim: [exe][zip: instalador.json + Pacotes\*.mrl][tamanho do zip: int64][CENTRALP].
# Ao abrir, o Central.exe percebe o zip e mostra a janela de instalacao (ver Central\src-tauri\src\setup.rs) em vez da Central.
# Nada de autoextraivel, .cmd ou PowerShell escondido: e um programa so, com o icone da Central.
function New-Setup([string]$destDir, $feitos, [switch]$SemCentral, [string]$NomeSetup = 'launcher_central.exe') {
  $exe = $CentralExe
  if (-not $exe) { foreach ($c in @((Join-Path $Script:RaizAtual 'Central\Central.exe'), (Join-Path $Script:RaizAtual 'Central.exe'))) { if (Test-Path $c) { $exe = $c; break } } }
  if (-not $exe -or -not (Test-Path $exe)) { Log '  Nao achei o Central.exe para fazer o instalador (use -CentralExe).' 'erro'; return $null }
  Log "== Criando o instalador ==" 'titulo'
  $work = Join-Path $env:TEMP ('central-setup-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); New-Item -ItemType Directory -Force $work | Out-Null
  try {
    $entradas = New-Object System.Collections.Generic.List[object]
    $entradas.Add(@{ Nome = 'instalador.json'; Texto = ('{"central":' + $(if ($SemCentral) { 'false' } else { 'true' }) + '}') })
    foreach ($f in $feitos) { $entradas.Add(@{ Nome = 'Pacotes/' + [IO.Path]::GetFileName($f.arquivo); Cam = $f.arquivo }) }
    $payload = Join-Path $work 'payload.zip'; New-Zip $payload $entradas
    $alvo = Join-Path $destDir $NomeSetup; if (Test-Path $alvo) { Remove-Item $alvo -Force }
    Copy-Item $exe $alvo -Force
    $dados = [IO.File]::ReadAllBytes($payload)
    $fs = [IO.File]::Open($alvo, 'Append', 'Write')
    try { $fs.Write($dados, 0, $dados.Length); $fs.Write([BitConverter]::GetBytes([int64]$dados.Length), 0, 8); $fs.Write([Text.Encoding]::ASCII.GetBytes('CENTRALP'), 0, 8) } finally { $fs.Close() }
    Log ('  -> ' + (Split-Path $alvo -Leaf) + ' (' + (Tamanho-Legivel (Get-Item $alvo).Length) + ')') 'ok'
    return @{ arquivo = $alvo; tipo = 'exe'; tamanho = (Get-Item $alvo).Length }
  } finally { Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue }
}

# ---------------------------------------------------------------- registro do que cada app criou (desinstalar tudo)
# instalados.json (na raiz): para cada app, a pasta, os atalhos, as chaves do registro, os programas winget e os pacotes pip
# que a INSTALACAO TROUXE. So o que o motor instalou entra aqui: o que ja existia no PC nunca e removido.
function Pip-Lista { try { $j = (& python -m pip list --format=json 2>$null) | Out-String; if ($j.Trim()) { return @(($j | ConvertFrom-Json) | ForEach-Object { ([string]$_.name).ToLower() }) } } catch {}; return @() }
function Ler-Instalados { $f = Join-Path $Script:RaizAtual 'instalados.json'; if (-not (Test-Path $f)) { return @() }; try { $o = Get-Content -Raw -Encoding UTF8 $f | ConvertFrom-Json; return @($o.apps) } catch { return @() } }
function Salvar-Instalados($lista) { $f = Join-Path $Script:RaizAtual 'instalados.json'; $obj = [ordered]@{ formato = 1; apps = @($lista) }; [IO.File]::WriteAllText($f, ($obj | ConvertTo-Json -Depth 8), (New-Object Text.UTF8Encoding($false))) }
function Registrar-Instalacao($entrada) { $lista = @(Ler-Instalados | Where-Object { $_.id -ne $entrada.id }); $lista += [pscustomobject]$entrada; Salvar-Instalados $lista }
function Criar-AtalhosApp($m, [string]$dest) {
  $acoes = @($m.actions | Where-Object { $_ })
  $acao = $acoes | Where-Object { $_.PSObject.Properties['window'] -and $_.window -and $_.PSObject.Properties['command'] -and $_.command } | Select-Object -First 1
  if (-not $acao) { $acao = $acoes | Where-Object { $_.PSObject.Properties['command'] -and $_.command } | Select-Object -First 1 }
  $cmdAtalho = if ($m.PSObject.Properties['pacote'] -and $m.pacote -and $m.pacote.PSObject.Properties['atalho'] -and $m.pacote.atalho) { [string]$m.pacote.atalho } elseif ($acao) { [string]$acao.command } else { '' }   # pacote.atalho: o que o atalho abre quando a acao da Central nao mostra janela
  if (-not $cmdAtalho) { return @() }
  $icone = ''; foreach ($c in @((Join-Path $dest 'icone.ico'), (Join-Path $Script:RaizAtual 'Central.exe'), (Join-Path $Script:RaizAtual 'Central\Central.exe'))) { if (Test-Path $c) { $icone = $c; break } }
  $desc = ([string]$m.description).Trim(); if ($desc.Length -gt 200) { $desc = $desc.Substring(0, 200); $i = $desc.LastIndexOf('. '); if ($i -gt 60) { $desc = $desc.Substring(0, $i + 1) } else { $desc = $desc.TrimEnd() + '...' } }   # o .lnk corrompe com descricao longa
  $nome = (([string]$m.name) -replace '[\/:*?"<>|]', '').Trim(); if (-not $nome) { $nome = [string]$m.id }
  $args2 = "/c cd /d `"$dest`" && $cmdAtalho"
  $feitos = @()
  foreach ($p in @((Join-Path ([Environment]::GetFolderPath('Desktop')) "$nome.lnk"), (Join-Path ([Environment]::GetFolderPath('Programs')) "$nome.lnk"))) {
    $ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut($p)
    $s.TargetPath = 'cmd.exe'; $s.Arguments = $args2; $s.WorkingDirectory = $dest; $s.WindowStyle = 7
    $s.Description = $desc; if ($icone) { $s.IconLocation = "$icone,0" }; $s.Save(); $feitos += $p
  }
  return $feitos
}
function Registrar-App($m, [string]$dest, [string]$versao) {
  if ($SemRegistro) { return @() }
  $chave = "HKCU:\$ChaveDesinstalar\Central-$($m.id)"
  New-Item -Path $chave -Force | Out-Null
  Set-ItemProperty $chave 'DisplayName' ([string]$m.name); Set-ItemProperty $chave 'DisplayVersion' $versao; Set-ItemProperty $chave 'Publisher' 'Central'
  Set-ItemProperty $chave 'InstallLocation' $dest; Set-ItemProperty $chave 'NoModify' 1 -Type DWord; Set-ItemProperty $chave 'NoRepair' 1 -Type DWord
  $eng = Join-Path $Script:RaizAtual 'Engine\central.ps1'
  Set-ItemProperty $chave 'UninstallString' ('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "{0}" desinstalar-app {1} -Sim -Raiz "{2}"' -f $eng, $m.id, $Script:RaizAtual)
  return @($chave)
}
function Remover-App($e, $lista) {
  $ErrorActionPreference = 'Continue'   # stderr do pip/winget nao pode virar erro fatal (PowerShell 5.1)
  Garantir-Python
  $pasta = [string]$e.pasta; $raizApps = Join-Path $Script:RaizAtual 'Apps'
  if ($pasta) { Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($pasta, [StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force -ErrorAction SilentlyContinue }
  foreach ($a in @($e.atalhos)) { if ($a -and (Test-Path $a)) { Remove-Item $a -Force -ErrorAction SilentlyContinue; Log "  atalho removido: $(Split-Path $a -Leaf)" } }
  foreach ($k in @($e.registro)) { if ($k) { Remove-Item $k -Recurse -Force -ErrorAction SilentlyContinue } }
  foreach ($r in @($e.runs)) { if ($r) { Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name $r -ErrorAction SilentlyContinue } }
  $outros = @($lista | Where-Object { $_.id -ne $e.id })
  $pipUsados = @($outros | ForEach-Object { @($_.pip) })
  $pipSair = @(@($e.pip) | Where-Object { $_ -and ($pipUsados -notcontains $_) })
  if ($pipSair.Count) { & python -m pip uninstall -y -q @pipSair 2>$null | Out-Null; Log "  pacotes Python removidos: $($pipSair -join ', ')" }
  $wgUsados = @($outros | ForEach-Object { @($_.winget) })
  foreach ($w in @($e.winget)) { if ($w -and ($wgUsados -notcontains $w)) { & winget uninstall --id $w -e --silent 2>&1 | Out-Null; Log "  programa removido (winget): $w" } }
  if ($pasta -and $pasta.Length -gt $raizApps.Length -and $pasta.StartsWith($raizApps, [StringComparison]::OrdinalIgnoreCase)) {
    if (Test-Path $pasta) { Remove-Item $pasta -Recurse -Force -ErrorAction SilentlyContinue }
    if (Test-Path $pasta) { Log "  nao consegui apagar tudo em $pasta (algum arquivo esta em uso): feche o programa e rode de novo." 'aviso' } else { Log "  pasta removida: $pasta" }
  }
  Salvar-Instalados $outros
  if (-not $env:CENTRAL_TESTE -and @($outros).Count -eq 0) { Limpar-RaizAvulsa }
}
# Instalador avulso (sem a Central): ao remover o ULTIMO app, some tambem o motor e as pastas de apoio, e a pasta da raiz se ficar vazia.
# So vale para a raiz padrao do instalador (%LOCALAPPDATA%\Central) e sem Central.exe: a raiz de quem usa a Central nunca e tocada.
function Limpar-RaizAvulsa {
  $padrao = (Join-Path $env:LOCALAPPDATA 'Central').TrimEnd('\')
  if ($Script:RaizAtual.TrimEnd('\') -ne $padrao) { return }
  if (Test-Path (Join-Path $Script:RaizAtual 'Central.exe')) { return }
  Log '  Era o ultimo app e a Central nao esta instalada: removendo tambem o motor e as pastas de apoio.' 'info'
  $r = $Script:RaizAtual.TrimEnd('\')
  $linhas = @('@echo off', 'ping -n 4 127.0.0.1 >nul')
  foreach ($d in @('Engine', 'Logs')) { $linhas += "rd /s /q `"$r\$d`" 2>nul" }
  $linhas += "del /q `"$r\instalados.json`" `"$r\LEIA-ME.txt`" 2>nul"
  foreach ($d in @('Entrada', 'Apps')) { $linhas += "rd `"$r\$d`" 2>nul" }   # sem /s: se tiver algo seu dentro, fica
  $linhas += "rd `"$r`" 2>nul"
  $linhas += 'del "%~f0"'
  $tmp = Join-Path $env:TEMP 'central-limpar-raiz.cmd'
  [IO.File]::WriteAllText($tmp, ($linhas -join "`r`n") + "`r`n", [Text.Encoding]::ASCII)
  Start-Process cmd.exe -ArgumentList '/c', $tmp -WindowStyle Hidden
}
function Invoke-DesinstalarApp([string]$id) {
  Initialize-Log
  $lista = @(Ler-Instalados)
  $e = $lista | Where-Object { $_.id -eq $id } | Select-Object -First 1
  if (-not $e) { Fail "Nao achei o registro do app '$id'. Ele nao foi instalado por esta Central (ou ja foi removido)." }
  if (-not (Ask-Sim "Desinstalar $($e.nome) e apagar tudo o que a instalacao criou?")) { Emit-Resultado @{ ok = $false; erro = 'cancelado' }; return }
  Log "== Desinstalando $($e.nome) ==" 'titulo'
  Remover-App $e $lista
  Log "$($e.nome) removido por completo." 'ok'
  Emit-Resultado @{ ok = $true; id = $id; nome = $e.nome }
}

# ---------------------------------------------------------------- install
function Invoke-Passos([string]$dir, $passos, [string[]]$jaFeitos = @()) {
  Garantir-Python
  foreach ($p in $passos) {
    if ($p.PSObject.Properties['se'] -and $p.se -and -not (Test-Path (Join-Path $dir $p.se))) { continue }
    $nome = if ($p.PSObject.Properties['nome']) { $p.nome } else { $p.executar }
    Log "  [instalando] $nome" 'info'
    if ($SoPlano) { Log "    (plano) $($p.executar)" 'info'; continue }
    $dirp = if ($p.PSObject.Properties['em'] -and $p.em) { Join-Path $dir $p.em } else { $dir }
    if ($Script:PacoteCompleto -and ($p.executar -match '^\s*npm\b') -and (Test-Path (Join-Path $dirp 'node_modules'))) { Log '    (as dependencias ja estao no pacote: nada para baixar)' 'info'; continue }
    $ehPip = [bool]($p.executar -match 'pip')
    $pipAntes = if ($ehPip) { @(Pip-Lista) } else { @() }
    # no PowerShell 5.1, o stderr de um programa externo (ex.: o aviso do pip) vira erro fatal com 'Stop': aqui vale o codigo de saida
    $eapAntes = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { $saida = & cmd.exe /d /c "cd /d `"$dirp`" && $($p.executar)" 2>&1 | ForEach-Object { "$_" } } finally { $ErrorActionPreference = $eapAntes }
    $code = $LASTEXITCODE
    if ($ehPip) { $Script:PipAqui += @(Pip-Lista | Where-Object { $pipAntes -notcontains $_ }) }
    foreach ($l in ($saida | Select-Object -Last 12)) { if ("$l".Trim()) { Log ('    ' + "$l".Trim()) } }
    if ($code -ne 0) { Log "    falhou (codigo $code)" 'erro'; return $false }
  }
  return $true
}
# compara versoes "1.2.3": positivo se $a for mais nova que $b, 0 se iguais
function Compara-Versao([string]$a, [string]$b) {
  $pa = @(($a -split '[.\-+]') | ForEach-Object { $n = 0; if ([int]::TryParse($_, [ref]$n)) { $n } else { 0 } })
  $pb = @(($b -split '[.\-+]') | ForEach-Object { $n = 0; if ([int]::TryParse($_, [ref]$n)) { $n } else { 0 } })
  for ($i = 0; $i -lt [Math]::Max($pa.Count, $pb.Count); $i++) {
    $x = if ($i -lt $pa.Count) { $pa[$i] } else { 0 }; $y = if ($i -lt $pb.Count) { $pb[$i] } else { 0 }
    if ($x -ne $y) { return [Math]::Sign($x - $y) }
  }
  return 0
}
# arquivos do pacote que faltam ou sao diferentes no app instalado (o pacote traz o SHA-256 de cada um)
function Diferencas-Instalado($cab, [string]$dest) {
  $dif = @()
  foreach ($k in $cab.arquivos.PSObject.Properties) {
    if ($k.Name -eq 'central.json') { continue }
    $f = Join-Path $dest ($k.Name -replace '/', '\')
    if (-not (Test-Path $f)) { $dif += $k.Name; continue }
    if ((Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() -ne $k.Value) { $dif += $k.Name }
  }
  return $dif
}
function Versao-Instalada($app) {
  $v = [string](Get-Pacote $app.manifesto).versao
  $est = Join-Path $app.pasta '.instalado.json'
  if (Test-Path $est) { try { $g = [string]((Read-Json $est).versao); if ($g -and (Compara-Versao $g $v) -gt 0) { $v = $g } } catch {} }
  return $v
}
function Install-Capp([string]$arquivo) {
  if (-not (Test-Path $arquivo)) { Fail "Nao achei o pacote: $arquivo" }
  $arquivo = (Resolve-Path $arquivo).Path
  Atualizar-Path   # quem chamou (a Central aberta ha tempo) pode ter o PATH antigo
  $capJson = Read-EntradaZip $arquivo 'capp.json'
  if (-not $capJson) { Fail 'Isso nao parece um pacote da Central (falta capp.json).' }
  $cab = $capJson | ConvertFrom-Json
  $Script:PacoteCompleto = [bool]($cab.PSObject.Properties['completo'] -and $cab.completo)
  if ($cab.formato -ne 1) { Fail "Formato de pacote desconhecido ($($cab.formato)). Atualize a Central." }
  if ($cab.id -notmatch '^[a-z0-9][a-z0-9\-]{1,40}$') { Fail 'Id de pacote invalido.' }
  $mTxt = Read-EntradaZip $arquivo 'app/central.json'; if (-not $mTxt) { Fail 'Pacote sem manifesto.' }
  $m = $mTxt | ConvertFrom-Json; if ($m.id -ne $cab.id) { Fail 'O manifesto nao confere com o cabecalho do pacote.' }
  $pk = Get-Pacote $m
  $pasta = if ($m.PSObject.Properties['pasta'] -and $m.pasta) { $m.pasta } else { $cab.nome }
  $pasta = ($pasta -replace '[\\/:*?"<>|]', '').Trim(); if (-not $pasta) { $pasta = $cab.id }
  $dest = Join-Path (Join-Path $Script:RaizAtual 'Apps') $pasta
  Log "== Instalando $($cab.nome) $($cab.versao) ==" 'titulo'
  # app ja instalado: nao reinstala por cima as cegas. A versao esta DENTRO do pacote (capp.json) e do app instalado (.instalado.json).
  #   pacote mais novo -> ATUALIZA | mesma versao e arquivos iguais -> nada a fazer | mesma versao e arquivos diferentes -> avisa | instalado mais novo -> mantem
  # -Forcar reinstala mesmo assim (as configuracoes do usuario, em pacote.privado, sao sempre preservadas).
  $ja = Find-AppPorId $cab.id; $verAtual = ''; $acao = 'instalado'; $mudancas = 0
  if ($ja) {
    $dest = $ja.pasta
    $verAtual = Versao-Instalada $ja
    $cmp = Compara-Versao ([string]$cab.versao) $verAtual
    $dif = @(Diferencas-Instalado $cab $dest); $mudancas = $dif.Count
    if ($Forcar -or $cmp -gt 0) { $acao = 'atualizado' } elseif ($cmp -lt 0) { $acao = 'mais-novo' } elseif ($mudancas -gt 0) { $acao = 'diferente' } else { $acao = 'ja-atualizado' }
    $oque = switch ($acao) {
      'ja-atualizado' { 'mesma versao e arquivos iguais: nada a fazer' }
      'diferente' { "mesma versao, mas $mudancas arquivo(s) diferem do pacote: nada foi mexido (use -Forcar para atualizar)" }
      'mais-novo' { 'a versao instalada e mais nova que a do pacote: mantida' }
      default { "atualizando de $verAtual para $($cab.versao) ($mudancas arquivo(s) diferentes)" } }
    Log "  Ja instalado (versao $verAtual): $oque" 'info'
  }
  if ($SoPlano) { Log "  (plano) extrair em $dest" 'info'; $rq = Ensure-Requisitos @($cab.requer); Emit-Resultado @{ ok = $true; id = $cab.id; nome = $cab.nome; plano = $true; acao = $acao; versaoAtual = $verAtual; versaoPacote = [string]$cab.versao; mudancas = $mudancas; faltam = @($rq.pendencias); necessidades = @($cab.necessidades) }; return @{ ok = $true; id = $cab.id; plano = $true } }
  if ($acao -in 'ja-atualizado', 'mais-novo', 'diferente') {   # nada a instalar
    Emit-Resultado @{ ok = $true; id = $cab.id; nome = $cab.nome; pasta = $dest; pendencias = @(); completo = $true; acao = $acao; versaoAtual = $verAtual; versaoPacote = [string]$cab.versao; mudancas = $mudancas }
    return @{ ok = $true; id = $cab.id; completo = $true }
  }
  $pend = @()
  $Script:WingetAqui = @(); $Script:PipAqui = @()
  if (-not $SemPrereq) { $r = Ensure-Requisitos @($cab.requer); $pend = @($r.pendencias) }
  # guarda os arquivos privados do usuario (config, dados) ao atualizar
  $guarda = $null
  if ($ja) { $guarda = Join-Path $env:TEMP ('central-guarda-' + [guid]::NewGuid().ToString('N').Substring(0, 6)); New-Item -ItemType Directory -Force $guarda | Out-Null
    foreach ($pv in $pk.privado) { $o = Join-Path $dest $pv; if (Test-Path $o) { Copy-Item $o (Join-Path $guarda ($pv -replace '[\\/]', '_')) -Recurse -Force } } }
  New-Item -ItemType Directory -Force $dest | Out-Null
  $n = Expand-Seguro $arquivo $dest 'app/'
  # integridade
  $ruins = @()
  foreach ($k in $cab.arquivos.PSObject.Properties) {
    $f = Join-Path $dest ($k.Name -replace '/', '\')
    if (-not (Test-Path $f)) { $ruins += $k.Name; continue }
    if ($k.Name -eq 'central.json') { continue }
    if ((Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() -ne $k.Value) { $ruins += $k.Name }
  }
  if ($ruins.Count) { Fail ("Pacote corrompido ou alterado: " + (($ruins | Select-Object -First 5) -join ', ')) 4 }
  if ($guarda) { foreach ($pv in $pk.privado) { $o = Join-Path $guarda ($pv -replace '[\\/]', '_'); if (Test-Path $o) { Copy-Item $o (Join-Path $dest $pv) -Recurse -Force } }; Remove-Item $guarda -Recurse -Force -ErrorAction SilentlyContinue }
  Log "  $n arquivos extraidos e conferidos (SHA-256)." 'ok'
  $okPassos = $true
  if (-not $SemPrereq -and $pk.instalar.Count) { $okPassos = Invoke-Passos $dest $pk.instalar }
  $estado = @{ versao = $cab.versao; quando = (Get-Date -Format 's'); pendencias = $pend; passosOk = $okPassos }
  [IO.File]::WriteAllText((Join-Path $dest '.instalado.json'), ($estado | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
  $atal = @(); if (-not $SemAtalhos) { try { $atal = @(Criar-AtalhosApp $m $dest) } catch { Log "  Nao consegui criar os atalhos: $($_.Exception.Message)" 'aviso' } }
  $reg = @(); try { $reg = @(Registrar-App $m $dest $cab.versao) } catch { Log "  Registro no Windows falhou: $($_.Exception.Message)" 'aviso' }
  $runs = @(); if ($m.PSObject.Properties['spec'] -and $m.spec -and $m.spec.PSObject.Properties['run_values']) { $runs = @($m.spec.run_values) }
  Registrar-Instalacao @{ id = $cab.id; nome = $cab.nome; versao = $cab.versao; pasta = $dest; atalhos = $atal; registro = $reg; winget = @($Script:WingetAqui | Select-Object -Unique); pip = @($Script:PipAqui | Select-Object -Unique); runs = $runs; quando = (Get-Date -Format 's') }
  $tudo = ($pend.Count -eq 0 -and $okPassos)
  if ($tudo) { Log "  $($cab.nome) pronto." 'ok' } else { Log "  $($cab.nome) copiado, mas com pendencias: $($pend -join ', ')$(if (-not $okPassos) { ' (um passo de instalacao falhou)' })" 'aviso' }
  Emit-Resultado @{ ok = $true; id = $cab.id; nome = $cab.nome; pasta = $dest; pendencias = $pend; completo = $tudo; acao = $acao; versaoAtual = $verAtual; versaoPacote = [string]$cab.versao; mudancas = $mudancas }
  return @{ ok = $true; id = $cab.id; completo = $tudo }
}
function Invoke-InstallCmd {
  if (-not $Alvo) { Fail 'Diga o pacote: central.ps1 install <arquivo.mrl>' }
  Initialize-Log
  if (Test-Path -PathType Container $Alvo) {   # pasta com central.json: empacota em memoria e instala
    $m = Join-Path $Alvo 'central.json'; if (-not (Test-Path $m)) { Fail 'Essa pasta nao tem central.json.' }
    $j = Read-Json $m; $tmp = Join-Path $env:TEMP ('central-pasta-' + [guid]::NewGuid().ToString('N').Substring(0, 6)); New-Item -ItemType Directory -Force $tmp | Out-Null
    $fake = [pscustomobject]@{ id = $j.id; pasta = (Resolve-Path $Alvo).Path; manifesto = $j }
    $r = New-Capp $fake $tmp; if (-not $r -or -not $r.arquivo) { Fail 'Nao consegui empacotar essa pasta.' }
    try { $null = Install-Capp $r.arquivo } finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
  } else { $null = Install-Capp $Alvo }
}

# ---------------------------------------------------------------- list
function Invoke-List {
  $l = @(Get-AppsInstalados | ForEach-Object { $est = Join-Path $_.pasta '.instalado.json'; [pscustomobject]@{ id = $_.id; nome = $_.nome; pasta = $_.pasta; estado = $(if (Test-Path $est) { $e = Read-Json $est; $e.versao = Versao-Instalada $_; $e } else { $null }) } })
  if ($Json) { Emit-Resultado @{ ok = $true; raiz = $Script:RaizAtual; apps = $l; compartilhaveis = @(Get-AppsInstalados | ForEach-Object { $pk = Get-Pacote $_.manifesto; $tam = 0; if ($pk.compartilhavel) { $tam = [long](@(Get-Arquivos $_.pasta ($Script:IgnorarPadrao + $pk.ignorar + $pk.privado)) | Measure-Object Tam -Sum).Sum }; @{ id = $_.id; compartilhavel = $pk.compartilhavel; aviso = $pk.aviso; versao = $pk.versao; requer = $pk.requer; tamanho = $tam } }) } ; return }
  foreach ($a in $l) { Log ("  {0,-14} {1}  ({2})" -f $a.id, $a.nome, $a.pasta) }
}

# ---------------------------------------------------------------- loja (Releases do repositorio privado no GitHub)
# A ultima release traz catalogo.json + um .mrl por programa + Central.exe. Para testar sem internet,
# CENTRAL_LOJA_PASTA aponta para uma pasta com os mesmos arquivos.
function Get-LojaRepo {
  $f = Join-Path $Script:RaizAtual 'loja.json'
  if (Test-Path $f) { try { $r = [string](Read-Json $f).repo; if ($r -match '^[\w.\-]+/[\w.\-]+$') { return $r } } catch {} }
  return 'ghostmaneirao-eng/central-hub'
}
# o login e o do GitHub CLI: a Central nao pede nem guarda senha ou token
function Get-LojaToken {
  if ($env:CENTRAL_GITHUB_TOKEN) { return $env:CENTRAL_GITHUB_TOKEN }
  $gh = @((Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'), (Join-Path $env:LOCALAPPDATA 'Programs\GitHub CLI\gh.exe')) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $gh) { $c = Get-Command gh.exe -ErrorAction SilentlyContinue; if ($c) { $gh = $c.Source } }
  if (-not $gh) { return '' }
  $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $t = (& $gh auth token 2>$null | Out-String).Trim() } finally { $ErrorActionPreference = $eap }
  if ($LASTEXITCODE -ne 0) { return '' }
  return $t
}
# Chaves publicas que assinam o catalogo.json da Release (RSA 3072, PKCS#1 v1.5 / SHA-256). A privada fica
# so no PC de quem publica. Para trocar de chave: publique uma versao com a nova AQUI junto da antiga, depois
# remova a antiga. Sem assinatura valida a loja e as atualizacoes sao recusadas.
$Script:ChavesLoja = @(
  '<RSAKeyValue><Modulus>ldjNyKxYL3JjkLDeCXdssaN6uZSwMlCtW1C0Q9kuuAb8wQFsBtCV0SkTGdGqBUJwPRSNP/3ZR/RFigsPZm4KMdNdcsWhaYMNg0Xgcclhampdt9xW60GpHdGNRO2xHVUEOosXpSLyHJ+L/V1bu7ZYCEob5p6Q9/04tircohHK4k8UFDplTJZxrAW3D6Lqe3+sY6BuHfODr+t8MXOOSel1IN987UYy3MbEQVgpzDJQj+xYYZ1UM1Aeoy9u15K9/Ox2IbKIWtNrBWk5qxFVmXKkXcH5tSzSA1FmA2EhpRFC4fMNk+ZBU5slELp4qTgnKpE1EObzKumSre28JjcxXVGuHF4kSpfIbwIQ7Ch83dNn8knWieQNdFuQFW4F3csvrRZUiAt7kcD38FACepWhwqVINPjdaggRekwM4xR2jTYdy3imhzxI+VObvZJ0wureoWmSbZveMWDUXgc+NL5wQ5Xv6olQ3gjXTlhOsLw6N0Xy6/dpDsNoy5kGr8LNo+PDsGDV</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>'
)
function Test-AssinaturaLoja([string]$arquivo, [string]$assinatura) {
  try { $sig = [Convert]::FromBase64String(([IO.File]::ReadAllText($assinatura)).Trim()) } catch { return $false }
  $dados = [IO.File]::ReadAllBytes($arquivo)
  foreach ($k in $Script:ChavesLoja) {
    $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider
    try { $rsa.FromXmlString($k); if ($rsa.VerifyData($dados, 'SHA256', $sig)) { return $true } } catch {} finally { $rsa.Dispose() }
  }
  return $false
}
function Get-Loja {
  if ($env:CENTRAL_LOJA_PASTA) {
    $f = Join-Path $env:CENTRAL_LOJA_PASTA 'catalogo.json'
    if (-not (Test-Path $f)) { Fail 'A pasta da loja não tem catalogo.json.' }
    return @{ catalogo = (Read-Json $f); pasta = $env:CENTRAL_LOJA_PASTA; assets = @(); cab = @{}; repo = 'pasta local' }
  }
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $repo = Get-LojaRepo
  $token = Get-LojaToken
  # repositorio publico: sem login funciona (limite do GitHub: 60 consultas por hora por PC); com o login do
  # GitHub CLI, usa o token dele (limite maior e acesso a repositorio privado, se um dia voltar a ser)
  $cab = @{ 'User-Agent' = 'Central'; 'X-GitHub-Api-Version' = '2022-11-28' }
  if ($token) { $cab.Authorization = "Bearer $token" }
  try { $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers $cab -TimeoutSec 30 }
  catch {
    $st = 0; try { $st = [int]$_.Exception.Response.StatusCode } catch {}
    if ($st -eq 404) { Fail "Nenhuma versão publicada em $repo." }
    if ($st -eq 403 -and -not $token) { Fail 'O GitHub limitou as consultas deste PC por agora. Tente de novo em alguns minutos.' }
    if ($st -eq 401) { Emit-Resultado @{ ok = $false; conectar = $true; repo = $repo; erro = 'O login do GitHub expirou. Rode: gh auth login' }; exit 5 }
    Fail "Não consegui falar com o GitHub: $($_.Exception.Message)"
  }
  $loja = @{ assets = @($rel.assets); cab = $cab; repo = $repo; pasta = '' }
  $tmp = Join-Path $env:TEMP ('central-catalogo-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
  try {
    Get-LojaArquivo $loja 'catalogo.json' $tmp
    $a = $loja.assets | Where-Object { $_.name -eq 'catalogo.json.sig' } | Select-Object -First 1
    if (-not $a) { Fail 'A versão publicada não tem assinatura (catalogo.json.sig). Por segurança, nada foi baixado.' 4 }
    Get-LojaArquivo $loja 'catalogo.json.sig' "$tmp.sig"
    if (-not (Test-AssinaturaLoja $tmp "$tmp.sig")) { Fail 'A assinatura do catálogo não confere. Por segurança, nada foi baixado.' 4 }
    $loja.catalogo = Read-Json $tmp
  } finally { Remove-Item $tmp, "$tmp.sig" -Force -ErrorAction SilentlyContinue }
  return $loja
}
function Get-LojaArquivo($loja, [string]$nome, [string]$destino) {
  if ($nome -notmatch '^[\w.\-]+$') { Fail "Nome de arquivo inválido no catálogo: $nome" }
  if ($loja.pasta) { Copy-Item (Join-Path $loja.pasta $nome) $destino -Force; return }
  $a = $loja.assets | Where-Object { $_.name -eq $nome } | Select-Object -First 1
  if (-not $a) { Fail "A versão publicada não tem o arquivo $nome." }
  $cab = $loja.cab.Clone(); $cab['Accept'] = 'application/octet-stream'
  Invoke-WebRequest -Uri $a.url -Headers $cab -OutFile $destino -UseBasicParsing -TimeoutSec 600
}
function Get-LojaBaixado($loja, $item, [string]$destino) {
  Get-LojaArquivo $loja ([string]$item.arquivo) $destino
  if ((Get-FileHash -Algorithm SHA256 $destino).Hash.ToLower() -ne ([string]$item.sha256).ToLower()) { Remove-Item $destino -Force; Fail "O arquivo baixado não confere (SHA-256): $($item.arquivo)" 4 }
}
function Invoke-Loja {
  $loja = Get-Loja; $c = $loja.catalogo
  $meus = @(Get-AppsInstalados)
  $apps = @(foreach ($a in @($c.apps)) {
    $ja = $meus | Where-Object { $_.id -eq $a.id } | Select-Object -First 1
    $tem = if ($ja) { Versao-Instalada $ja } else { '' }
    $estado = if (-not $ja) { 'instalar' } elseif ((Compara-Versao ([string]$a.versao) $tem) -gt 0) { 'atualizar' } else { 'em-dia' }
    @{ id = $a.id; nome = $a.nome; versao = $a.versao; instalada = $tem; estado = $estado }
  })
  $central = $null
  if ($c.central -and $env:CENTRAL_VERSION) { $central = @{ versao = $c.central.versao; instalada = $env:CENTRAL_VERSION; atualizar = ((Compara-Versao ([string]$c.central.versao) $env:CENTRAL_VERSION) -gt 0) } }
  Emit-Resultado @{ ok = $true; repo = $loja.repo; central = $central; apps = $apps }
}
function Invoke-LojaInstalar([string]$id) {
  if ($id -notmatch '^[a-z0-9][a-z0-9\-]{1,40}$') { Fail 'Diga o programa: central.ps1 loja-instalar <id>' }
  Initialize-Log
  $loja = Get-Loja
  $tmp = Join-Path $env:TEMP ('central-loja-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); New-Item -ItemType Directory -Force $tmp | Out-Null
  try {
    if ($id -eq 'central') {
      $exe = $env:CENTRAL_EXE
      if (-not $exe -or -not (Test-Path $exe)) { Fail 'Não achei o Central.exe para atualizar.' }
      Log "== Baixando a Central $($loja.catalogo.central.versao) ==" 'titulo'
      $baixado = Join-Path $tmp 'Central.exe'
      Get-LojaBaixado $loja $loja.catalogo.central $baixado
      $novo = Join-Path (Split-Path $exe) 'Central.novo.exe'
      Copy-Item $baixado $novo -Force
      [IO.File]::WriteAllText("$novo.sha256", ([string]$loja.catalogo.central.sha256).ToLower(), [Text.Encoding]::ASCII)
      Log 'Central baixada: ela pergunta se pode reiniciar.' 'ok'
      Emit-Resultado @{ ok = $true; id = 'central'; completo = $true; versaoPacote = [string]$loja.catalogo.central.versao }
      return
    }
    $item = @($loja.catalogo.apps) | Where-Object { $_.id -eq $id } | Select-Object -First 1
    if (-not $item) { Fail "O programa '$id' não está publicado." }
    Log "== Baixando $($item.nome) $($item.versao) ==" 'titulo'
    $mrl = Join-Path $tmp "$id.mrl"
    Get-LojaBaixado $loja $item $mrl
    $null = Install-Capp $mrl
  } finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}

# ---------------------------------------------------------------- setup / desinstalar
function New-Atalho([string]$caminho, [string]$alvo, [string]$dirTrab, [string]$desc) {
  $ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut($caminho); $s.TargetPath = $alvo; $s.WorkingDirectory = $dirTrab; $s.Description = $desc; $s.Save()
}
function Invoke-Desinstalar {
  Initialize-Log
  if (-not (Ask-Sim "Remover a Central e todos os programas instalados por ela em`n$Script:RaizAtual ?`n`nSeus arquivos fora dessa pasta nao sao mexidos.")) { return }
  Get-Process Central -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Script:RaizAtual*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  $lista = @(Ler-Instalados); foreach ($e in $lista) { Log "== Desinstalando $($e.nome) ==" 'titulo'; Remover-App $e $lista; $lista = @(Ler-Instalados) }
  if (-not $SemAtalhos) { foreach ($l in @((Join-Path ([Environment]::GetFolderPath('Programs')) 'Central.lnk'), (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Central.lnk'))) { Remove-Item $l -Force -ErrorAction SilentlyContinue } }   # (no modo de teste nao toca nos atalhos reais)
  if (-not $SemRegistro) { foreach ($k in @("HKCU:\$ChaveClasses\.capp", "HKCU:\$ChaveClasses\.mrl", "HKCU:\$ChaveClasses\Central.Pacote", "HKCU:\$ChaveDesinstalar\Central") + $(if (-not $env:CENTRAL_TESTE) { @('HKCU:\Software\Central') } else { @() })) { Remove-Item $k -Recurse -Force -ErrorAction SilentlyContinue } }
  $tmpCmd = Join-Path $env:TEMP 'central-remover.cmd'
  [IO.File]::WriteAllText($tmpCmd, "@echo off`r`nping -n 3 127.0.0.1 >nul`r`nrd /s /q `"$Script:RaizAtual`"`r`ndel `"%~f0`"`r`n", [Text.Encoding]::ASCII)
  Start-Process cmd.exe -ArgumentList '/c', $tmpCmd -WindowStyle Hidden
  Log 'Central removida.' 'ok'
}

# ---------------------------------------------------------------- roteador
try {
  switch -Regex ($Comando.ToLower()) {
    '^(doctor|verificar)$' { Initialize-Log; Invoke-Doctor }
    '^lint$'               { Initialize-Log; Invoke-LintCmd }
    '^pack$'               { Initialize-Log; Invoke-Pack }
    '^install$'            { Invoke-InstallCmd }
    '^list$'               { Initialize-Log; Invoke-List }
    '^loja$'               { Invoke-Loja }
    '^loja-instalar$'      { Invoke-LojaInstalar $Alvo }
    '^desinstalar$'        { Invoke-Desinstalar }
    '^desinstalar-app$'    { Invoke-DesinstalarApp $Alvo }
    default {
      Write-Host "central.ps1 v$Script:Versao`n  doctor | lint <pasta> | pack -Apps a,b [-Instalador] | install <arquivo.mrl|.capp> | list | desinstalar`n  Opcoes: -Raiz <pasta> -Sim -SoPlano -Json -Forcar (so install) -SemPrereq" -ForegroundColor Cyan
    }
  }
} catch {
  # qualquer erro inesperado vira uma mensagem clara + resultado de erro (a Central le a linha RESULTADO)
  Fail ($_.Exception.Message) 1
}
