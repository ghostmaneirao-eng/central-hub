# Instala o servidor do AeWhisper (Python 3.10-3.12; 3.13 nao funciona com o WhisperX).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
Start-Transcript -Path "$PSScriptRoot\install_log.txt" -Force | Out-Null

$py = $null
foreach ($c in @("$env:LOCALAPPDATA\Programs\Python\Python312\python.exe",
                 "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
                 "$env:LOCALAPPDATA\Programs\Python\Python310\python.exe",
                 "C:\Program Files\Python312\python.exe",
                 "C:\Python312\python.exe")) {
  if (Test-Path $c) { $py = $c; break }
}
if (-not $py) {
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) { $py = $cmd.Source }
}
if (-not $py) { Write-Host "Python 3.10-3.12 nao encontrado. Instale o 3.12 em python.org e rode de novo."; Stop-Transcript; exit 1 }
Write-Host "Python: $py"

if (-not (Test-Path ".venv")) { & $py -m venv .venv }
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Host "ffmpeg nao encontrado no PATH. Instale o ffmpeg e rode de novo."; Stop-Transcript; exit 1 }
$vpy = ".venv\Scripts\python.exe"
& $vpy -m pip install --upgrade pip
& $vpy -m pip install torch==2.5.1 torchaudio==2.5.1 --index-url https://download.pytorch.org/whl/cu121
# constraints.txt impede o pip de trocar o torch CUDA por uma versao nova sem CUDA
& $vpy -m pip install -r requirements.txt -c constraints.txt --extra-index-url https://download.pytorch.org/whl/cu121
& $vpy -m pip install ctranslate2==4.5.0
& $vpy -c "import torch; print('CUDA disponivel:', torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else '')"

# O painel do After acha o servidor por este arquivo.
New-Item -ItemType Directory -Force "$env:APPDATA\AeWhisper" | Out-Null
Set-Content -Path "$env:APPDATA\AeWhisper\server_dir.txt" -Value $PSScriptRoot -Encoding UTF8
Write-Host "INSTALADO. Use INICIAR SERVIDOR.bat"
Stop-Transcript | Out-Null
