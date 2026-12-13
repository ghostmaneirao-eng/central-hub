// Quem assiste: entra pelo codigo (casas animadas) ou direto pelo QR, recebe o video P2P (latencia minima)
// e, se a conexao direta nao fecha em 9 s, passa para a rota alternativa (video e som pelo servidor).
// `?rota=alternativa` forca a rota (diagnostico). Servidor fora por 15 s sem video = transmissao encerrada.
import { criarCasas } from './codeslots.js';
import { createRelayView, relayViewSupported } from './relay-view.js';
import { aCada } from './ritmo.js';
import { criarChat } from './chat.js';

const $ = (id) => document.getElementById(id);
const busca = new URLSearchParams(location.search);
const FORCAR_ROTA = busca.get('rota') === 'alternativa';
const CODIGO_LINK = (/^\/([A-Za-z0-9-]{4,12})$/.exec(location.pathname)?.[1] || '').toUpperCase().replace(/-/g, '');
const QR = busca.get('q') || '';
const APP = busca.get('app') === '1';
const BILHETE = busca.get('t') || ''; // vindo da aba Amigos: prova de amizade para sala "so amigos" // aberto pela janela do programa (link transmitirtela:// ou aba Amigos)
const P2P_MS = 9000;
const DESISTE_MS = 15_000;

const st = {
  ws: null,
  ice: [],
  token: sessionStorage.getItem('ct.token') || '',
  retomando: false,
  assistindo: false,
  fim: false,
  pc: null,
  fila: [],
  remoto: false,
  modo: 'p2p',
  relay: null,
  timerP2P: 0,
  semServidorDesde: 0,
  pausado: false,
  hostFora: false,
  antes: null,
  hist: { fps: [], rotaQuadros: 0, rotaBytes: 0, t: 0 },
};

// ---------- entrada ----------
const casas = criarCasas($('casas'), { tamanho: 6, onCompleto: () => rotuloEntrar() });
/** O botao diz o que falta em vez de so ficar apagado. */
function rotuloEntrar() {
  if (QR && !st.assistindo) return;
  const falta = 6 - casas.valor().length;
  const pouco = falta > 2; // codigos fixos podem ter 4 ou 5 caracteres
  $('entrar').disabled = pouco;
  $('entrar').textContent = pouco ? `Faltam ${falta} caracteres` : 'Entrar';
}
$('codigo').addEventListener('input', rotuloEntrar);
rotuloEntrar();

function selo(texto, classe = '') {
  const el = $('estado');
  el.className = 'selo ' + classe;
  el.querySelector('span').textContent = texto;
}
function erro(msg) {
  $('erro').textContent = msg;
  $('erro').classList.toggle('hidden', !msg);
}
const enviar = (o) => st.ws?.readyState === 1 && st.ws.send(JSON.stringify(o));

function entrar(e) {
  e?.preventDefault();
  erro('');
  $('entrar').disabled = true;
  enviar({ t: 'join', code: casas.valor(), name: $('nome').value, senha: $('senha').value || undefined, q: QR || undefined, ticket: BILHETE || undefined });
}
$('form').addEventListener('submit', entrar);

// ---------- conexao com o servidor ----------
function conectar() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.binaryType = 'arraybuffer';
  st.ws = ws;
  ws.onopen = () => {
    st.semServidorDesde = 0;
    selo(st.assistindo ? 'Conectado' : 'Pronto', 'ok');
    if (st.token) {
      st.retomando = true;
      enviar({ t: 'rejoin', token: st.token });
    } else if (CODIGO_LINK && (QR || APP) && !st.assistindo) entrar(); // veio pelo QR ou pelo programa: entra sozinho
  };
  ws.onmessage = (e) => {
    if (typeof e.data !== 'string') return st.relay?.receber(e.data);
    try {
      receber(JSON.parse(e.data));
    } catch (err) {
      console.error(err);
    }
  };
  ws.onclose = () => {
    if (st.ws !== ws || st.fim) return;
    if (!st.semServidorDesde) st.semServidorDesde = Date.now();
    const comVideo = st.pc?.connectionState === 'connected';
    selo('Reconectando…', 'aviso');
    if (st.assistindo && !comVideo && Date.now() - st.semServidorDesde > DESISTE_MS) return encerrar('A transmissão foi encerrada', 'O servidor de quem transmite ficou fora do ar.');
    if (st.assistindo && !comVideo) sobre('Reconectando…', 'A conexão com o servidor caiu. Tentando de novo.', true);
    setTimeout(conectar, 2000);
  };
}

function receber(m) {
  switch (m.t) {
    case 'need-password':
      $('campo-senha').classList.remove('hidden');
      $('senha').focus();
      erro($('senha').value ? '' : 'Esta sala tem senha. Digite e aperte Entrar.');
      $('entrar').disabled = false;
      return;
    case 'error':
      rotuloEntrar();
      if (m.code === 'bad-code') casas.erro();
      erro(m.msg || 'Não deu para entrar.');
      return;
    case 'waiting':
      comecarAssistir();
      sobre(m.somenteAmigos ? 'Conferindo a amizade…' : 'Aguardando liberação', m.somenteAmigos ? 'Esta transmissão é só para amigos. Quem tem o Transmitir Tela e é amigo entra sozinho.' : 'Quem está transmitindo precisa liberar a sua entrada.', true);
      return;
    case 'tema':
      aplicarTema(m.tema, m.reacoes);
      return;
    case 'chat':
      chat.receber(m);
      return;
    case 'joined':
      st.retomando = false;
      st.token = m.token;
      sessionStorage.setItem('ct.token', m.token);
      st.ice = m.ice || [];
      st.pausado = !!m.paused;
      casas.sucesso();
      comecarAssistir();
      aplicarTema(m.tema, m.reacoes);
      chat.historico(m.chat);
      st.meuId = m.id;
      if (!m.hostOnline) sobre('Quem transmite caiu', 'Esperando voltar…', true);
      else if (st.pausado) sobre('Transmissão pausada', 'Volta sozinha quando quem transmite retomar.', false);
      else if (!videoChegando()) sobre('Conectando à tela…', FORCAR_ROTA ? 'Usando a rota alternativa.' : 'Negociando a melhor rota.', true);
      if (FORCAR_ROTA) rotaAlternativa('forçada pelo endereço');
      else if (st.modo === 'rota') enviar({ t: 'relay', on: true });
      else armarP2P();
      return;
    case 'signal':
      sinal(m.data);
      return;
    case 'relaycfg':
      st.relay?.configurar(m);
      return;
    case 'paused':
      st.pausado = m.on;
      if (m.on) sobre('Transmissão pausada', 'Volta sozinha quando quem transmite retomar.', false);
      else esconderSobre();
      return;
    case 'host-offline':
      st.hostFora = true;
      sobre('Quem transmite caiu', 'Esperando voltar (até 90 s)…', true);
      return;
    case 'host-back':
      st.hostFora = false;
      sobre('Quem transmite voltou', 'Reconectando a tela…', true);
      return;
    case 'kicked':
      return encerrar('Você foi removido da sala', 'Quem transmite tirou você da transmissão.');
    case 'rejected':
      return encerrar('Entrada recusada', 'Quem transmite não liberou a sua entrada.');
    case 'ended':
      if (st.retomando && !st.assistindo) {
        // o token antigo nao vale mais: volta para a entrada
        st.retomando = false;
        st.token = '';
        sessionStorage.removeItem('ct.token');
        if (CODIGO_LINK && (QR || APP)) entrar();
        return;
      }
      return encerrar('A transmissão terminou', m.reason === 'server-stopped' ? 'Quem transmite desligou o servidor.' : 'Obrigado por assistir.');
  }
}

// ---------- assistir ----------
function comecarAssistir() {
  if (st.assistindo) return;
  st.assistindo = true;
  st.desde = Date.now();
  document.body.classList.add('vendo');
  $('entrada').classList.add('hidden');
  $('assistir').classList.remove('hidden');
  selo('Conectado', 'ok');
  mostrarHud();
  $('ouvir').classList.remove('hidden');
  if (matchMedia('(pointer: coarse)').matches) telaCheia(true); // celular: tela cheia em paisagem
  aCada(2000, estatisticas);
}

const videoChegando = () => (st.modo === 'rota' ? st.relay?.contadores.desenhados > 0 : $('video').readyState >= 2);

function sobre(titulo, texto, girando, botao) {
  $('sobre-titulo').textContent = titulo;
  $('sobre-texto').textContent = texto || '';
  $('sobre-gira').classList.toggle('hidden', !girando);
  const b = $('sobre-botao');
  b.classList.toggle('hidden', !botao);
  if (botao) {
    b.textContent = botao.rotulo;
    b.onclick = botao.acao;
  }
  $('sobre').classList.remove('hidden');
}
const esconderSobre = () => $('sobre').classList.add('hidden');

function encerrar(titulo, texto) {
  st.fim = true;
  sessionStorage.removeItem('ct.token');
  clearTimeout(st.timerP2P);
  clearInterval(st.esperaRota);
  st.pc?.close();
  st.relay?.parar();
  try {
    st.ws?.close();
  } catch {
    /* ja fechou */
  }
  selo('Encerrado', 'erro');
  if (!st.assistindo) comecarAssistir();
  $('ouvir').classList.add('hidden');
  $('reagir').classList.add('hidden');
  // tela de fim: o video congelado sai de cena e fica o resumo
  $('video').classList.add('apagado');
  $('tela-rota').classList.add('apagado');
  const min = st.desde ? Math.round((Date.now() - st.desde) / 60000) : 0;
  const r = $('sobre-resumo');
  r.textContent = st.desde ? (min < 1 ? 'Você assistiu menos de um minuto.' : `Você assistiu ${min} min.`) : '';
  r.classList.toggle('hidden', !st.desde);
  $('sobre').classList.add('fim');
  sobre(titulo, texto, false, { rotulo: 'Entrar em outra sala', acao: () => location.assign('/') });
}

// ---------- reacoes ----------
const REACOES = ['👏', '😂', '😮', '❤️', '🔥', '👍'];
let figurinhas = 0;
/** Cor de destaque de quem transmite e as figurinhas de reacao da sala. */
function aplicarTema(tema, reacoes) {
  if (Number.isInteger(tema)) {
    document.documentElement.style.setProperty('--acc', `hsl(${tema} 80% 50%)`);
    document.documentElement.style.setProperty('--acc-txt', `hsl(${tema} 90% 66%)`);
  }
  const n = Math.max(0, Math.min(6, reacoes | 0));
  if (n === figurinhas) return;
  figurinhas = n;
  for (const b of $('reagir').querySelectorAll('.figura')) b.remove();
  for (let i = 0; i < n; i++) {
    const b = Object.assign(document.createElement('button'), { className: 'reacao-btn figura', type: 'button' });
    b.append(Object.assign(document.createElement('img'), { src: `/reacao/${i}`, alt: '' }));
    b.setAttribute('aria-label', 'Figurinha ' + (i + 1));
    b.onclick = () => {
      enviar({ t: 'react', e: 'img:' + i });
      b.classList.remove('foi');
      void b.offsetWidth;
      b.classList.add('foi');
    };
    $('reagir').append(b);
  }
}

// ---------- chat ----------
let novas = 0;
const chat = criarChat($('painel-chat'), {
  enviar: (txt) => enviar({ t: 'chat', txt }),
  meuId: () => st.meuId,
  aoReceber: () => {
    if (!$('painel-chat').classList.contains('hidden')) return;
    novas++;
    $('chat-novas').textContent = String(novas);
    $('chat-novas').classList.remove('hidden');
  },
});
function alternarChat() {
  const abrir = $('painel-chat').classList.contains('hidden');
  $('painel-chat').classList.toggle('hidden', !abrir);
  $('abrir-chat').setAttribute('aria-expanded', String(abrir));
  if (abrir) {
    novas = 0;
    $('chat-novas').classList.add('hidden');
    chat.focar();
  }
}
$('abrir-chat').onclick = alternarChat;
addEventListener('keydown', (e) => e.key.toLowerCase() === 'c' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && st.assistindo && alternarChat());

for (const e of REACOES) {
  const b = Object.assign(document.createElement('button'), { className: 'reacao-btn', textContent: e, type: 'button' });
  b.setAttribute('aria-label', 'Reagir ' + e);
  b.onclick = () => {
    enviar({ t: 'react', e });
    b.classList.remove('foi');
    void b.offsetWidth;
    b.classList.add('foi');
  };
  $('reagir').append(b);
}

// ---------- P2P ----------
function armarP2P() {
  clearTimeout(st.timerP2P);
  st.timerP2P = setTimeout(() => {
    if (st.modo === 'p2p' && st.pc?.connectionState !== 'connected' && !st.pausado && !st.hostFora) rotaAlternativa('a conexão direta não fechou em 9 s');
  }, P2P_MS);
}

async function sinal(data) {
  if (!data || st.modo === 'rota') return; // na rota alternativa o P2P fica desligado
  if (data.sdp?.type === 'offer') {
    // oferta nova (primeira, retomada ou troca do anfitriao): conexao nova
    st.pc?.close();
    st.fila = [];
    st.remoto = false;
    const pc = new RTCPeerConnection({ iceServers: st.ice });
    st.pc = pc;
    pc.ontrack = (e) => {
      if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0; // latencia minima
      else if ('playoutDelayHint' in e.receiver) e.receiver.playoutDelayHint = 0;
      const v = $('video');
      if (v.srcObject !== e.streams[0]) v.srcObject = e.streams[0];
      v.play().catch(() => {});
    };
    pc.onicecandidate = (e) => e.candidate && enviar({ t: 'signal', data: { candidate: e.candidate.toJSON() } });
    pc.onconnectionstatechange = () => {
      if (pc !== st.pc) return;
      if (pc.connectionState === 'connected') {
        clearTimeout(st.timerP2P);
        if (st.modo === 'p2p' && !st.pausado) esconderSobre();
      } else if (pc.connectionState === 'failed' && st.modo === 'p2p') rotaAlternativa('a conexão direta falhou');
    };
    await pc.setRemoteDescription(data.sdp);
    st.remoto = true;
    for (const c of st.fila.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    await pc.setLocalDescription(await pc.createAnswer());
    enviar({ t: 'signal', data: { sdp: pc.localDescription.toJSON() } });
    if (st.modo === 'p2p') armarP2P();
  } else if (data.candidate && st.pc) {
    if (st.remoto) await st.pc.addIceCandidate(data.candidate).catch(() => {});
    else st.fila.push(data.candidate);
  }
}

$('video').addEventListener('playing', () => {
  if (st.modo === 'p2p' && !st.pausado && !st.hostFora) esconderSobre();
});

// ---------- rota alternativa ----------
function rotaAlternativa(motivo) {
  if (st.modo === 'rota') return;
  if (!relayViewSupported()) return sobre('Não deu para conectar', 'A conexão direta não fechou e este navegador não tem o decodificador da rota alternativa. Use Chrome, Edge ou Brave atualizado.', false);
  st.modo = 'rota';
  st.pc?.close();
  st.pc = null;
  const cv = $('tela-rota');
  cv.classList.remove('hidden');
  $('video').classList.add('hidden');
  st.relay = createRelayView({ canvas: cv, pedirChave: () => enviar({ t: 'relay-key' }), log: (ev, d) => console.info(ev, d) });
  if (st.som) st.relay.ligarSom(true);
  enviar({ t: 'relay', on: true });
  console.info('Rota alternativa:', motivo);
  if (!st.pausado) sobre('Conectando pela rota alternativa…', 'A conexão direta não fechou; o vídeo vem pelo servidor (até 30 fps).', true);
  // espera o primeiro quadro; desiste em 20 s (antes a checagem rodava para sempre se nada chegasse)
  const inicio = Date.now();
  clearInterval(st.esperaRota);
  st.esperaRota = setInterval(() => {
    if (st.fim) return clearInterval(st.esperaRota);
    if (st.relay?.contadores.desenhados > 0) {
      clearInterval(st.esperaRota);
      if (!st.pausado && !st.hostFora) esconderSobre();
    } else if (Date.now() - inicio > 20_000 && !st.pausado && !st.hostFora) {
      clearInterval(st.esperaRota);
      sobre('A tela não chegou', 'Nem a conexão direta nem a rota alternativa trouxeram vídeo.', false, { rotulo: 'Tentar de novo', acao: () => location.reload() });
    }
  }, 300);
}

// ---------- som, HUD e tela cheia ----------
function ligarSom(on = !st.som) {
  st.som = on;
  $('video').muted = !on;
  if (on) $('video').play().catch(() => {});
  st.relay?.ligarSom(on);
  $('ouvir').classList.add('hidden');
  $('som-onda').classList.toggle('hidden', !on);
  $('som-x').classList.toggle('hidden', on);
  $('som').setAttribute('aria-label', on ? 'Desligar som (M)' : 'Ligar som (M)');
}
$('ouvir').onclick = () => ligarSom(true);
$('som').onclick = () => ligarSom();

let hudT = 0;
function mostrarHud() {
  $('hud').classList.remove('some');
  document.body.style.cursor = '';
  clearTimeout(hudT);
  hudT = setTimeout(() => {
    if ($('estatisticas').classList.contains('hidden')) {
      $('hud').classList.add('some');
      document.body.style.cursor = 'none';
    }
  }, 3000);
}
for (const ev of ['mousemove', 'pointerdown', 'keydown']) $('assistir').addEventListener(ev, mostrarHud);
document.addEventListener('keydown', mostrarHud);

function telaCheia(on = !document.fullscreenElement) {
  if (on) {
    document.documentElement
      .requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
      .catch(() => {});
  } else document.exitFullscreen?.().catch(() => {});
}
$('cheia').onclick = () => telaCheia();
$('assistir').addEventListener('dblclick', (e) => {
  if (e.target === $('video') || e.target === $('tela-rota')) telaCheia();
});

function alternarEstatisticas() {
  const p = $('estatisticas');
  p.classList.toggle('hidden');
  $('pilula').setAttribute('aria-expanded', String(!p.classList.contains('hidden')));
  mostrarHud();
}
$('pilula').onclick = alternarEstatisticas;

document.addEventListener('keydown', (e) => {
  if (!st.assistindo || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'f') telaCheia();
  else if (k === 'm') ligarSom();
  else if (k === 'i') alternarEstatisticas();
});

$('sair').onclick = () => {
  enviar({ t: 'leave' });
  sessionStorage.removeItem('ct.token');
  st.fim = true;
  st.pc?.close();
  location.assign('/');
};

// ---------- estatisticas ----------
async function estatisticas() {
  if (st.fim) return;
  let e = null;
  if (st.modo === 'rota' && st.relay) {
    const c = st.relay.contadores;
    const agora = performance.now();
    const dt = st.hist.t ? (agora - st.hist.t) / 1000 : 0;
    e = { fps: dt ? (c.desenhados - st.hist.rotaQuadros) / dt : 0, kbps: dt ? ((c.bytes - st.hist.rotaBytes) * 8) / 1000 / dt : 0, w: $('tela-rota').width, h: $('tela-rota').height, conexao: 'rota alternativa', descartados: c.descartados };
    Object.assign(st.hist, { rotaQuadros: c.desenhados, rotaBytes: c.bytes, t: agora });
  } else if (st.pc) {
    const r = await st.pc.getStats().catch(() => null);
    if (!r) return;
    let inb = null;
    let par = null;
    const codecs = new Map();
    const locais = new Map();
    r.forEach((s) => {
      if (s.type === 'inbound-rtp' && s.kind === 'video') inb = s;
      if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') par = s;
      if (s.type === 'codec') codecs.set(s.id, s.mimeType);
      if (s.type === 'local-candidate') locais.set(s.id, s.candidateType);
    });
    if (!inb) return;
    const agora = performance.now();
    const kbps = st.antes ? ((inb.bytesReceived - st.antes.bytes) * 8) / (agora - st.antes.t) : 0;
    st.antes = { bytes: inb.bytesReceived, t: agora };
    const perda = inb.packetsLost / Math.max(1, inb.packetsLost + inb.packetsReceived);
    e = {
      fps: inb.framesPerSecond || 0,
      kbps,
      w: inb.frameWidth,
      h: inb.frameHeight,
      rtt: (par?.currentRoundTripTime || 0) * 1000,
      buffer: inb.jitterBufferEmittedCount ? (inb.jitterBufferDelay / inb.jitterBufferEmittedCount) * 1000 : 0,
      jitter: (inb.jitter || 0) * 1000,
      perda,
      travadas: inb.freezeCount || 0,
      descartados: inb.framesDropped || 0,
      codec: (codecs.get(inb.codecId) || '').replace('video/', ''),
      conexao: locais.get(par?.localCandidateId) === 'relay' ? 'TURN' : 'direta',
    };
  }
  if (!e) return;
  const lat = (e.rtt || 0) / 2 + (e.buffer || 0);
  $('pilula-txt').textContent = `${Math.round(e.fps)} fps · ${lat ? Math.round(lat) + ' ms · ' : ''}${(e.kbps / 1000).toFixed(1)} Mbps`;
  $('qualidade').className = e.fps >= 45 && (e.perda || 0) < 0.02 ? '' : e.fps >= 20 ? 'media' : 'ruim';
  const linhas = [
    ['fps', Math.round(e.fps)],
    ['Bitrate', `${(e.kbps / 1000).toFixed(2)} Mbps`],
    ['Resolução', e.w ? `${e.w}×${e.h}` : '–'],
    ['Latência', lat ? `${Math.round(lat)} ms` : '–'],
    ['Ping', e.rtt ? `${Math.round(e.rtt)} ms` : '–'],
    ['Buffer', e.buffer ? `${Math.round(e.buffer)} ms` : '–'],
    ['Jitter', e.jitter ? `${Math.round(e.jitter)} ms` : '–'],
    ['Perda', e.perda != null ? `${(e.perda * 100).toFixed(1)}%` : '–'],
    ['Travadas', e.travadas ?? '–'],
    ['Descartados', e.descartados ?? '–'],
    ['Codec', e.codec || (st.modo === 'rota' ? 'H.264 (WebCodecs)' : '–')],
    ['Conexão', e.conexao],
    ['Sua tela', `${screen.width}×${screen.height}`],
  ];
  const dl = $('est-lista');
  dl.replaceChildren();
  for (const [k, v] of linhas) dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: String(v) }));
  enviar({ t: 'stats', stats: { fps: Math.round(e.fps), rtt: Math.round(e.rtt || 0), kbps: Math.round(e.kbps), perda: +(e.perda || 0).toFixed(3), rota: st.modo === 'rota', w: e.w || 0, h: e.h || 0 } });
}

// ---------- abrir no programa ----------
// Recebeu o link e tem o Transmitir Tela instalado? Abre na janela do programa (mais opcoes, sem abas do navegador).
// O navegador nao diz se o programa existe: tenta o link transmitirtela:// e, se a pagina perde o foco, foi aberto.
// Sem programa nada acontece e segue aqui; isso fica lembrado por 7 dias para nao tentar a cada link.
const SEM_PROGRAMA = 'ct.semPrograma';
function tentarPrograma() {
  if (APP || !CODIGO_LINK || location.protocol !== 'https:') return Promise.resolve(false);
  if (Date.now() - Number(localStorage.getItem(SEM_PROGRAMA) || 0) < 7 * 864e5) return Promise.resolve(false);
  const salaUrl = `${location.origin}/${CODIGO_LINK}`;
  return new Promise((ok) => {
    let saiu = false;
    const marcar = () => (saiu = true);
    addEventListener('blur', marcar, { once: true });
    document.addEventListener('visibilitychange', marcar, { once: true });
    location.href = `transmitirtela://assistir?u=${encodeURIComponent(salaUrl)}`;
    setTimeout(() => {
      removeEventListener('blur', marcar);
      document.removeEventListener('visibilitychange', marcar);
      if (!saiu) localStorage.setItem(SEM_PROGRAMA, String(Date.now()));
      else localStorage.removeItem(SEM_PROGRAMA);
      ok(saiu);
    }, 1600);
  });
}

function iniciar() {
  if (CODIGO_LINK) casas.definir(CODIGO_LINK);
  if (QR || (APP && CODIGO_LINK)) {
    $('entrar').textContent = 'Entrando…';
    $('entrar').disabled = true;
  }
  conectar();
}

// ---------- inicio ----------
if (APP) {
  document.body.classList.add('no-programa');
  const nome = localStorage.getItem('ct.nome');
  if (nome && !$('nome').value) $('nome').value = nome;
}
$('nome').addEventListener('change', () => localStorage.setItem('ct.nome', $('nome').value.trim()));
tentarPrograma().then((abriu) => {
  if (!abriu) return iniciar();
  sobre('Aberto no Transmitir Tela', 'A transmissão abriu na janela do programa. Pode fechar esta aba.', false, {
    rotulo: 'Assistir aqui no navegador',
    acao: () => {
      $('sobre').classList.add('hidden');
      iniciar();
    },
  });
});

// ---------- janela flutuante (picture-in-picture) ----------
if (document.pictureInPictureEnabled) {
  $('pip').classList.remove('hidden');
  $('pip').onclick = () => (document.pictureInPictureElement ? document.exitPictureInPicture() : $('video').requestPictureInPicture()).catch(() => {});
}
