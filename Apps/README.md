# Programas

Cada pasta é um programa independente. O `central.json` dela diz à Central o nome, a versão, a porta, como abrir e o que precisa estar instalado.

| Pasta | O que faz | Versão | Porta | Precisa de |
|---|---|---|---|---|
| `AeWhisper/` | Legendas animadas no After Effects a partir da fala (WhisperX na GPU) | 1.1.0 | 5000 | Python, After Effects |
| `Analisador PC/` | Detecta as peças, mostra uso e temperatura, aponta o gargalo e sugere upgrades | 1.2.0 | 47850 | Node |
| `Baixador de Video/` | Baixa vídeos e áudios de links copiados (yt-dlp), com fila | 1.4.0 | — | Python, FFmpeg, WebView2, Node |
| `Buscador de Vagas/` | Vagas de design e vídeo numa lista, nota de compatibilidade, currículo e carta | 1.2.0 | 47845 | Node |
| `Compartilhar Tela/` | Compartilha a tela pela internet com captura direto da placa de vídeo | 2.1.0 | 47820 | Node; cloudflared e FFmpeg opcionais |
| `Controle Remoto/` | Celular como mouse e teclado do PC | 1.2.0 | 47801 | Node |
| `Discord Faixas OBS/` | Separa a voz de cada pessoa do Discord numa faixa do OBS | 1.2.0 | 47835 | Node, FFmpeg |
| `Gerenciador Steam/` | Biblioteca, roleta, conquistas, cartas e guias da Steam | 1.1.0 | 47855 | Node |
| `Limpeza PC/` | Limpeza do Windows e análise de armazenamento | 1.7.0 | — | PowerShell 5.1 |

As versões são as dos `central.json` em 03/12/2026. Mudou um programa? Suba `pacote.versao` para a instalação existente atualizar.
