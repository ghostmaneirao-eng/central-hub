# Programas

Cada pasta é um programa independente. O `central.json` dela diz à Central o nome, a versão, a porta, como abrir e o que precisa estar instalado. Dentro da Central, o botão **Como funciona** de cada programa mostra este mesmo guia.

> Todas as imagens foram geradas com dados simulados: nenhum arquivo, conta ou pessoa real aparece.

| Programa | O que faz | Versão | Pasta |
|---|---|---|---|
| [Transcritor](#aewhisper) | Legendas animadas para Reels | 1.8.0 | `AeWhisper/` |
| [Monitor do PC](#analisador-pc) | Peças, gargalo e upgrades | 1.3.0 | `Analisador PC/` |
| [Baixar Mídia](#baixador) | Download Tool | 1.5.0 | `Baixador de Video/` |
| [Radar de Vagas](#buscador-vagas) | Vagas de design e vídeo | 1.3.0 | `Buscador de Vagas/` |
| [Transmitir Tela](#screenshare) | Tela pela internet | 2.2.0 | `Compartilhar Tela/` |
| [Controle pelo Celular](#remote) | PC pelo celular | 1.3.0 | `Controle Remoto/` |
| [Gravador de Chamadas](#faixas) | Vozes do Discord em faixas do OBS | 1.2.1 | `Discord Faixas OBS/` |
| [Biblioteca Steam](#gerenciador-steam) | Roleta da biblioteca | 2.1.0 | `Gerenciador Steam/` |
| [Otimizador](#limpeza) | Manutenção do Windows | 1.7.1 | `Limpeza PC/` |

---

<a id="aewhisper"></a>
## Transcritor

**Você solta seus vídeos, ele escuta a fala e devolve legendas animadas no estilo dos Reels e TikToks, prontas para revisar.**

<img src="../docs/midia/aewhisper/cena.gif" alt="Transcritor em ação" width="404"> <img src="../docs/midia/aewhisper/legenda-animada.gif" alt="Transcritor em ação" width="480">

### Para que serve

- Legendar vários vídeos de uma vez, sem ficar digitando o que foi dito.
- Dar ritmo de Reels ao vídeo: palavra por palavra, com a palavra-chave em destaque.
- Corrigir rápido o que a IA ouviu errado antes de publicar.

### Como usar

1. Abra o Transcritor: o servidor liga sozinho (na primeira vez pode levar até 1 minuto).
2. Arraste um ou vários vídeos para a janela, ou clique em Adicionar vídeos.
3. Cada vídeo entra na fila e passa por: extrair o áudio, transcrever, ler as cores e montar as legendas.
4. Quando o card mostrar Pronto, clique na miniatura para abrir o editor com a prévia.
5. Troque o estilo, ajuste as cores e corrija palavras; tudo fica salvo sozinho.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Fila com arrastar e soltar** | Solte quantos vídeos quiser. Um é legendado por vez, e você acompanha a etapa de cada um no card. |
| **18 estilos de legenda** | Do clássico pop ao minimal, máscara, cinema, punch, pílula, blur, empilhado com emoji e duas cores. |
| **Cores tiradas do vídeo** | Ele lê as cores das cenas e escolhe destaque e contorno com contraste bom para leitura. |
| **Correção palavra por palavra** | Clique numa palavra para trocar o texto ou mexer no tempo dela, e veja o resultado na hora. |
| **Prévia ao vivo** | A legenda é desenhada por cima do vídeo, no tempo certo. Espaço toca e pausa; Esc volta para a fila. |
| **Transcrição na sua placa de vídeo** | Usa o WhisperX localmente: o áudio não sai do seu PC. |

### Telas

<img src="../docs/midia/aewhisper/01-fila-de-videos.png" alt="Transcritor: fila de videos" width="49%"> <img src="../docs/midia/aewhisper/02-como-funciona.png" alt="Transcritor: como funciona" width="49%"> <img src="../docs/midia/aewhisper/02-editor-com-previa.png" alt="Transcritor: editor com previa" width="49%">

### Bom saber

- Seu vídeo original nunca é apagado nem alterado.
- A edição fica guardada mesmo se você fechar a Central e voltar depois.
- Se o Windows estiver com Reduzir movimento ligado, as animações ficam mais calmas.
- Na primeira execução ele baixa os modelos de IA (alguns gigabytes).

**Precisa de:** python>=3.10 · porta 5000

---

<a id="analisador-pc"></a>
## Monitor do PC

**Mostra o que tem dentro do seu PC, como cada peça está trabalhando e o que vale a pena trocar primeiro.**

<img src="../docs/midia/analisador-pc/cena.gif" alt="Monitor do PC em ação" width="404">

### Para que serve

- Descobrir por que o PC está lento e qual peça segura as outras (o gargalo).
- Planejar um upgrade dentro do orçamento, com preços de lojas brasileiras.
- Entender cada peça em português simples, sem precisar saber de hardware.

### Como usar

1. Clique em Abrir: ele detecta as peças sozinho em alguns segundos.
2. Veja os gráficos ao vivo de uso e temperatura de cada peça.
3. Rode os testes leves para medir o desempenho real.
4. Abra Upgrades, diga quanto quer gastar e para que usa o PC.
5. Explore o PC em 3D: desmonte, monte e veja a peça nova no lugar.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Raio-X das peças** | Processador, placa-mãe, memória, placa de vídeo, discos, fonte e monitores, cada um explicado. |
| **Gargalo apontado** | Compara as peças e diz qual está limitando o resto. |
| **Upgrades com preço** | Lista o que trocar por prioridade, com compatibilidade, link e data de cada preço. |
| **PC em 3D** | Seu setup com mesa e monitores; dá para trocar qualquer peça por um modelo .glb seu. |

### Telas

<img src="../docs/midia/analisador-pc/02-como-funciona.png" alt="Monitor do PC: como funciona" width="49%">

### Bom saber

- Ele não compra nada: só mostra os links.
- Os testes são leves e não forçam o PC.

**Precisa de:** node>=20 · porta 47850

---

<a id="baixador"></a>
## Baixar Mídia

**Uma janelinha no canto da tela que transforma qualquer link de vídeo copiado em um arquivo baixado, na maior qualidade.**

<img src="../docs/midia/baixador/cena.gif" alt="Baixar Mídia em ação" width="404">

### Para que serve

- Guardar um vídeo do YouTube, um Reel, um TikTok ou um post do X.
- Tirar só o áudio de um vídeo em MP3.
- Baixar uma playlist ou um post com várias fotos de uma vez.

### Como usar

1. Clique em Abrir: a janela fica encostada no canto da tela.
2. Copie o link do vídeo (Ctrl+C) ou deixe a aba aberta no navegador.
3. Aparece um card com capa, título, duração e qualidade.
4. Clique em Baixar, ou em Só o áudio para MP3.
5. Quando terminar, use Abrir na pasta para achar o arquivo.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Lê o que você copia** | Copiou um link, aparece o card. Também aceita colar ou arrastar o link. |
| **Maior qualidade** | Junta o melhor vídeo com o melhor áudio usando yt-dlp e FFmpeg. |
| **Fila paralela** | Vários downloads ao mesmo tempo, com anel de progresso em cada card. |
| **Plano B** | Se o site bloqueia a leitura normal, tenta outros caminhos para ainda mostrar o card. |
| **Histórico** | Os últimos 400 downloads, com tentar de novo para os que falharam. |

### Telas

<img src="../docs/midia/baixador/01-painel.png" alt="Baixar Mídia: painel" width="49%"> <img src="../docs/midia/baixador/02-como-funciona.png" alt="Baixar Mídia: como funciona" width="49%">

### Bom saber

- Fica na bandeja do sistema; abrir de novo só traz a janela para a frente.
- Baixe só o que você tem direito de guardar.

**Precisa de:** python>=3.10, ffmpeg, webview2, node>=20

---

<a id="buscador-vagas"></a>
## Radar de Vagas

**Junta vagas de design, vídeo e motion de vários sites numa lista só, dá uma nota para cada uma e prepara o currículo certo para ela.**

<img src="../docs/midia/buscador-vagas/cena.gif" alt="Radar de Vagas em ação" width="404">

### Para que serve

- Parar de abrir dez sites para achar vagas da sua área.
- Saber rápido quais vagas combinam com você e o que falta.
- Mandar um currículo e uma carta ajustados a cada vaga, sem inventar nada.

### Como usar

1. Clique em Abrir e preencha seu perfil uma vez.
2. Busque: ele traz vagas da Gupy, Himalayas e We Work Remotely.
3. Cole também vagas do LinkedIn, Indeed, Glassdoor, Catho ou InfoJobs.
4. Abra uma vaga para ver a nota de compatibilidade e o que falta.
5. Gere o currículo e a carta, confira e envie você mesmo.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Nota de compatibilidade** | Cada vaga recebe uma nota comparando o pedido com o seu perfil. |
| **Currículo ajustado** | Reescreve o currículo e a carta para a vaga com Gemini grátis ou Claude, sem inventar experiência. |
| **Currículo visual** | 5 modelos prontos, com PDF para anexar. |

### Telas

<img src="../docs/midia/buscador-vagas/02-como-funciona.png" alt="Radar de Vagas: como funciona" width="49%">

### Bom saber

- Ele nunca envia nada sozinho: você confere e envia.
- Seu currículo fica só neste PC.

**Precisa de:** node>=20 · porta 47845

---

<a id="screenshare"></a>
## Transmitir Tela

**Transmite a sua tela pela internet com qualidade de placa de vídeo, e quem assiste entra por um código ou QR.**

<img src="../docs/midia/screenshare/cena.gif" alt="Transmitir Tela em ação" width="404">

### Para que serve

- Mostrar um jogo, um projeto ou uma apresentação para alguém longe.
- Trocar entre janelas e monitores ao vivo sem parar a transmissão.

### Como usar

1. Clique em Abrir e escolha uma janela ou um monitor.
2. Mande o código ou o QR para quem vai assistir.
3. Quem assiste abre o link no navegador; não precisa instalar nada.
4. Troque de tela pelas miniaturas ou atalhos enquanto transmite.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Captura pela placa de vídeo** | Sem o limite de uns 10 quadros por segundo da captura do navegador. |
| **Código que se renova** | O código e o QR mudam sozinhos para ninguém entrar sem convite. |
| **Seu PC é o servidor** | Link público por túnel, registro ao vivo e a lista de quem está assistindo. |

### Telas

<img src="../docs/midia/screenshare/02-como-funciona.png" alt="Transmitir Tela: como funciona" width="49%">

### Bom saber

- Feche janelas com dados pessoais antes de transmitir um monitor inteiro.

**Precisa de:** node>=20, cloudflared?, ffmpeg? · porta 47820

---

<a id="remote"></a>
## Controle pelo Celular

**Transforma o celular em mouse, teclado e controle do PC, sem instalar nada no celular.**

<img src="../docs/midia/remote/cena.gif" alt="Controle pelo Celular em ação" width="404">

### Para que serve

- Pausar o filme, mudar o volume ou pular a música do sofá.
- Passar slides numa apresentação.
- Digitar ou ditar no PC pelo teclado do celular.

### Como usar

1. Clique em Abrir: aparece um QR aqui na Central.
2. Aponte a câmera do celular para o QR e abra a página.
3. Use o celular como touchpad, teclado ou controle de mídia.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Pareamento seguro** | O QR se renova a cada 90 segundos e só vale para um celular. |
| **Touchpad de verdade** | Toque clica, dois dedos rolam, três dedos trocam de aba. |
| **Modos automáticos** | Os botões mudam conforme o que está aberto no PC: vídeo, slides ou navegador. |
| **Mouse por giroscópio** | Aponte o celular e o cursor segue. |

### Telas

<img src="../docs/midia/remote/02-como-funciona.png" alt="Controle pelo Celular: como funciona" width="49%">

### Bom saber

- O celular e o PC precisam estar na mesma rede Wi-Fi.
- Remova aparelhos antigos na lista de pareados.

**Precisa de:** node>=20 · porta 47801

---

<a id="faixas"></a>
## Gravador de Chamadas

**Um bot do Discord que grava cada pessoa da chamada numa faixa separada do OBS, pronta para editar.**

<img src="../docs/midia/faixas/cena.gif" alt="Gravador de Chamadas em ação" width="404">

### Para que serve

- Gravar podcast ou live com amigos e editar a voz de cada um separado.
- Abaixar o som do jogo sozinho quando alguém fala.

### Como usar

1. Configure o token do bot uma vez em Configurações.
2. Clique em Iniciar e chame o bot para o canal de voz.
3. No OBS, cada pessoa aparece como uma fonte de áudio própria.
4. Grave normalmente; o backup em WAV é feito junto.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Uma faixa por pessoa** | A voz de cada participante vai para a sua própria faixa no OBS. |
| **Backup em WAV** | Mesmo se o OBS falhar, a gravação fica salva. |
| **Ducking** | O som do jogo abaixa sozinho quando alguém fala. |
| **Soundboard** | Toque sons com /som e adicione novos com /add. |
| **Fatiar sem parar** | Corte a gravação em partes sem interromper. |

### Telas

<img src="../docs/midia/faixas/01-painel.png" alt="Gravador de Chamadas: painel" width="49%"> <img src="../docs/midia/faixas/02-como-funciona.png" alt="Gravador de Chamadas: como funciona" width="49%">

### Bom saber

- Avise quem está na chamada que ela está sendo gravada.

**Precisa de:** node>=20, ffmpeg · porta 47835

---

<a id="gerenciador-steam"></a>
## Biblioteca Steam

**Uma roleta com a sua biblioteca inteira da Steam para decidir o que jogar agora.**

<img src="../docs/midia/gerenciador-steam/cena.gif" alt="Biblioteca Steam em ação" width="404">

### Para que serve

- Acabar com a dúvida de qual jogo abrir.
- Redescobrir jogos esquecidos na biblioteca.

### Como usar

1. Clique em Abrir e cole a sua chave da API da Steam na primeira vez.
2. Escolha os filtros: seus jogos ou da Família, instalados, já jogados.
3. Gire a roleta e jogue o que sair.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Biblioteca completa** | Todos os seus jogos, inclusive os compartilhados pela Família Steam. |
| **Filtros simples** | Só instalados, só nunca jogados, só os seus. |

### Telas

<img src="../docs/midia/gerenciador-steam/02-como-funciona.png" alt="Biblioteca Steam: como funciona" width="49%">

### Bom saber

- A chave da Steam fica só neste PC.

**Precisa de:** node>=20 · porta 47855

---

<a id="limpeza"></a>
## Otimizador

**Libera espaço no Windows apagando o que sobra: temporários, caches, logs e atualizações antigas.**

<img src="../docs/midia/limpeza/cena.gif" alt="Otimizador em ação" width="404">

### Para que serve

- Recuperar gigas quando o disco está cheio.
- Descobrir o que está ocupando o disco.

### Como usar

1. Clique em Abrir: ele analisa o que dá para limpar.
2. Veja o tamanho de cada categoria e desmarque o que quiser manter.
3. Clique em Limpar e acompanhe o espaço liberado.
4. Use a análise de armazenamento para achar as pastas maiores.

### O que ele faz

| Recurso | Como funciona |
|---|---|
| **Limpeza por categoria** | Temporários, caches de navegadores, logs e atualizações antigas, cada um com o seu tamanho. |
| **Análise de armazenamento** | Mostra quais pastas ocupam mais espaço no disco. |

### Telas

<img src="../docs/midia/limpeza/01-painel.png" alt="Otimizador: painel" width="49%"> <img src="../docs/midia/limpeza/02-como-funciona.png" alt="Otimizador: como funciona" width="49%">

### Bom saber

- Feche os navegadores antes para limpar o cache deles por inteiro.

**Precisa de:** nada além da Central

---

Mudou um programa? Suba `pacote.versao` no `central.json` para a instalação existente atualizar.
