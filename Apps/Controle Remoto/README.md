# Controle Remoto

Transforma o **celular em controle do PC**: touchpad, mouse por giroscópio, teclado com digitação ao vivo e ditado, e controle de mídia, slides e navegador. O painel do celular **muda sozinho** conforme o que está aberto no computador: se o PC está num vídeo, aparecem os botões de vídeo; num PowerPoint, os de slides.

Nada para instalar no celular: ele abre uma página (PWA) no navegador.

## Para que serve

- Pausar o filme do sofá, ajustar o volume ou pular a música sem levantar.
- Passar slides numa apresentação, com tela preta e atalhos de apresentação.
- Digitar no PC pelo teclado do celular (ou **ditando** por voz), direto no campo que estiver em foco.
- Usar o celular como mouse, inclusive **apontando** (o giroscópio move o cursor).

## O que ele faz

**Pareamento seguro.** O painel no PC mostra um **QR que se renova sozinho** (anel de contagem, vermelho nos últimos 15 s) e que vale para **um celular só**. Depois de pareado, o aparelho aparece na lista (com "visto há X") e pode ser removido a qualquer momento.

**Touchpad no celular.** Deslizar move o cursor (com aceleração); toque = clique; dois dedos = rolar; toque com dois dedos = botão direito; toque duplo e segurar = arrastar; três dedos para os lados troca de aba; três dedos para cima abre a visão de tarefas.

**Modos que mudam sozinhos** (ou fixos, à sua escolha):

| Modo | Botões |
|---|---|
| Mouse | Trocar janela, todas as janelas, área de trabalho, Iniciar, cliques, arrastar, Esc |
| Navegar | Aba anterior/próxima, voltar, nova aba, fechar aba, atualizar |
| Vídeo | ← / → (repete ao segurar), pausar/tocar, volume, legenda, tela cheia |
| Música | Anterior, pausar/tocar, próxima, volume, mudo |
| Slides | Anterior, próximo, iniciar apresentação, tela preta, sair |
| Escrever | Teclado ao vivo, apagar, colar, Enter (envia só a diferença) |

**Ajustes no celular**: velocidade do mouse, ditado (idioma português/inglês/espanhol, Enter ao terminar, maiúscula inicial), inversão do sensor e diagnóstico.

**Painel no PC**: lista os celulares conectados, o QR, um botão *Pausar controle* (os celulares continuam conectados, mas nada chega ao PC) e *Novo QR agora*.

## Como instalar

- **Pela Central**: botão de instalar. 
- **Pela Central**: **Loja** → *Baixar* no Controle Remoto.

A instalação é automática: traz o **Node.js** se faltar, roda `npm ci` e cria os atalhos.

## Como usar

1. Abra o **Controle Remoto** (atalho ou Central). O painel do PC aparece em `http://127.0.0.1:47801`.
2. No celular, **na mesma rede Wi-Fi**, aponte a câmera para o QR do painel e abra o link.
3. Pronto: o celular vira controle. Escolha o modo no topo, ou deixe no automático.

> No primeiro acesso o navegador do celular avisa que o certificado não é de uma autoridade conhecida. É esperado: o app gera um certificado próprio para falar com o seu celular por HTTPS; aceite e continue.

## Como funciona

- Servidor Node 20+ (`ws`, `qrcode`, `selfsigned`).
- **Duas portas**: `47800` (HTTPS, para o celular na rede) e `47801` (HTTP, só em `127.0.0.1`, para o painel do PC).
- A entrada é injetada pelo Windows: `helper.ps1` compila um pequeno C# e usa `SendInput`. `context.ps1` descobre a janela da frente, se há tela cheia, campo de texto em foco e áudio tocando (só enquanto há um celular conectado).
- O certificado é autoassinado e refeito se os IPs do PC mudarem.

## Segurança

O pareamento é por QR de uso único e de vida curta; só aparelhos pareados são aceitos; o painel do PC só responde em `127.0.0.1`; qualquer aparelho pode ser revogado. As configurações e o certificado ficam em `config.json` e `cert/`, que são **privados** e nunca entram no pacote.

## Como remover

*Configurações → Aplicativos → Controle Remoto → Desinstalar*, ou desinstale pela Central. Apaga a pasta, os atalhos e os registros, e remove o que a instalação trouxe (o Node só sai se foi a instalação que o trouxe e nenhum outro app o usa).

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| O celular não abre o link | Confira se está na **mesma rede Wi-Fi** do PC e se o firewall do Windows liberou o Node na rede privada |
| *"Esse QR expirou"* | O QR renova sozinho; toque em *Novo QR agora* no painel |
| Digita mas não aparece no PC | O campo precisa estar em foco; o modo *Escrever* envia direto para o campo ativo |
| O mouse por sensor não funciona no iPhone | O iOS pede permissão de movimento: aceite quando o app pedir |

## Arquivos

| Arquivo | Função |
|---|---|
| `server.js` | IPs, certificado, pareamento, HTTP e WebSocket |
| `helper.ps1` | Comandos por stdin: mover, clicar, rolar, teclas, texto |
| `context.ps1` | Contexto do PC a cada 400 ms (só com celular conectado) |
| `public/` | Interface do celular |
| `panel/` | Interface do painel do PC |
| `config.json`, `cert/` | Aparelhos pareados e certificado: **privados** |

```powershell
npm ci --omit=dev
node server.js --open        # --print-qr mostra o QR no terminal; --revoke-all remove todos os aparelhos
```
