<#
  Limpeza-PC.ps1 - Limpeza profunda para Windows 10
  Gera log em .\Logs\Limpeza_AAAA-MM-DD_HH-mm-ss.log

  Parametros:
    -Auto           (reservado; execucao sem perguntas - o script nunca pergunta nada)
    -KillProcesses  encerra processos em segundo plano de apps que ja foram fechados
    -WindowsOld     remove Windows.old / $Windows.~BT / $Windows.~WS (impede voltar a versao anterior)
    -ResetBase      DISM /ResetBase (remove de vez as versoes antigas de atualizacoes; nao da para desinstalar updates depois)
    -NoOpenLog      nao abre o log no Bloco de Notas no final
#>
[CmdletBinding()]
param(
    [switch]$Auto,
    [switch]$KillProcesses,
    [switch]$WindowsOld,
    [switch]$ResetBase,
    [switch]$NoOpenLog
)

$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

# ---------- Admin ----------
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "Este script precisa ser executado como Administrador. Use o Limpar.bat." -ForegroundColor Red
    exit 1
}

# ---------- Log ----------
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LogDir = Join-Path $ScriptDir 'Logs'
if (-not (Test-Path -LiteralPath $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }
$LogFile = Join-Path $LogDir ("Limpeza_{0}.log" -f (Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'))

function Write-Log {
    param([string]$Message, [string]$Color = 'Gray')
    $line = "[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $Message
    Add-Content -LiteralPath $LogFile -Value $line -Encoding UTF8
    Write-Host $line -ForegroundColor $Color
}

function Write-Section([string]$Title) {
    Add-Content -LiteralPath $LogFile -Value "" -Encoding UTF8
    Write-Log ("===== {0} =====" -f $Title) 'Cyan'
}

function Format-Size([double]$Bytes) {
    if ($Bytes -ge 1GB) { return ("{0:N2} GB" -f ($Bytes / 1GB)) }
    if ($Bytes -ge 1MB) { return ("{0:N2} MB" -f ($Bytes / 1MB)) }
    if ($Bytes -ge 1KB) { return ("{0:N1} KB" -f ($Bytes / 1KB)) }
    return ("{0:N0} B" -f $Bytes)
}

function Get-FreeSpace {
    $d = New-Object System.IO.DriveInfo($env:SystemDrive)
    return [int64]$d.AvailableFreeSpace
}

function Get-FreeRamMB {
    $os = Get-CimInstance Win32_OperatingSystem
    return [math]::Round($os.FreePhysicalMemory / 1KB, 0)
}

function Get-DirInfo([string]$Path) {
    $c = 0; $s = [int64]0
    if (Test-Path -LiteralPath $Path) {
        Get-ChildItem -LiteralPath $Path -Recurse -Force -File -ErrorAction SilentlyContinue |
            ForEach-Object { $c++; $s += $_.Length }
    }
    [pscustomobject]@{ Count = $c; Size = $s }
}

$script:Results = New-Object System.Collections.ArrayList
$script:TotalFreed = [int64]0
$script:TotalFiles = 0

function Clear-Target {
    param([string]$Label, [string[]]$Paths)

    $targets = @()
    foreach ($p in $Paths) {
        foreach ($r in @(Resolve-Path -Path $p -ErrorAction SilentlyContinue)) { $targets += $r.ProviderPath }
    }
    $targets = $targets | Select-Object -Unique

    if (-not $targets -or $targets.Count -eq 0) {
        Write-Log ("[--] {0}: nao encontrado / nada a limpar" -f $Label) 'DarkGray'
        [void]$script:Results.Add([pscustomobject]@{ Item = $Label; Files = 0; Freed = [int64]0 })
        return
    }

    $bCount = 0; $bSize = [int64]0
    foreach ($t in $targets) { $i = Get-DirInfo $t; $bCount += $i.Count; $bSize += $i.Size }

    foreach ($t in $targets) {
        $item = Get-Item -LiteralPath $t -Force -ErrorAction SilentlyContinue
        if (-not $item) { continue }
        if ($item.PSIsContainer) {
            Get-ChildItem -LiteralPath $t -Force -ErrorAction SilentlyContinue |
                Where-Object { -not ($_.Attributes -band [System.IO.FileAttributes]::ReparsePoint) } |
                ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
        } else {
            Remove-Item -LiteralPath $t -Force -ErrorAction SilentlyContinue
        }
    }

    $aCount = 0; $aSize = [int64]0
    foreach ($t in $targets) { $i = Get-DirInfo $t; $aCount += $i.Count; $aSize += $i.Size }

    $freed = [math]::Max([int64]0, $bSize - $aSize)
    $files = [math]::Max(0, $bCount - $aCount)
    $script:TotalFreed += $freed
    $script:TotalFiles += $files
    [void]$script:Results.Add([pscustomobject]@{ Item = $Label; Files = $files; Freed = $freed })

    if ($bCount -eq 0) {
        Write-Log ("[OK] {0}: ja estava limpo" -f $Label) 'DarkGray'
    } else {
        $left = if ($aCount -gt 0) { " ({0} arquivos em uso/protegidos foram mantidos)" -f $aCount } else { "" }
        Write-Log ("[OK] {0}: {1} arquivos removidos, {2} liberados{3}" -f $Label, $files, (Format-Size $freed), $left) 'Green'
    }
}

# ---------- Inicio ----------
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$os = Get-CimInstance Win32_OperatingSystem
Write-Log "LIMPEZA PROFUNDA DO WINDOWS - INICIO" 'Yellow'
Write-Log ("Computador: {0} | Usuario: {1} | {2}" -f $env:COMPUTERNAME, $env:USERNAME, $os.Caption)
Write-Log ("Opcoes: KillProcesses={0} WindowsOld={1} ResetBase={2}" -f $KillProcesses.IsPresent, $WindowsOld.IsPresent, $ResetBase.IsPresent)

$diskBefore = Get-FreeSpace
$ramBefore = Get-FreeRamMB
Write-Log ("Disco {0} livre antes: {1}" -f $env:SystemDrive, (Format-Size $diskBefore))
Write-Log ("RAM livre antes: {0} MB de {1} MB" -f $ramBefore, [math]::Round($os.TotalVisibleMemorySize / 1KB, 0))

# ---------- 1. Processos de apps fechados ----------
Write-Section "1. ANALISE DE PROCESSOS EM SEGUNDO PLANO"
try {
    $svcPids = @{}
    Get-CimInstance Win32_Service | ForEach-Object { if ($_.ProcessId -gt 0) { $svcPids[[int]$_.ProcessId] = $true } }
    $allProcs = Get-Process -ErrorAction SilentlyContinue
    $namesWithWindow = @($allProcs | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -ExpandProperty Name -Unique)

    $protect = @(
        'explorer','svchost','csrss','dwm','winlogon','services','lsass','System','Idle','Registry','smss','wininit',
        'fontdrvhost','sihost','taskhostw','ctfmon','conhost','powershell*','pwsh*','cmd','WindowsTerminal','OpenConsole',
        'Claude*','claude*','Anthropic*','cowork*','node','MsMpEng','NisSrv','SecurityHealth*','MsSense',
        'nvidia*','NV*','Nv*','Rtk*','Realtek*','RAVCpl64','Intel*','igfx*','AMD*','Radeon*','Synaptics*','SynTP*','ELAN*',
        'Dell*','HP*','Lenovo*','Asus*','Logi*','OneDrive*','Dropbox*','GoogleDrive*','vm*','wsl*','docker*','Docker*',
        'audiodg','RuntimeBroker','SearchHost','ShellExperienceHost','StartMenuExperienceHost','TextInputHost',
        'ApplicationFrameHost','dllhost','WmiPrvSE','spoolsv','Avast*','avg*','Kaspersky*','avp','Norton*','McAfee*','Bitdefender*'
    )

    $cands = @()
    foreach ($p in $allProcs) {
        if ($p.Id -eq $PID -or $p.SessionId -eq 0) { continue }
        if ($p.MainWindowHandle -ne 0) { continue }
        if ($svcPids.ContainsKey([int]$p.Id)) { continue }
        if ($namesWithWindow -contains $p.Name) { continue }
        $path = $null
        try { $path = $p.Path } catch {}
        if ([string]::IsNullOrEmpty($path)) { continue }
        if ($path.StartsWith($env:windir, [StringComparison]::OrdinalIgnoreCase)) { continue }
        if ($path -match '\\WindowsApps\\|\\SystemApps\\') { continue }
        $skip = $false
        foreach ($pat in $protect) { if ($p.Name -like $pat) { $skip = $true; break } }
        if ($skip) { continue }
        $cands += [pscustomobject]@{ Name = $p.Name; Id = $p.Id; MemMB = [math]::Round($p.WorkingSet64 / 1MB, 1); Path = $path }
    }

    if ($cands.Count -eq 0) {
        Write-Log "Nenhum processo orfao encontrado (apps sem janela aberta e fora do sistema)." 'Green'
    } else {
        Write-Log ("Encontrados {0} processos de apps SEM janela aberta (possivelmente apps fechados que continuam rodando):" -f $cands.Count) 'Yellow'
        $cands | Group-Object Name | Sort-Object { ($_.Group | Measure-Object MemMB -Sum).Sum } -Descending | ForEach-Object {
            $mem = ($_.Group | Measure-Object MemMB -Sum).Sum
            Write-Log ("   - {0}  x{1}  ~{2} MB  ({3})" -f $_.Name, $_.Count, $mem, $_.Group[0].Path) 'Yellow'
        }
        if ($KillProcesses) {
            Write-Log "Encerrando esses processos (opcao -KillProcesses)..." 'Yellow'
            $killed = 0; $memFreed = 0.0
            foreach ($c in $cands) {
                try {
                    Stop-Process -Id $c.Id -Force -ErrorAction Stop
                    $killed++; $memFreed += $c.MemMB
                    Write-Log ("   [ENCERRADO] {0} (PID {1}, {2} MB)" -f $c.Name, $c.Id, $c.MemMB) 'Green'
                } catch {
                    Write-Log ("   [FALHOU] {0} (PID {1}): {2}" -f $c.Name, $c.Id, $_.Exception.Message) 'Red'
                }
            }
            Write-Log ("Processos encerrados: {0} (~{1} MB de RAM)" -f $killed, [math]::Round($memFreed, 1)) 'Green'
        } else {
            Write-Log "Somente analise: nenhum processo foi encerrado (use a opcao de encerrar no Limpar.bat)." 'Gray'
        }
    }
} catch {
    Write-Log ("Erro na analise de processos: {0}" -f $_.Exception.Message) 'Red'
}

# ---------- 2. Temporarios e caches ----------
Write-Section "2. ARQUIVOS TEMPORARIOS E CACHES"
$lad = $env:LOCALAPPDATA
$rad = $env:APPDATA
$pd  = $env:ProgramData
$win = $env:windir

Clear-Target "Temp do usuario" @($env:TEMP, "$lad\Temp")
Clear-Target "Temp do Windows" @("$win\Temp")
Clear-Target "Prefetch" @("$win\Prefetch")
Clear-Target "Miniaturas (thumbnails)" @("$lad\Microsoft\Windows\Explorer\thumbcache_*.db", "$lad\Microsoft\Windows\Explorer\iconcache_*.db")
Clear-Target "Relatorios de erro (WER)" @("$pd\Microsoft\Windows\WER\ReportQueue", "$pd\Microsoft\Windows\WER\ReportArchive", "$pd\Microsoft\Windows\WER\Temp", "$lad\Microsoft\Windows\WER")
Clear-Target "Despejos de memoria / crash dumps" @("$win\MEMORY.DMP", "$win\Minidump", "$win\LiveKernelReports", "$lad\CrashDumps")
Clear-Target "Logs do Windows (CBS, DISM, etc.)" @("$win\Logs\CBS\*.log", "$win\Logs\CBS\*.cab", "$win\Logs\DISM\*.log", "$win\Panther\*.log", "$win\Temp\CBS")
Clear-Target "Cache de shaders (DirectX/NVIDIA/AMD)" @("$lad\D3DSCache", "$lad\NVIDIA\DXCache", "$lad\NVIDIA\GLCache", "$lad\AMD\DxCache", "$lad\AMD\GLCache")
Clear-Target "Arquivos recentes de rede/ofimatica (cache Office)" @("$lad\Microsoft\Office\16.0\OfficeFileCache", "$lad\Microsoft\Windows\INetCache")

# ---------- 3. Navegadores ----------
Write-Section "3. CACHE DOS NAVEGADORES (cookies, senhas e historico sao preservados)"
Clear-Target "Google Chrome (cache)" @(
    "$lad\Google\Chrome\User Data\*\Cache", "$lad\Google\Chrome\User Data\*\Code Cache",
    "$lad\Google\Chrome\User Data\*\GPUCache", "$lad\Google\Chrome\User Data\*\Service Worker\CacheStorage",
    "$lad\Google\Chrome\User Data\ShaderCache", "$lad\Google\Chrome\User Data\GrShaderCache")
Clear-Target "Microsoft Edge (cache)" @(
    "$lad\Microsoft\Edge\User Data\*\Cache", "$lad\Microsoft\Edge\User Data\*\Code Cache",
    "$lad\Microsoft\Edge\User Data\*\GPUCache", "$lad\Microsoft\Edge\User Data\*\Service Worker\CacheStorage",
    "$lad\Microsoft\Edge\User Data\ShaderCache", "$lad\Microsoft\Edge\User Data\GrShaderCache")
Clear-Target "Mozilla Firefox (cache)" @("$lad\Mozilla\Firefox\Profiles\*\cache2", "$lad\Mozilla\Firefox\Profiles\*\startupCache")
Clear-Target "Brave (cache)" @("$lad\BraveSoftware\Brave-Browser\User Data\*\Cache", "$lad\BraveSoftware\Brave-Browser\User Data\*\Code Cache", "$lad\BraveSoftware\Brave-Browser\User Data\*\GPUCache")
Clear-Target "Opera (cache)" @("$lad\Opera Software\Opera Stable\Cache", "$rad\Opera Software\Opera Stable\Cache")

Write-Section "4. CACHE DE APPS COMUNS"
Clear-Target "Discord (cache)" @("$rad\discord\Cache", "$rad\discord\Code Cache", "$rad\discord\GPUCache")
Clear-Target "Microsoft Teams (cache)" @("$rad\Microsoft\Teams\Cache", "$rad\Microsoft\Teams\Code Cache", "$rad\Microsoft\Teams\GPUCache", "$rad\Microsoft\Teams\tmp")
Clear-Target "Spotify (cache)" @("$lad\Spotify\Storage", "$lad\Spotify\Data")
Clear-Target "Steam (cache web/log)" @("$lad\Steam\htmlcache", "${env:ProgramFiles(x86)}\Steam\logs", "${env:ProgramFiles(x86)}\Steam\dumps")

# ---------- 5. Windows Update ----------
Write-Section "5. WINDOWS UPDATE E ATUALIZACOES ANTIGAS"
$wasRunning = @()
foreach ($s in 'wuauserv', 'bits', 'dosvc') {
    $sv = Get-Service -Name $s -ErrorAction SilentlyContinue
    if ($sv -and $sv.Status -eq 'Running') {
        $wasRunning += $s
        Stop-Service -Name $s -Force -ErrorAction SilentlyContinue
    }
}
Clear-Target "Cache de download do Windows Update" @("$win\SoftwareDistribution\Download")
Clear-Target "Otimizacao de entrega (Delivery Optimization)" @("$pd\Microsoft\Windows\DeliveryOptimization\Cache", "$win\ServiceProfiles\NetworkService\AppData\Local\Microsoft\Windows\DeliveryOptimization\Cache")
foreach ($s in $wasRunning) { Start-Service -Name $s -ErrorAction SilentlyContinue }

Write-Log "Limpando componentes antigos de atualizacoes (DISM StartComponentCleanup) - pode demorar alguns minutos..." 'Yellow'
try {
    $fb = Get-FreeSpace
    $dismArgs = '/online /Cleanup-Image /StartComponentCleanup /NoRestart'
    if ($ResetBase) { $dismArgs = '/online /Cleanup-Image /StartComponentCleanup /ResetBase /NoRestart' }
    $out = & cmd.exe /c "dism.exe $dismArgs 2>&1"
    $code = $LASTEXITCODE
    $fa = Get-FreeSpace
    $gain = [math]::Max([int64]0, $fa - $fb)
    $script:TotalFreed += $gain
    [void]$script:Results.Add([pscustomobject]@{ Item = "WinSxS / atualizacoes antigas (DISM)"; Files = 0; Freed = $gain })
    if ($code -eq 0) {
        Write-Log ("[OK] DISM concluido, espaco liberado (estimado): {0}{1}" -f (Format-Size $gain), $(if ($ResetBase) { " [ResetBase]" } else { "" })) 'Green'
    } else {
        Write-Log ("[AVISO] DISM retornou codigo {0}: {1}" -f $code, (($out | Select-Object -Last 3) -join ' | ')) 'Yellow'
    }
} catch {
    Write-Log ("Erro no DISM: {0}" -f $_.Exception.Message) 'Red'
}

if ($WindowsOld) {
    Write-Log "Removendo instalacoes antigas do Windows (Windows.old etc.)..." 'Yellow'
    foreach ($d in "$env:SystemDrive\Windows.old", "$env:SystemDrive\`$Windows.~BT", "$env:SystemDrive\`$Windows.~WS") {
        if (Test-Path -LiteralPath $d) {
            $info = Get-DirInfo $d
            & takeown.exe /F $d /R /A /D Y 2>&1 | Out-Null
            & icacls.exe $d /grant "*S-1-5-32-544:(OI)(CI)F" /T /C /Q 2>&1 | Out-Null
            Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue
            $left = Get-DirInfo $d
            $freed = [math]::Max([int64]0, $info.Size - $left.Size)
            $script:TotalFreed += $freed; $script:TotalFiles += [math]::Max(0, $info.Count - $left.Count)
            [void]$script:Results.Add([pscustomobject]@{ Item = (Split-Path $d -Leaf); Files = [math]::Max(0, $info.Count - $left.Count); Freed = $freed })
            Write-Log ("[OK] {0}: {1} liberados" -f $d, (Format-Size $freed)) 'Green'
        } else {
            Write-Log ("[--] {0}: nao existe" -f $d) 'DarkGray'
        }
    }
}

# ---------- 6. Lixeira ----------
Write-Section "6. LIXEIRA"
try {
    $rb = [int64]0; $rbc = 0
    foreach ($drv in (Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue)) {
        $p = Join-Path $drv.Root '$Recycle.Bin'
        if (Test-Path -LiteralPath $p -ErrorAction SilentlyContinue) { $i = Get-DirInfo $p; $rb += $i.Size; $rbc += $i.Count }
    }
    Clear-RecycleBin -Force -ErrorAction SilentlyContinue
    $script:TotalFreed += $rb; $script:TotalFiles += $rbc
    [void]$script:Results.Add([pscustomobject]@{ Item = "Lixeira"; Files = $rbc; Freed = $rb })
    Write-Log ("[OK] Lixeira esvaziada: {0} arquivos, {1}" -f $rbc, (Format-Size $rb)) 'Green'
} catch {
    Write-Log ("Erro ao esvaziar a lixeira: {0}" -f $_.Exception.Message) 'Red'
}

# ---------- 7. Rede ----------
Write-Section "7. REDE"
try {
    & ipconfig.exe /flushdns 2>&1 | Out-Null
    Write-Log "[OK] Cache DNS limpo" 'Green'
} catch { Write-Log "Falha ao limpar DNS" 'Red' }

# ---------- 8. RAM ----------
Write-Section "8. LIMPEZA DE MEMORIA RAM"
try {
    if (-not ('MemCleaner' -as [type])) {
        Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MemCleaner {
    [DllImport("psapi.dll")]
    public static extern bool EmptyWorkingSet(IntPtr hProcess);
}
"@
    }
    $ramMid = Get-FreeRamMB
    $trimmed = 0
    foreach ($p in (Get-Process -ErrorAction SilentlyContinue)) {
        try { if ([MemCleaner]::EmptyWorkingSet($p.Handle)) { $trimmed++ } } catch {}
    }
    Start-Sleep -Seconds 2
    $ramAfter = Get-FreeRamMB
    Write-Log ("[OK] Working set reduzido em {0} processos. RAM livre: {1} MB -> {2} MB (+{3} MB)" -f $trimmed, $ramMid, $ramAfter, ($ramAfter - $ramMid)) 'Green'
} catch {
    Write-Log ("Erro na limpeza de RAM: {0}" -f $_.Exception.Message) 'Red'
}

# ---------- Resumo ----------
$sw.Stop()
$diskAfter = Get-FreeSpace
$ramFinal = Get-FreeRamMB
Write-Section "RESUMO"
foreach ($r in ($script:Results | Sort-Object Freed -Descending)) {
    $line = "{0}  {1}  {2}" -f $r.Item.PadRight(52), ("{0} arq." -f $r.Files).PadLeft(12), (Format-Size $r.Freed).PadLeft(12)
    Write-Log $line
}
Write-Log ("-" * 80)
Write-Log ("Total removido: {0} arquivos | {1} (soma dos itens)" -f $script:TotalFiles, (Format-Size $script:TotalFreed)) 'Green'
Write-Log ("Disco {0} livre: {1} -> {2} (ganho real: {3})" -f $env:SystemDrive, (Format-Size $diskBefore), (Format-Size $diskAfter), (Format-Size ([math]::Max([int64]0, $diskAfter - $diskBefore)))) 'Green'
Write-Log ("RAM livre: {0} MB -> {1} MB" -f $ramBefore, $ramFinal) 'Green'
Write-Log ("Duracao: {0:mm\:ss}" -f $sw.Elapsed)
Write-Log ("Log salvo em: {0}" -f $LogFile) 'Cyan'
Write-Log "LIMPEZA CONCLUIDA" 'Yellow'

if (-not $NoOpenLog) { Start-Process notepad.exe -ArgumentList "`"$LogFile`"" }
