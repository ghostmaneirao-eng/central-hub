// Apresentacao de cada programa: o que e, para que serve, passo a passo, recursos e dicas.
// Texto didatico para quem nunca abriu o programa. A chave e o `id` do central.json.
// Midia real (prints e videos) entra em ui/src/assets/apresentacao/<id>/ e aparece sozinha na galeria.

export interface Recurso {
  titulo: string;
  texto: string;
}
export interface Apresentacao {
  /** Uma frase: o programa em linguagem de gente. */
  resumo: string;
  /** Situacoes reais em que ele ajuda. */
  paraQue: string[];
  /** Primeiro uso, na ordem. */
  passos: string[];
  recursos: Recurso[];
  /** Coisas boas de saber (limites, privacidade, atalhos). */
  dicas: string[];
}

export const APRESENTACOES: Record<string, Apresentacao> = {
  aewhisper: {
    resumo: "Você solta seus vídeos, ele escuta a fala e devolve legendas animadas no estilo dos Reels e TikToks, prontas para revisar.",
    paraQue: [
      "Legendar vários vídeos de uma vez, sem ficar digitando o que foi dito.",
      "Dar ritmo de Reels ao vídeo: palavra por palavra, com a palavra-chave em destaque.",
      "Corrigir rápido o que a IA ouviu errado antes de publicar.",
    ],
    passos: [
      "Abra o Transcritor: o servidor liga sozinho (na primeira vez pode levar até 1 minuto).",
      "Arraste um ou vários vídeos para a janela, ou clique em Adicionar vídeos.",
      "Cada vídeo entra na fila e passa por: extrair o áudio, transcrever, ler as cores e montar as legendas.",
      "Quando o card mostrar Pronto, clique na miniatura para abrir o editor com a prévia.",
      "Troque o estilo, ajuste as cores e corrija palavras; tudo fica salvo sozinho.",
    ],
    recursos: [
      { titulo: "Fila com arrastar e soltar", texto: "Solte quantos vídeos quiser. Um é legendado por vez, e você acompanha a etapa de cada um no card." },
      { titulo: "18 estilos de legenda", texto: "Do clássico pop ao minimal, máscara, cinema, punch, pílula, blur, empilhado com emoji e duas cores." },
      { titulo: "Cores tiradas do vídeo", texto: "Ele lê as cores das cenas e escolhe destaque e contorno com contraste bom para leitura." },
      { titulo: "Correção palavra por palavra", texto: "Clique numa palavra para trocar o texto ou mexer no tempo dela, e veja o resultado na hora." },
      { titulo: "Prévia ao vivo", texto: "A legenda é desenhada por cima do vídeo, no tempo certo. Espaço toca e pausa; Esc volta para a fila." },
      { titulo: "Transcrição na sua placa de vídeo", texto: "Usa o WhisperX localmente: o áudio não sai do seu PC." },
    ],
    dicas: [
      "Seu vídeo original nunca é apagado nem alterado.",
      "A edição fica guardada mesmo se você fechar a Central e voltar depois.",
      "Se o Windows estiver com Reduzir movimento ligado, as animações ficam mais calmas.",
      "Na primeira execução ele baixa os modelos de IA (alguns gigabytes).",
    ],
  },
  "analisador-pc": {
    resumo: "Mostra o que tem dentro do seu PC, como cada peça está trabalhando e o que vale a pena trocar primeiro.",
    paraQue: [
      "Descobrir por que o PC está lento e qual peça segura as outras (o gargalo).",
      "Planejar um upgrade dentro do orçamento, com preços de lojas brasileiras.",
      "Entender cada peça em português simples, sem precisar saber de hardware.",
    ],
    passos: [
      "Clique em Abrir: ele detecta as peças sozinho em alguns segundos.",
      "Veja os gráficos ao vivo de uso e temperatura de cada peça.",
      "Rode os testes leves para medir o desempenho real.",
      "Abra Upgrades, diga quanto quer gastar e para que usa o PC.",
      "Explore o PC em 3D: desmonte, monte e veja a peça nova no lugar.",
    ],
    recursos: [
      { titulo: "Raio-X das peças", texto: "Processador, placa-mãe, memória, placa de vídeo, discos, fonte e monitores, cada um explicado." },
      { titulo: "Gargalo apontado", texto: "Compara as peças e diz qual está limitando o resto." },
      { titulo: "Upgrades com preço", texto: "Lista o que trocar por prioridade, com compatibilidade, link e data de cada preço." },
      { titulo: "PC em 3D", texto: "Seu setup com mesa e monitores; dá para trocar qualquer peça por um modelo .glb seu." },
    ],
    dicas: ["Ele não compra nada: só mostra os links.", "Os testes são leves e não forçam o PC."],
  },
  baixador: {
    resumo: "Copie um link ou deixe o vídeo aberto no navegador: ele aparece aqui sozinho e baixa em um clique, na melhor qualidade.",
    paraQue: [
      "Guardar um vídeo do YouTube, um Reel, um TikTok ou um post do X.",
      "Tirar só o áudio de um vídeo em MP3.",
      "Baixar uma playlist ou um post com várias fotos de uma vez.",
    ],
    passos: [
      "Abra o Baixar Mídia: ele já vigia o que você copia e a aba aberta.",
      "Copie o link do vídeo (Ctrl+C) ou deixe a aba aberta no navegador.",
      "O vídeo aparece na lista com capa, título e duração.",
      "Clique em Baixar (melhor qualidade) ou na seta para máxima resolução, só áudio ou GIF.",
      "Quando terminar, use o botão da pasta para achar o arquivo.",
    ],
    recursos: [
      { titulo: "Lê o que você copia", texto: "Copiou um link ou abriu o vídeo no navegador, ele aparece na lista sozinho." },
      { titulo: "Maior qualidade", texto: "Junta o melhor vídeo com o melhor áudio usando yt-dlp e FFmpeg." },
      { titulo: "Fila paralela", texto: "Vários downloads ao mesmo tempo, com anel de progresso em cada card." },
      { titulo: "Plano B", texto: "Se o site bloqueia a leitura normal, tenta outros caminhos para ainda mostrar o card." },
      { titulo: "Histórico", texto: "Os últimos 400 downloads, com tentar de novo para os que falharam." },
    ],
    dicas: ["Fica na bandeja do sistema; abrir de novo só traz a janela para a frente.", "Baixe só o que você tem direito de guardar."],
  },
  "buscador-vagas": {
    resumo: "Junta vagas de design, vídeo e motion de vários sites numa lista só, dá uma nota para cada uma e prepara o currículo certo para ela.",
    paraQue: [
      "Parar de abrir dez sites para achar vagas da sua área.",
      "Saber rápido quais vagas combinam com você e o que falta.",
      "Mandar um currículo e uma carta ajustados a cada vaga, sem inventar nada.",
    ],
    passos: [
      "Clique em Abrir e preencha seu perfil uma vez.",
      "Busque: ele traz vagas da Gupy, Himalayas e We Work Remotely.",
      "Cole também vagas do LinkedIn, Indeed, Glassdoor, Catho ou InfoJobs.",
      "Abra uma vaga para ver a nota de compatibilidade e o que falta.",
      "Gere o currículo e a carta, confira e envie você mesmo.",
    ],
    recursos: [
      { titulo: "Nota de compatibilidade", texto: "Cada vaga recebe uma nota comparando o pedido com o seu perfil." },
      { titulo: "Currículo ajustado", texto: "Reescreve o currículo e a carta para a vaga com Gemini grátis ou Claude, sem inventar experiência." },
      { titulo: "Currículo visual", texto: "5 modelos prontos, com PDF para anexar." },
    ],
    dicas: ["Ele nunca envia nada sozinho: você confere e envia.", "Seu currículo fica só neste PC."],
  },
  screenshare: {
    resumo: "Transmite a sua tela pela internet com qualidade de placa de vídeo, e quem assiste entra por um código ou QR.",
    paraQue: [
      "Mostrar um jogo, um projeto ou uma apresentação para alguém longe.",
      "Trocar entre janelas e monitores ao vivo sem parar a transmissão.",
    ],
    passos: [
      "Clique em Abrir e escolha uma janela ou um monitor.",
      "Mande o código ou o QR para quem vai assistir.",
      "Quem assiste abre o link no navegador; não precisa instalar nada.",
      "Troque de tela pelas miniaturas ou atalhos enquanto transmite.",
    ],
    recursos: [
      { titulo: "Captura pela placa de vídeo", texto: "Sem o limite de uns 10 quadros por segundo da captura do navegador." },
      { titulo: "Código que se renova", texto: "O código e o QR mudam sozinhos para ninguém entrar sem convite." },
      { titulo: "Seu PC é o servidor", texto: "Link público por túnel, registro ao vivo e a lista de quem está assistindo." },
    ],
    dicas: ["Feche janelas com dados pessoais antes de transmitir um monitor inteiro."],
  },
  remote: {
    resumo: "Transforma o celular em mouse, teclado e controle do PC, sem instalar nada no celular.",
    paraQue: [
      "Pausar o filme, mudar o volume ou pular a música do sofá.",
      "Passar slides numa apresentação.",
      "Digitar ou ditar no PC pelo teclado do celular.",
    ],
    passos: [
      "Clique em Abrir: aparece um QR aqui na Central.",
      "Aponte a câmera do celular para o QR e abra a página.",
      "Use o celular como touchpad, teclado ou controle de mídia.",
    ],
    recursos: [
      { titulo: "Pareamento seguro", texto: "O QR se renova a cada 90 segundos e só vale para um celular." },
      { titulo: "Touchpad de verdade", texto: "Toque clica, dois dedos rolam, três dedos trocam de aba." },
      { titulo: "Modos automáticos", texto: "Os botões mudam conforme o que está aberto no PC: vídeo, slides ou navegador." },
      { titulo: "Mouse por giroscópio", texto: "Aponte o celular e o cursor segue." },
    ],
    dicas: ["O celular e o PC precisam estar na mesma rede Wi-Fi.", "Remova aparelhos antigos na lista de pareados."],
  },
  faixas: {
    resumo: "Um bot do Discord que grava cada pessoa da chamada numa faixa separada do OBS, pronta para editar.",
    paraQue: [
      "Gravar podcast ou live com amigos e editar a voz de cada um separado.",
      "Abaixar o som do jogo sozinho quando alguém fala.",
    ],
    passos: [
      "Configure o token do bot uma vez em Configurações.",
      "Clique em Iniciar e chame o bot para o canal de voz.",
      "No OBS, cada pessoa aparece como uma fonte de áudio própria.",
      "Grave normalmente; o backup em WAV é feito junto.",
    ],
    recursos: [
      { titulo: "Uma faixa por pessoa", texto: "A voz de cada participante vai para a sua própria faixa no OBS." },
      { titulo: "Backup em WAV", texto: "Mesmo se o OBS falhar, a gravação fica salva." },
      { titulo: "Ducking", texto: "O som do jogo abaixa sozinho quando alguém fala." },
      { titulo: "Soundboard", texto: "Toque sons com /som e adicione novos com /add." },
      { titulo: "Fatiar sem parar", texto: "Corte a gravação em partes sem interromper." },
    ],
    dicas: ["Avise quem está na chamada que ela está sendo gravada."],
  },
  "gerenciador-steam": {
    resumo: "Uma roleta com a sua biblioteca inteira da Steam para decidir o que jogar agora.",
    paraQue: ["Acabar com a dúvida de qual jogo abrir.", "Redescobrir jogos esquecidos na biblioteca."],
    passos: [
      "Clique em Abrir e cole a sua chave da API da Steam na primeira vez.",
      "Escolha os filtros: seus jogos ou da Família, instalados, já jogados.",
      "Gire a roleta e jogue o que sair.",
    ],
    recursos: [
      { titulo: "Biblioteca completa", texto: "Todos os seus jogos, inclusive os compartilhados pela Família Steam." },
      { titulo: "Filtros simples", texto: "Só instalados, só nunca jogados, só os seus." },
    ],
    dicas: ["A chave da Steam fica só neste PC."],
  },
  limpeza: {
    resumo: "Libera espaço no Windows apagando o que sobra: temporários, caches, logs e atualizações antigas.",
    paraQue: ["Recuperar gigas quando o disco está cheio.", "Descobrir o que está ocupando o disco."],
    passos: [
      "Clique em Abrir: ele analisa o que dá para limpar.",
      "Veja o tamanho de cada categoria e desmarque o que quiser manter.",
      "Clique em Limpar e acompanhe o espaço liberado.",
      "Use a análise de armazenamento para achar as pastas maiores.",
    ],
    recursos: [
      { titulo: "Limpeza por categoria", texto: "Temporários, caches de navegadores, logs e atualizações antigas, cada um com o seu tamanho." },
      { titulo: "Análise de armazenamento", texto: "Mostra quais pastas ocupam mais espaço no disco." },
    ],
    dicas: ["Feche os navegadores antes para limpar o cache deles por inteiro."],
  },
};
