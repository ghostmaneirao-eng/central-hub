# Central

Launcher para Windows 10/11 (Tauri 2 + React) que lista, abre, atualiza, instala e remove programas.

Criado por **@mais_um_murilo** (Instagram).

## Instalar

Baixe `launcher_central.exe` na página de **Releases** deste repositório e abra.

## Atualizações

A Central consulta a última Release deste repositório ao abrir e a cada 6 horas. Havendo versão nova, mostra uma
notificação do Windows e um ponto no botão **Adicionar**; ali, em **Do GitHub**, há **Instalar** e **Atualizar**.

Como o repositório é privado, o PC precisa estar conectado a uma conta com acesso:

```powershell
winget install -e --id GitHub.cli
gh auth login
```

A Central usa esse login na hora da consulta e não guarda senha nem token.

## O que é cada parte

| Pasta | É | O que tem |
|---|---|---|
| `ui/` | Central | Interface (React + Vite) |
| `src-tauri/` | Central | Backend em Rust e o motor de instalação (`motor/central.ps1`) |
| `Apps/` | Programas | Um por pasta. Descrição em [Apps/README.md](Apps/README.md) |
| `ferramentas/` | Build | Compila a Central e gera o instalador |

## Compilar

```powershell
winget install -e --id Git.Git
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Python.Python.3.12
winget install -e --id Rustlang.Rustup
winget install -e --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

Depois, num PowerShell novo:

```powershell
npm ci --prefix ui
powershell -ExecutionPolicy Bypass -File ferramentas\construir.ps1 -Instalador
```

Para rodar a partir desta pasta, crie um arquivo vazio `central.local` ao lado do `Central.exe`.
Não coloque o código dentro da pasta onde a Central está instalada: o desinstalador apaga aquela pasta.
