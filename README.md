<div align="center">

<img src="src-tauri/icons/icon.ico" width="72" alt="">

# Central

**Um lugar só para os seus programas no Windows.**<br>
Abre, instala, atualiza e remove ferramentas com um clique, com uma interface animada e um perfil seu.

[**Baixar a última versão**](https://github.com/ghostmaneirao-eng/central-hub/releases/latest) ·
[Programas](Apps/README.md) ·
[Como funciona](#como-funciona) ·
[Compilar](#compilar)

![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Rust](https://img.shields.io/badge/Rust-backend-000000?logo=rust&logoColor=white)

<img src="docs/midia/central/01-inicio.png" alt="Tela inicial da Central" width="860">

</div>

> Todas as imagens desta página usam dados simulados: nenhum arquivo, conta ou pessoa real aparece.

## O que é

A Central é um launcher para Windows feito em **Tauri 2 + React**. Ela junta numa grade só os programas que você usa
no dia a dia — cada um com o seu servidor, a sua janela e as suas dependências — e cuida da parte chata:

- **Instala com um clique**: um pacote `.mrl` traz o programa inteiro; a Central desempacota, instala o que ele
  precisa (Python, Node, ffmpeg, modelos…) e coloca na grade. Também dá para instalar direto daqui do GitHub.
- **Abre do jeito certo**: liga o servidor do programa, espera ele ficar pronto e mostra a tela dele dentro da Central.
- **Atualiza sozinha**: confere este repositório ao abrir e a cada 6 horas; avisa quando há versão nova da Central ou
  de algum programa.
- **Remove sem deixar lixo**: mostra o que vai sair, o que fica (bibliotecas usadas por outros) e libera espaço.
- **Fica com você**: o X não encerra — a Central vira uma **barra no topo da tela**, sempre à mão, e segue na bandeja.

## Tour

<table>
<tr>
<td width="50%"><img src="docs/midia/central/03-primeiro-login.png" alt="Primeiro login"><br><b>Primeiro login</b><br>Boas-vindas animadas e um perfil em etapas, como a instalação do Windows: nome, @, foto, banner, cor e moldura animada.</td>
<td width="50%"><img src="docs/midia/central/04-barra-do-topo.png" alt="Barra do topo"><br><b>Barra do topo</b><br>Ao fechar no X, a Central sobe e vira uma barra translúcida. Passe o mouse para ver os apps; arraste para grudar em qualquer borda ou quina de qualquer monitor.</td>
</tr>
<tr>
<td><img src="docs/midia/central/05-baixar-midia.png" alt="Baixar Mídia"><br><b>Programas dentro da Central</b><br>Cada programa abre na própria área, com trilho lateral para trocar entre eles.</td>
<td><img src="docs/midia/central/06-transcritor.png" alt="Transcritor"><br><b>Legendas animadas</b><br>O Transcritor ouve seus vídeos e devolve legendas no estilo dos Reels.</td>
</tr>
<tr>
<td><img src="docs/midia/central/07-gravador.png" alt="Gravador de Chamadas"><br><b>Gravador de Chamadas</b><br>Cada voz do Discord numa faixa separada do OBS.</td>
<td><img src="docs/midia/central/08-otimizador.png" alt="Otimizador"><br><b>Otimizador</b><br>Análise do disco e limpeza do Windows, com confirmação antes de apagar.</td>
</tr>
</table>

<div align="center"><img src="docs/midia/central/abrir-um-programa.gif" alt="Abrindo um programa" width="720"></div>

## Programas

| Programa | Para que serve |
|---|---|
| **Transcritor** | Legendas animadas para Reels e TikTok a partir da fala do vídeo |
| **Baixar Mídia** | Acha o vídeo da aba aberta e baixa em boa qualidade |
| **Gravador de Chamadas** | Vozes do Discord em faixas separadas no OBS |
| **Otimizador** | Manutenção do Windows: análise do disco e limpeza |
| **Controle pelo Celular** | Controla o PC pelo navegador do celular |
| **Monitor do PC** | Peças, gargalo e sugestões de upgrade |
| **Radar de Vagas** | Vagas de design e vídeo num só lugar |
| **Transmitir Tela** | Compartilha a tela pela internet com amigos, com chat e reações |
| **Biblioteca Steam** | Roleta e organização da sua biblioteca Steam |

Cada um tem guia, GIF e passo a passo em **[Apps/README.md](Apps/README.md)**.

## Instalar

1. Baixe **`launcher_central.exe`** em [Releases](https://github.com/ghostmaneirao-eng/central-hub/releases/latest).
2. Abra. Ele instala a Central (e o WebView2, se faltar) e cria o atalho.
3. Na Central, clique no botão **Adicionar** → **Do GitHub** e escolha os programas.

Não precisa de conta no GitHub. Se o Windows SmartScreen avisar, clique em **Mais informações → Executar assim mesmo**
(o instalador não é assinado digitalmente).

## Como funciona

```
Central.exe (Tauri / Rust)
├── interface (React 19 + Vite, motion para as animações)
├── motor de instalação (PowerShell: pacotes .mrl, dependências, desinstalação)
└── Apps/<programa>/central.json  → nome, versão, porta, como abrir e o que precisa
```

- **Atualizações**: a Central lê a última Release daqui (`catalogo.json` + pacotes) e confere o SHA-256 de cada arquivo
  antes de instalar. Sem login usa o limite público do GitHub; com o GitHub CLI conectado (`gh auth login`), usa o login.
- **Privacidade**: nada é enviado para fora além das consultas ao GitHub. O perfil (foto, nome, @) fica só no seu PC.
- **Janela**: sem a barra do Windows, com cantos arredondados; a barra do topo é uma janela sempre por cima que deixa o
  mouse atravessar tudo fora dela.

## Estrutura

| Pasta | O que tem |
|---|---|
| `ui/` | Interface da Central (React + Vite). Componentes em `ui/src/ui`, perfil em `ui/src/perfil`, barra em `ui/src/notch` |
| `src-tauri/` | Backend em Rust e o motor de instalação (`motor/central.ps1`) |
| `Apps/` | Os programas, um por pasta, cada um com o seu `central.json` |
| `docs/midia/` | Imagens e GIFs desta página e do guia dos programas |
| `ferramentas/` | Scripts de build e de prints |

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

## Criador

Feito por **@mais_um_murilo** (Instagram).
