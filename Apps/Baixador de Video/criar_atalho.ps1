# Cria o atalho "Download Tool" (com icone) na area de trabalho e no menu Iniciar.
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$script = Join-Path $dir 'app.py'
$icone = Join-Path $dir 'icone.ico'

if (-not (Test-Path $icone)) {
    & python (Join-Path $dir 'gerar_icone.py')
}

$pyw = $null
$cmd = Get-Command pythonw.exe -ErrorAction SilentlyContinue
if ($cmd) { $pyw = $cmd.Source }
if (-not $pyw) {
    $py = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($py) {
        $cand = Join-Path (Split-Path $py.Source) 'pythonw.exe'
        if (Test-Path $cand) { $pyw = $cand }
    }
}

$ws = New-Object -ComObject WScript.Shell
function Criar($destino) {
    $lnk = $ws.CreateShortcut($destino)
    if ($pyw) {
        $lnk.TargetPath = $pyw
        $lnk.Arguments = '"' + $script + '"'
    } else {
        $lnk.TargetPath = Join-Path $dir 'Iniciar.bat'
    }
    $lnk.WorkingDirectory = $dir
    $lnk.IconLocation = "$icone,0"
    $lnk.Description = 'Download Tool'
    $lnk.Hotkey = 'CTRL+ALT+D'
    $lnk.Save()
}

Criar (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Download Tool.lnk')
Criar (Join-Path ([Environment]::GetFolderPath('Programs')) 'Download Tool.lnk')
Write-Host 'Atalho criado na area de trabalho e no menu Iniciar.'
