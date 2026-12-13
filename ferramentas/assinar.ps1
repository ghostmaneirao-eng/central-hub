# Assina um arquivo (o catalogo.json da Release) com a chave privada da Central e grava <arquivo>.sig
# (base64 da assinatura RSA PKCS#1 v1.5 / SHA-256). A chave privada fica FORA do repositorio:
#   %USERPROFILE%\.central\chave-catalogo.xml   (faca backup: sem ela as Centrais instaladas recusam atualizacoes)
# -Gerar cria a chave (uma vez) e imprime a chave publica para fixar no motor (central.ps1, $Script:ChavesLoja).
param([string]$Arquivo, [switch]$Gerar)
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $env:USERPROFILE '.central'
$priv = Join-Path $pasta 'chave-catalogo.xml'
if ($Gerar) {
  if (Test-Path $priv) { throw "A chave ja existe: $priv" }
  New-Item -ItemType Directory -Force $pasta | Out-Null
  $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider 3072
  [IO.File]::WriteAllText($priv, $rsa.ToXmlString($true), [Text.Encoding]::ASCII)
  $rsa.ToXmlString($false)
  exit 0
}
if (-not (Test-Path $priv)) { throw "Falta a chave privada em $priv (rode com -Gerar uma vez, ou restaure o backup)." }
$rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider
$rsa.FromXmlString([IO.File]::ReadAllText($priv))
$sig = $rsa.SignData([IO.File]::ReadAllBytes($Arquivo), 'SHA256')
[IO.File]::WriteAllText("$Arquivo.sig", [Convert]::ToBase64String($sig), [Text.Encoding]::ASCII)
"assinado: $Arquivo.sig"
