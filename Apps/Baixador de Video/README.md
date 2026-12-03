# Baixador de Vídeo

Uma janelinha encostada no canto da tela que **lê a aba aberta do navegador e os links que você copia (Ctrl+C)** e cria um cartão para cada vídeo ou post. Um clique e o arquivo é baixado na maior qualidade disponível, sem você abrir site nenhum, colar em conversor nenhum ou aturar anúncios.

## Para que serve

Você está vendo um vídeo no YouTube, um Reel no Instagram ou um TikTok e quer guardar. Com o Baixador aberto, é só copiar o link (ou deixar a aba aberta): o app mostra capa, título, duração e qualidade, e você escolhe **Baixar** ou **Só o áudio (MP3)**. Funciona com YouTube, Instagram, TikTok, Kwai, X (Twitter), Pinterest e links diretos de arquivos.

## O que ele faz

- **Lê o navegador sozinho**: descobre o endereço da aba aberta (Chrome, Edge, Brave, Firefox…) e, se você quiser, varre a página atrás de mais vídeos a cada 20 segundos.
- **Vigia a área de transferência**: copiou um link, aparece um cartão. Também aceita colar no campo ou arrastar um link para a janela.
- **Maior qualidade**: usa o `yt-dlp` e o `FFmpeg` para juntar o melhor vídeo com o melhor áudio. Playlists viram *Baixar a playlist*; posts com várias fotos viram *Baixar a pasta*.
- **Só o áudio**: converte para MP3 com um clique.
- **Fila paralela** com anel de progresso por cartão, botão flutuante *Baixar os N prontos* e aviso quando termina.
- **Plano B quando o site bloqueia**: se a leitura normal falha, tenta outras formas (metadados da página, oEmbed, miniatura) para ainda mostrar o cartão.
- **Histórico** dos últimos 400 downloads, com *abrir na pasta* e *tentar de novo* para os que falharam.
- **Bandeja do sistema** e **instância única**: abrir de novo só traz a janela para a frente.

## Como instalar

Escolha um:

- **Pela Central**: botão de instalar. 
- **Pela Central**: abra a **Loja** e toque em *Baixar* no Baixador de Vídeo.

A instalação é automática: traz o **Python** e o **FFmpeg** se faltarem, instala as bibliotecas (`pip`) e cria os atalhos. Para abrir direto depois, use o atalho **Ctrl+Alt+D** (criado pelo `Criar_atalho.bat`).

## Como usar

1. Abra o **Baixador de Vídeo** (atalho da Área de Trabalho, Menu Iniciar ou a Central).
2. Copie um link, ou deixe a aba do navegador aberta, ou cole no campo **Cole um link**.
3. Aparece um cartão. Toque em **Baixar** (ou no ícone de nota musical para só o áudio).
4. Acompanhe pela aba **Baixando**; os que acabaram ficam em **Histórico**. Clicar abre o arquivo na pasta.

Teclas úteis: **F11** tela cheia, **Ctrl+V** em qualquer lugar da janela cola um link.

### Configurações (⚙)

| Opção | O que faz |
|---|---|
| **Pasta** | Onde os arquivos são salvos |
| **Ler o navegador** | Descobre o endereço da aba aberta |
| **Varrer a página** | A cada 20 s procura vídeos na página aberta |
| **Links copiados** | Cria cartões a partir da área de transferência |

## Requisitos

- Windows 10 (2004) ou 11 com WebView2
- Python 3.10+ e FFmpeg (instalados sozinhos se faltarem)
- Bibliotecas: `yt-dlp`, `requests`, `pillow`, `curl-cffi`, `pystray`, `uiautomation`, `pywebview`

## Como remover

*Configurações → Aplicativos → Baixador de Vídeo → Desinstalar*, ou desinstale pela Central. Apaga a pasta do app, os atalhos e a inicialização automática, e remove os pacotes Python que a instalação trouxe (se nenhum outro app usar). Os vídeos que você baixou **ficam** onde estão.

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| *"Link sem mídia"* | O site não entrega vídeo para esse link; tente o link da página do vídeo, não o da lista |
| Baixa em qualidade baixa | Falta o FFmpeg: reabra o app (ele avisa) ou instale `winget install Gyan.FFmpeg` |
| Parou de funcionar num site | O `yt-dlp` é atualizado uma vez por semana pelo `Iniciar.bat`; abra por ele ou rode `pip install -U yt-dlp` |
| Não vê a aba do navegador | Ligue **Ler o navegador** nas configurações e deixe o navegador numa janela normal |

## Arquivos

| Arquivo | Função |
|---|---|
| `app.py` | Controlador (itens, filas, bandeja) e a API que a interface chama |
| `baixador.py` | Motor: detecção de links, análise, download (yt-dlp) e a janela clássica (Tkinter) |
| `central_bridge.py` | Ponte de linha de comando com a Central |
| `web/` | Interface nova (React 19 + Vite 6 + TypeScript); o build fica em `web/dist` |
| `Iniciar.bat`, `Criar_atalho.bat` | Inicia (confere o Python, atualiza as bibliotecas) e cria o atalho |
| `config.json`, `historico.json` | **Seus dados** (nunca entram no pacote) |

Se faltar o `pywebview` ou o `web/dist`, o app abre a janela clássica sozinho. Só uma instância roda por vez.

### Compilar a interface

```powershell
cd web
npm install
npm run build
```
