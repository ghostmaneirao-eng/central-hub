# Liga o vigia da Central na Inicializacao do Windows (escondido) e ja o inicia agora.
# Com ele, toda alteracao salva no codigo da Central vira um Central.exe novo, que a Central aberta
# troca sozinha assim que nenhum app dela estiver rodando. Os apps em Apps\ ja reiniciam sozinhos.
# Desligar: apagar o atalho "Central - vigia" da pasta Inicializar (shell:startup).
$vigia = Join-Path $PSScriptRoot 'vigiar.ps1'
$args_ = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$vigia`" -Oculto"
$atalho = Join-Path ([Environment]::GetFolderPath('Startup')) 'Central - vigia.lnk'
$ws = New-Object -ComObject WScript.Shell
$l = $ws.CreateShortcut($atalho)
$l.TargetPath = (Get-Command powershell).Source
$l.Arguments = $args_
$l.WorkingDirectory = Split-Path $PSScriptRoot
$l.WindowStyle = 7
$l.Description = 'Atualiza a Central sozinha quando o codigo muda'
$l.Save()
Start-Process powershell -ArgumentList $args_ -WindowStyle Hidden
Write-Host "Vigia ligado: $atalho"
