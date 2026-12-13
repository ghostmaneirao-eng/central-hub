// Painel do anfitriao: captura a tela (navegador), cria a sala, manda o video P2P para cada espectador
// (um RTCPeerConnection por pessoa, H.264 primeiro, qualidade automatica sempre ligada) e liga a rota
// alternativa (relay-host.js) quando alguem nao fecha a conexao direta.
// Qualidade: "Automatico" (padrao) e sempre o maximo, descendo so o necessario; os perfis Jogo, Apresentacao
// e Economia so mudam o que cede primeiro ou o teto (pedido do usuario em 2026-12-10).
import { criarAdaptativo } from './adaptive.js';
import { createRelayHost, relayHostSupported } from './relay-host.js';
import { abrirSomNativo } from './native-audio.js';
import { abrirFonteNativa, fonteNativaSuportada } from './native-source.js';
import { mostrarQrEmOnda } from './qr-onda.js';
import { ajustarSdp, ordenarCodecs } from './sdp.js';
import { atualizarLista } from './lista.js';
import { desenharServidor as desenharServidorAba, desenharTunel as desenharTunelAba, linhaRegistro } from './servidor-aba.js';
import { anunciarAoVivo, chamarAmigos, conferirBilhete, iniciarAmigos, opcoesSala, saiuDoAr } from './amigos-aba.js';
import { criarChat } from './chat.js';
import { aCada, animarNumero, criarFaisca, soltarReacao } from './ritmo.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FONTE_TESTE = params.get('fonte') === 'teste'; // diagnostico: video sintetico, sem o seletor do navegador

const st = {
  ws: null,
  sala: null, // ultimo "hosted"
  resume: null, // token para retomar a sala se o servidor cair e voltar
  ice: [],
  stream: null,
  modo: 'monitor',
  som: true,
  aprovar: false,
  pausado: false,
  pares: new Map(), // id -> {pc, adapt, sender, audioSender, timer, fila, stats}
  espectadores: new Map(), // id -> resumo do servidor
  pendentes: new Map(),
  orcamentoKbps: 0,
  relay: null,
  status: null,
  semServidorDesde: 0,
  qrTimer: 0,
  buildId: null,
  previaOculta: false,
  fontes: [], // captura pela placa: monitores e janelas (WinList)
  fonteSel: null,
  usarNavegador: false,
  ctxSom: null, // AudioContext do som da captura pela placa (nasce no clique)
  atalhos: null, // EventSource dos atalhos globais
  perfil: localStorage.getItem('ct.perfil') || 'auto',
};

// perfis de qualidade: o que muda em cima do degrau automatico
const desenharTunel = () => desenharTunelAba(st.status);
const desenharServidor = () => desenharServidorAba(st.status);

const PERFIS = {
  auto: { dica: 'Sempre o máximo, descendo só o necessário.', pref: 'balanced' },
  jogo: { dica: 'Segura 60 fps; a nitidez cede primeiro.', pref: 'maintain-framerate', fpsMin: 60 },
  apresentacao: { dica: 'Texto nítido; até 30 fps.', pref: 'maintain-resolution', fpsMax: 30 },
  economia: { dica: 'Até 2,5 Mbps por pessoa, para internet fraca.', pref: 'balanced', kbpsMax: 2500 },
};

// ---------- utilidades de UI ----------
function selo(el, texto, classe = '') {
  el.className = 'selo ' + classe;
  el.querySelector('span').textContent = texto;
}
let toastT = 0;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const d = document.createElement('div');
  d.className = 'toast';
  d.setAttribute('role', 'status');
  d.textContent = msg;
  document.body.append(d);
  clearTimeout(toastT);
  toastT = setTimeout(() => d.remove(), 2200);
}
async function copiar(texto, msg = 'Copiado') {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = Object.assign(document.createElement('textarea'), { value: texto });
    document.body.append(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  }
  toast(msg);
}
const alternar = (btn, v) => btn.setAttribute('aria-checked', String(v));
const ligado = (btn) => btn.getAttribute('aria-checked') === 'true';
const formatarCodigo = (c) => (c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : c);
const admin = (rota, corpo) => fetch('/api/admin/' + rota, { method: 'POST', headers: { 'X-CT': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) }).then((r) => r.json());

// ---------- conexao com o servidor ----------
function enviar(obj) {
  if (st.ws?.readyState === 1) st.ws.send(JSON.stringify(obj));
}

function conectar() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?painel=1`);
  ws.binaryType = 'arraybuffer';
  st.ws = ws;
  ws.onopen = () => {
    st.semServidorDesde = 0;
    selo($('estado'), st.stream ? 'Conectado' : 'Pronto', 'ok');
    if (st.stream && st.resume) enviar({ t: 'host', resume: st.resume }); // o servidor caiu e voltou: retoma a sala
  };
  ws.onmessage = (e) => {
    try {
      receber(JSON.parse(e.data));
    } catch (err) {
      console.error(err);
    }
  };
  ws.onclose = () => {
    if (st.ws !== ws) return;
    if (!st.semServidorDesde) st.semServidorDesde = Date.now();
    selo($('estado'), st.stream ? 'Reconectando… quem assiste continua' : 'Servidor inacessível', st.stream ? 'aviso' : 'erro');
    // 12 s sem servidor com transmissao no ar: para tudo (o servidor morreu de vez)
    if (st.stream && Date.now() - st.semServidorDesde > 12_000) parar('O servidor ficou fora do ar por mais de 12 s. A transmissão foi encerrada.', false);
    setTimeout(conectar, 1500);
  };
}

function receber(m) {
  switch (m.t) {
    case 'hosted':
      st.sala = m;
      st.resume = m.resumeToken;
      st.ice = m.ice || [];
      mostrarCodigo(m.code, m.rotatesAt, m.fixed);
      anunciarAoVivo(linkSala());
      pedirQr();
      configurarSala();
      if (m.resumed) for (const v of m.viewers) if (!st.pares.has(v.id)) entrouEspectador(v, false);
      alternar($('aprovar-vivo'), m.aprovar);
      return;
    case 'code':
      st.sala = { ...st.sala, code: m.code, rotatesAt: m.rotatesAt };
      mostrarCodigo(m.code, m.rotatesAt, m.fixed);
      anunciarAoVivo(linkSala());
      pedirQr();
      return;
    case 'qr':
      mostrarQr(m);
      return;
    case 'qr-used':
      pedirQr();
      return;
    case 'viewer-request':
      if (m.ticket || m.somenteAmigos) {
        // so amigos: confere o bilhete no ponto de encontro e libera ou recusa sem perguntar
        conferirBilhete(m.ticket).then((amigo) => {
          if (amigo) {
            enviar({ t: 'approve', id: m.id });
            toast(`${amigo.nome} (amigo) entrou`);
          } else if (m.somenteAmigos) {
            enviar({ t: 'reject', id: m.id });
            toast(`${m.name} foi recusado: não é seu amigo`);
          } else {
            st.pendentes.set(m.id, m);
            desenharEspectadores();
            toast(`${m.name} quer entrar`);
          }
        });
        return;
      }
      st.pendentes.set(m.id, m);
      desenharEspectadores();
      toast(`${m.name} quer entrar`);
      return;
    case 'chat':
      chat.receber(m);
      return;
    case 'viewer-join':
      st.pendentes.delete(m.id);
      entrouEspectador(m);
      return;
    case 'viewer-left':
      saiuEspectador(m.id);
      return;
    case 'viewer-stats': {
      const v = st.espectadores.get(m.id);
      if (v) v.stats = m.stats;
      desenharEspectadores();
      return;
    }
    case 'signal':
      sinal(m.from, m.data);
      return;
    case 'viewer-relay': {
      const v = st.espectadores.get(m.id);
      if (v) v.relay = m.on;
      desenharEspectadores();
      return;
    }
    case 'relay-need':
      rotaAlternativa(m.count);
      return;
    case 'relay-key':
      st.relay?.forceKey();
      return;
    case 'budget':
      st.orcamentoKbps = m.perViewerKbps;
      for (const par of st.pares.values()) aplicar(par, par.adapt.definirTeto(m.perViewerKbps));
      return;
    case 'ended':
      if (m.reason === 'server-stopped') parar('O servidor foi encerrado. Quem assistia foi avisado.', false);
      else if (m.reason !== 'host-ended') parar('A sala foi encerrada.', false);
      return;
    case 'error':
      if (m.code === 'no-room' && st.stream) enviar({ t: 'host', aprovar: st.aprovar }); // sala perdida: cria outra
      else mostrarErro(m.msg || m.code);
      return;
    case 'log':
      linhaRegistro(m);
      return;
    case 'reaction':
      if (!st.previaOculta) soltarReacao($('reacoes'), m.e, m.name);
      else toast(`${m.name} reagiu ${m.e.startsWith('img:') ? 'com uma figurinha' : m.e}`);
      return;
    case 'tunnel':
      st.status = { ...(st.status || {}), tunnel: m, publicUrl: m.status === 'on' ? m.url : '' };
      desenharTunel();
      desenharLink();
      if (st.sala) pedirQr();
      return;
  }
}

// ---------- captura ----------
/** Fonte escolhida nos cartoes (captura pela placa), ou null para o seletor do navegador. */
const fonteEscolhida = () => (st.usarNavegador ? null : listaDoModo().find((f) => f.key === st.fonteSel) || null);

async function capturar(fonte = fonteEscolhida()) {
  if (FONTE_TESTE) return fonteTeste();
  if (fonte) return capturarNativa(fonte);
  return capturarNavegador();
}

/** Captura pela placa: resolucao original (par), ate 120 fps, 40 Mbps no fluxo local. */
async function capturarNativa(f) {
  const h = await abrirFonteNativa({ alvo: f.tipo === 'monitor' ? { monitor: f.idx } : { hwnd: f.hwnd }, w: f.w & ~1, h: f.h & ~1, fps: 120, kbps: 40000 });
  h.stream.nativa = h;
  h.stream.fonte = f;
  if (st.som && st.ctxSom) {
    try {
      const som = await abrirSomNativo(st.ctxSom, f.tipo === 'monitor' ? { modo: 'sistema' } : { hwnd: f.hwnd });
      h.stream.addTrack(som.track);
      h.stream.som = som;
    } catch (e) {
      mostrarAviso('Transmitindo sem som: ' + e.message);
    }
  }
  return h.stream;
}

/** O navegador so deixa tocar/criar audio a partir de um clique: chamar no inicio do clique. */
function prepararSom() {
  if (!st.som || st.ctxSom) return st.ctxSom?.resume();
  try {
    st.ctxSom = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
  } catch {
    st.ctxSom = new AudioContext();
  }
}

async function capturarNavegador() {
  const video = { frameRate: { ideal: 120 }, width: { ideal: 7680 }, height: { ideal: 4320 } };
  const opcoes = {
    video: st.modo === 'monitor' ? { ...video, displaySurface: 'monitor' } : video,
    audio: st.som ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
    systemAudio: st.som ? 'include' : 'exclude',
    selfBrowserSurface: 'exclude',
    surfaceSwitching: 'exclude',
    monitorTypeSurfaces: 'include',
  };
  const s = await navigator.mediaDevices.getDisplayMedia(opcoes);
  const v = s.getVideoTracks()[0];
  if (st.modo === 'monitor' && v.getSettings().displaySurface && v.getSettings().displaySurface !== 'monitor') {
    mostrarAviso('Você escolheu uma janela ou aba. Janelas podem ficar lentas (cerca de 10 fps); para mais fluidez, escolha a tela inteira.');
  }
  return s;
}

/** Video sintetico (so para teste): um quadro que se mexe, 60 fps. */
function fonteTeste() {
  const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  const g = c.getContext('2d');
  let x = 0;
  const desenhar = () => {
    g.fillStyle = '#101317';
    g.fillRect(0, 0, 1280, 720);
    g.fillStyle = '#3b7bff';
    g.fillRect((x = (x + 8) % 1180), 300, 100, 100);
    g.fillStyle = '#fff';
    g.font = '32px sans-serif';
    g.fillText('Fonte de teste ' + new Date().toLocaleTimeString(), 40, 60);
  };
  desenhar();
  const s = c.captureStream(60);
  const t = setInterval(desenhar, 16);
  s.getVideoTracks()[0].addEventListener('ended', () => clearInterval(t));
  return s;
}

function usarStream(s) {
  const velho = st.stream;
  st.stream = s;
  const v = s.getVideoTracks()[0];
  v.addEventListener('ended', () => {
    // durante a troca, o fim da captura antiga e esperado (o servidor so mantem uma captura pela placa por vez)
    if (st.stream === s && !s.substituindo) parar('A captura foi encerrada (pelo botão do navegador ou porque a janela fechou).');
  });
  $('previa').srcObject = s;
  const monitor = s.fonte ? s.fonte.tipo === 'monitor' : st.modo === 'monitor';
  const ocultar = monitor && !FONTE_TESTE; // tela inteira mostraria a propria prévia dentro dela
  previa(!ocultar);
  if (velho) {
    velho.nativa?.parar('trocada');
    velho.som?.parar();
    for (const t of velho.getTracks()) t.stop();
  }
  desenharChips();
}

function previa(mostrar) {
  st.previaOculta = !mostrar;
  $('previa-oculta').classList.toggle('hidden', mostrar);
  $('alternar-previa').textContent = mostrar ? 'Ocultar prévia' : 'Mostrar prévia';
}

async function iniciar() {
  prepararSom();
  $('erro-inicio').classList.add('hidden');
  $('iniciar').disabled = true;
  try {
    usarStream(await capturar());
  } catch (e) {
    $('iniciar').disabled = false;
    if (e.name === 'NotAllowedError') return; // cancelou o seletor
    $('erro-inicio').textContent = 'Não consegui capturar a tela: ' + (e.message || e.name);
    $('erro-inicio').classList.remove('hidden');
    return;
  }
  $('iniciar').disabled = false;
  st.usarNavegador = false;
  ligarAtalhos();
  st.pausado = false;
  $('pausar').textContent = 'Pausar';
  selo($('selo-vivo'), 'Ao vivo', 'vivo');
  alternar($('som-vivo'), st.som);
  // a miniatura escolhida "vira" a previa ao vivo (View Transitions; sem suporte, troca direto)
  const escolhida = document.querySelector('.src[aria-checked="true"] .mini');
  const virar = () => {
    if (escolhida) escolhida.style.viewTransitionName = '';
    $('previa').parentElement.style.viewTransitionName = 'previa';
    $('inicio').classList.add('hidden');
    $('aovivo').classList.remove('hidden');
  };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (escolhida) escolhida.style.viewTransitionName = 'previa';
    $('previa').parentElement.style.viewTransitionName = '';
    document.startViewTransition(virar);
  } else virar();
  selo($('estado'), 'Conectado', 'ok');
  enviar({ t: 'host', aprovar: st.aprovar });
}

async function trocarTela(fonte = null) {
  prepararSom();
  let s;
  const chips = [...document.querySelectorAll('.chip-fonte')];
  chips.forEach((c) => (c.disabled = true));
  const antigo = st.stream;
  if (fonte && antigo) antigo.substituindo = true;
  try {
    s = fonte ? await capturarNativa(fonte) : await capturarNavegador();
  } catch (e) {
    if (e.name !== 'NotAllowedError') mostrarAviso('Não consegui trocar: ' + (e.message || e.name));
    chips.forEach((c) => (c.disabled = false));
    if (antigo) antigo.substituindo = false;
    // a captura antiga pode ter sido encerrada ao abrir a nova: sem fonte, nao ha o que transmitir
    if (antigo && antigo.getVideoTracks()[0]?.readyState === 'ended' && st.stream === antigo) parar('Não consegui trocar de tela e a captura anterior já tinha sido encerrada. Inicie de novo.');
    return;
  }
  $('previa').parentElement.classList.remove('trocando');
  void $('previa').offsetWidth;
  $('previa').parentElement.classList.add('trocando');
  const v = s.getVideoTracks()[0];
  const a = s.getAudioTracks()[0] || null;
  for (const par of st.pares.values()) {
    await par.sender.replaceTrack(st.pausado ? null : v).catch(() => {});
    if (par.audioSender) await par.audioSender.replaceTrack(st.pausado ? null : a).catch(() => {});
  }
  usarStream(s);
  st.relay?.restart();
  toast('Tela trocada sem derrubar ninguém');
}

function parar(motivo, avisarServidor = true) {
  saiuDoAr();
  if (avisarServidor) enviar({ t: 'end' });
  for (const id of [...st.pares.keys()]) fecharPar(id);
  st.relay?.stop();
  st.relay = null;
  st.stream?.nativa?.parar('parado');
  st.stream?.som?.parar();
  st.atalhos?.close();
  st.atalhos = null;
  for (const t of st.stream?.getTracks() || []) t.stop();
  st.stream = null;
  st.sala = null;
  st.resume = null;
  st.espectadores.clear();
  st.pendentes.clear();
  clearTimeout(st.qrTimer);
  $('previa').srcObject = null;
  $('aovivo').classList.add('hidden');
  $('inicio').classList.remove('hidden');
  $('aviso-vivo').classList.add('hidden');
  selo($('estado'), st.ws?.readyState === 1 ? 'Pronto' : 'Servidor inacessível', st.ws?.readyState === 1 ? 'ok' : 'erro');
  if (motivo) mostrarErro(motivo);
  desenharEspectadores();
}

async function pausar() {
  st.pausado = !st.pausado;
  const v = st.stream?.getVideoTracks()[0] || null;
  const a = st.stream?.getAudioTracks()[0] || null;
  for (const par of st.pares.values()) {
    await par.sender.replaceTrack(st.pausado ? null : v).catch(() => {}); // pausado: nada e codificado
    if (par.audioSender) await par.audioSender.replaceTrack(st.pausado ? null : a).catch(() => {});
  }
  enviar({ t: 'pause', on: st.pausado });
  $('pausar').textContent = st.pausado ? 'Retomar' : 'Pausar';
  selo($('selo-vivo'), st.pausado ? 'Pausado' : 'Ao vivo', st.pausado ? '' : 'vivo');
}

function somAoVivo() {
  const on = !ligado($('som-vivo'));
  alternar($('som-vivo'), on);
  const a = st.stream?.getAudioTracks()[0];
  if (a) a.enabled = on;
  else if (on) mostrarAviso(st.stream?.nativa ? 'Esta transmissão começou sem som. Para ter som: Parar, ligar "Som do computador" e iniciar de novo.' : 'Esta captura não trouxe som. Para ter som, use Trocar tela e marque "Compartilhar áudio do sistema".');
}

// ---------- WebRTC por espectador ----------
function entrouEspectador(v, avisar = true) {
  if (avisar && !st.espectadores.has(v.id)) toast(`${v.name} entrou`);
  st.espectadores.set(v.id, { ...v, stats: v.stats || {} });
  desenharEspectadores();
  if (st.stream) criarPar(v.id).catch((e) => console.error('par', e));
}

function saiuEspectador(id) {
  st.espectadores.delete(id);
  st.pendentes.delete(id);
  fecharPar(id);
  desenharEspectadores();
}

async function criarPar(id) {
  fecharPar(id);
  const pc = new RTCPeerConnection({ iceServers: st.ice });
  const par = { pc, adapt: criarAdaptativo({ tetoKbps: st.orcamentoKbps }), sender: null, audioSender: null, timer: 0, fila: [], remoto: false, stats: {}, antes: null };
  st.pares.set(id, par);
  const v = st.stream.getVideoTracks()[0];
  const tx = pc.addTransceiver(v, { direction: 'sendonly', streams: [st.stream] });
  par.sender = tx.sender;
  try {
    const caps = RTCRtpSender.getCapabilities?.('video');
    if (caps && tx.setCodecPreferences) tx.setCodecPreferences(ordenarCodecs(caps.codecs));
  } catch {
    /* navegador sem setCodecPreferences: fica a ordem padrao */
  }
  const a = st.stream.getAudioTracks()[0];
  if (a) par.audioSender = pc.addTransceiver(a, { direction: 'sendonly', streams: [st.stream] }).sender;
  if (st.pausado) {
    await par.sender.replaceTrack(null);
    await par.audioSender?.replaceTrack(null);
  }
  pc.onicecandidate = (e) => e.candidate && enviar({ t: 'signal', to: id, data: { candidate: e.candidate.toJSON() } });
  pc.onconnectionstatechange = () => {
    const e = st.espectadores.get(id);
    if (e) e.conexao = pc.connectionState;
    desenharEspectadores();
  };
  const oferta = await pc.createOffer();
  await pc.setLocalDescription({ type: 'offer', sdp: ajustarSdp(oferta.sdp) });
  enviar({ t: 'signal', to: id, data: { sdp: pc.localDescription.toJSON() } });
  await aplicar(par, par.adapt.parametros());
  par.timer = setInterval(() => amostrar(id, par), 2000);
}

function fecharPar(id) {
  const par = st.pares.get(id);
  if (!par) return;
  clearInterval(par.timer);
  try {
    par.pc.close();
  } catch {
    /* ja fechou */
  }
  st.pares.delete(id);
}

async function sinal(id, data) {
  const par = st.pares.get(id);
  if (!par || !data) return;
  try {
    if (data.sdp) {
      await par.pc.setRemoteDescription(data.sdp);
      par.remoto = true;
      for (const c of par.fila.splice(0)) await par.pc.addIceCandidate(c).catch(() => {});
    } else if (data.candidate) {
      if (par.remoto) await par.pc.addIceCandidate(data.candidate).catch(() => {});
      else par.fila.push(data.candidate);
    } else if (data.renegociar) {
      criarPar(id).catch(() => {}); // o espectador pediu outra oferta (ex.: voltou do segundo plano)
    }
  } catch (e) {
    console.error('sinal', e);
  }
}

async function aplicar(par, p) {
  try {
    const prm = par.sender.getParameters();
    if (!prm.encodings?.length) prm.encodings = [{}];
    const pf = PERFIS[st.perfil] || PERFIS.auto;
    let fps = p.maxFramerate;
    if (pf.fpsMin) fps = Math.max(fps, pf.fpsMin);
    if (pf.fpsMax) fps = Math.min(fps, pf.fpsMax);
    const bitrate = pf.kbpsMax ? Math.min(p.maxBitrate, pf.kbpsMax * 1000) : p.maxBitrate;
    Object.assign(prm.encodings[0], { maxBitrate: bitrate, maxFramerate: fps, scaleResolutionDownBy: Math.max(1, p.scaleResolutionDownBy) });
    prm.degradationPreference = pf.pref;
    await par.sender.setParameters(prm);
    par.degrau = p;
  } catch {
    /* sem encodings ainda (antes da negociacao): tenta na proxima amostra */
  }
}

async function amostrar(id, par) {
  if (par.pc.connectionState !== 'connected') return;
  const r = await par.pc.getStats().catch(() => null);
  if (!r) return;
  let out = null;
  let par2 = null;
  let remoto = null;
  r.forEach((s) => {
    if (s.type === 'outbound-rtp' && s.kind === 'video') out = s;
    if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') par2 = s;
    if (s.type === 'remote-inbound-rtp' && s.kind === 'video') remoto = s;
  });
  if (!out) return;
  const agora = performance.now();
  const kbps = par.antes ? ((out.bytesSent - par.antes.bytes) * 8) / (agora - par.antes.t) : 0;
  par.antes = { bytes: out.bytesSent, t: agora };
  par.stats = { fps: out.framesPerSecond || 0, kbps, w: out.frameWidth, h: out.frameHeight, limite: out.qualityLimitationReason, codec: out.encoderImplementation };
  if (st.pausado) return;
  const novo = par.adapt.amostra({
    limite: out.qualityLimitationReason,
    estimativaKbps: (par2?.availableOutgoingBitrate || 0) / 1000,
    perda: remoto?.fractionLost || 0,
    rttMs: (remoto?.roundTripTime ?? par2?.currentRoundTripTime ?? 0) * 1000,
  });
  if (novo) aplicar(par, novo);
  desenharNumeros();
}

// ---------- rota alternativa ----------
function rotaAlternativa(n) {
  if (n > 0 && !st.relay) {
    if (!relayHostSupported()) return mostrarAviso('Alguém precisa da rota alternativa, mas este navegador não codifica vídeo (WebCodecs). Use Edge, Chrome ou Brave atualizado.');
    st.relay = createRelayHost({
      getTrack: () => st.stream?.getVideoTracks()[0],
      getAudioTrack: () => st.stream?.getAudioTracks()[0] || null,
      audioOn: () => st.stream?.getAudioTracks()[0]?.enabled !== false, // o clone nao segue o interruptor de som
      sendJson: enviar,
      sendBin: (b) => st.ws?.readyState === 1 && st.ws.send(b),
      buffered: () => st.ws?.bufferedAmount || 0,
      paused: () => st.pausado,
      kbps: 3000,
      maxKbps: 3000,
      minKbps: 600,
      fps: 30,
      maxW: 1280,
      log: (ev, d) => fetch('/api/diag', { method: 'POST', body: JSON.stringify({ ev, ...d }) }).catch(() => {}),
    });
    st.relay.start();
  } else if (n === 0 && st.relay) {
    st.relay.stop();
    st.relay = null;
  }
}

// ---------- sala: codigo e QR ----------
let giroT = 0;
function mostrarCodigo(code, rotatesAt, fixed) {
  const el = $('codigo');
  const antes = el.dataset.code;
  el.dataset.code = code;
  el.replaceChildren();
  const txt = formatarCodigo(code);
  for (const ch of txt) {
    const s = document.createElement('span');
    s.className = ch === '-' ? 'tracinho' : 'casa' + (antes && antes !== code ? ' nova' : '');
    s.style.animationDelay = `${el.children.length * 45}ms`; // gira um caractere por vez
    s.textContent = ch;
    el.append(s);
  }
  el.setAttribute('aria-label', 'Código da sala ' + txt);
  $('giro').classList.toggle('hidden', !!fixed);
  $('novo-codigo').classList.toggle('hidden', !!fixed);
  clearInterval(giroT);
  if (!fixed && rotatesAt) {
    const total = 180_000;
    const tick = () => {
      const r = Math.max(0, rotatesAt - Date.now());
      $('giro-txt').textContent = `muda em ${Math.floor(r / 60000)}:${String(Math.floor((r % 60000) / 1000)).padStart(2, '0')}`;
      $('giro-arco').style.strokeDashoffset = String(50.27 * (1 - r / total));
      $('giro').classList.toggle('quase', r < 10_000);
    };
    tick();
    giroT = setInterval(tick, 1000);
  }
  desenharLink();
}

const baseLink = () => st.status?.publicUrl || st.status?.lan?.[0] || location.origin;
const linkSala = () => (st.sala ? `${baseLink()}/${st.sala.code}` : '');

function pedirQr() {
  clearTimeout(st.qrTimer);
  enviar({ t: 'qr' });
}

let qrT = 0;
function mostrarQr(m) {
  const alvo = baseLink() + m.path;
  fetch('/api/qr?text=' + encodeURIComponent(alvo))
    .then((r) => r.text())
    .then((svg) => mostrarQrEmOnda($('qr'), svg))
    .catch(() => {});
  clearInterval(qrT);
  const tick = () => {
    const r = Math.max(0, m.expiresAt - Date.now());
    $('qr-txt').textContent = `Renova em ${Math.ceil(r / 1000)} s`;
  };
  tick();
  qrT = setInterval(tick, 1000);
  st.qrTimer = setTimeout(pedirQr, Math.max(5000, m.expiresAt - Date.now()));
}

function desenharLink() {
  const t = st.status?.tunnel;
  const publico = !!st.status?.publicUrl;
  const aviso = $('aviso-link');
  aviso.classList.toggle('hidden', publico || !st.status);
  if (publico) return;
  const instalando = t?.status === 'installing';
  const falta = t?.status === 'missing';
  $('aviso-link-txt').textContent =
    t?.status === 'starting' ? 'Criando o link público…' : falta ? 'Sem link público: o cloudflared não está instalado. Só quem está na sua rede consegue entrar.' : instalando ? 'Instalando o cloudflared…' : 'Sem link público: só quem está na mesma rede (Wi-Fi) que você consegue entrar.';
  const b = $('ligar-link');
  b.textContent = falta ? 'Instalar cloudflared' : 'Ligar link público';
  b.disabled = t?.status === 'starting' || instalando;
}

// ---------- desenho ----------
function desenharEspectadores() {
  const item = (v, pedido) => {
    const li = document.createElement('li');
    if (pedido) li.className = 'pedido';
    const info = document.createElement('div');
    const nome = document.createElement('div');
    nome.className = 'nome';
    nome.textContent = v.name;
    if (v.relay) nome.append(Object.assign(document.createElement('span'), { className: 'etiqueta', textContent: 'rota alternativa' }));
    if (v.via === 'QR') nome.append(Object.assign(document.createElement('span'), { className: 'etiqueta', textContent: 'QR' }));
    const det = document.createElement('div');
    det.className = 'det';
    const s = v.stats || {};
    const partes = [v.ip];
    if (pedido) partes.push('pediu para entrar');
    else {
      if (s.fps) partes.push(`${Math.round(s.fps)} fps`);
      if (s.rtt) partes.push(`${Math.round(s.rtt)} ms`);
      if (v.conexao && v.conexao !== 'connected') partes.push(v.conexao === 'connecting' || v.conexao === 'new' ? 'conectando…' : v.conexao);
    }
    det.textContent = partes.filter(Boolean).join(' · ');
    info.append(nome, det);
    const acoes = document.createElement('div');
    acoes.className = 'linha';
    const b = (rotulo, classe, fn) => {
      const x = Object.assign(document.createElement('button'), { className: 'botao mini ' + classe, textContent: rotulo });
      x.onclick = fn;
      acoes.append(x);
    };
    if (pedido) {
      b('Liberar', 'primario', () => enviar({ t: 'approve', id: v.id }));
      b('Recusar', '', () => {
        enviar({ t: 'reject', id: v.id });
        st.pendentes.delete(v.id);
        desenharEspectadores();
      });
    } else b('Expulsar', 'fantasma', () => enviar({ t: 'kick', id: v.id }));
    li.append(info, acoes);
    return li;
  };
  atualizarLista($('espectadores'), [...[...st.pendentes.values()].map((v) => [v, true]), ...[...st.espectadores.values()].map((v) => [v, false])], {
    chave: ([v]) => v.id,
    assinatura: ([v, pedido]) => JSON.stringify([pedido, v.name, v.relay, v.via, v.ip, v.conexao, Math.round(v.stats?.fps || 0), Math.round(v.stats?.rtt || 0)]),
    criar: ([v, pedido]) => item(v, pedido),
  });
  $('sem-espectadores').classList.toggle('hidden', st.pendentes.size + st.espectadores.size > 0);
}

const faiscaFps = criarFaisca($('g-fps'));
const faiscaMbps = criarFaisca($('g-mbps'), { cor: '#2fbf71' });

function desenharNumeros() {
  if (!st.stream) return;
  const lista = [...st.pares.values()].filter((p) => p.stats?.fps != null);
  const v = st.stream?.getVideoTracks()[0]?.getSettings() || {};
  if (!lista.length) {
    animarNumero($('n-fps'), v.frameRate ? Math.round(v.frameRate) : '–');
    animarNumero($('n-mbps'), 0);
    faiscaFps(v.frameRate || 0);
    faiscaMbps(0);
    $('n-res').textContent = v.width ? `${v.width}×${v.height}` : '–';
    $('n-qual').textContent = 'máxima';
    $('n-qual-motivo').textContent = 'qualidade';
    return;
  }
  const fps = Math.min(...lista.map((p) => p.stats.fps));
  const kbps = lista.reduce((n, p) => n + (p.stats.kbps || 0), 0);
  const pior = lista.reduce((a, p) => ((p.degrau?.degrau ?? 0) > (a.degrau?.degrau ?? 0) ? p : a), lista[0]);
  animarNumero($('n-fps'), Math.round(fps));
  animarNumero($('n-mbps'), kbps / 1000, kbps < 1000 ? 2 : 1);
  faiscaFps(fps);
  faiscaMbps(kbps / 1000);
  $('n-res').textContent = pior.stats.w ? `${pior.stats.w}×${pior.stats.h}` : '–';
  const d = pior.degrau?.degrau ?? 0;
  $('n-qual').textContent = d === 0 ? 'máxima' : `nível ${7 - d} de 7`;
  $('n-qual-motivo').textContent = d === 0 ? 'qualidade' : pior.degrau.motivo;
}

function mostrarAviso(msg) {
  const a = $('aviso-vivo');
  a.textContent = msg;
  a.classList.remove('hidden');
}
function mostrarErro(msg) {
  const e = $('erro-inicio');
  e.textContent = msg;
  e.classList.remove('hidden');
}

// ---------- captura pela placa: escolha e troca ----------
function listaDoModo() {
  return st.fontes.filter((f) => (st.modo === 'monitor' ? f.tipo === 'monitor' : f.tipo === 'janela'));
}

async function carregarFontes() {
  if (FONTE_TESTE || !fonteNativaSuportada() || st.status?.native?.status !== 'ok') return;
  const j = await fetch('/api/windows')
    .then((r) => r.json())
    .catch(() => ({ ok: false }));
  if (!j.ok) return;
  const mon = j.monitors.map((m, i) => ({ key: 'm' + i, tipo: 'monitor', idx: i, titulo: `Tela ${i + 1}${m.primary ? ' · principal' : ''}`, w: m.w, h: m.h, principal: m.primary }));
  const jan = j.windows
    .filter((w) => !/Compartilhar Tela|Transmitir Tela|Assistir tela/i.test(w.title)) // a propria janela do painel nao entra
    .sort((a, b) => b.w * b.h - a.w * a.h)
    .slice(0, 12)
    .map((w) => ({ key: 'w' + w.hwnd, tipo: 'janela', hwnd: w.hwnd, titulo: w.title, w: w.w, h: w.h }));
  st.fontes = [...mon, ...jan];
  if (!st.fontes.some((f) => f.key === st.fonteSel)) st.fonteSel = (mon.find((m) => m.principal) || mon[0])?.key || null;
  desenharFontes();
  desenharChips();
}

function miniatura(f) {
  const q = f.tipo === 'monitor' ? 'monitor=' + f.idx : 'hwnd=' + f.hwnd;
  return `/api/native/thumb?${q}&t=${Math.floor(Date.now() / 10000)}`;
}

/** Miniaturas vivas: enquanto escolhe, cada cartao troca a imagem a cada 4 s com um esmaecer suave. */
function renovarMiniaturas() {
  if (st.stream || $('inicio').classList.contains('hidden')) return;
  for (const b of $('fontes').querySelectorAll('.src')) {
    const f = st.fontes.find((x) => x.key === b.dataset.key);
    const velha = b.querySelector('.mini img');
    if (!f || !velha) continue;
    const nova = new Image();
    nova.alt = '';
    nova.onload = () => {
      nova.classList.add('ok');
      velha.replaceWith(nova);
    };
    nova.src = miniatura(f).replace(/&t=\d+/, '&t=' + Date.now());
  }
}

function desenharFontes() {
  const lista = listaDoModo();
  $('escolha').classList.toggle('hidden', !st.fontes.length);
  const g = $('fontes');
  g.replaceChildren();
  if (!lista.some((f) => f.key === st.fonteSel)) st.fonteSel = lista[0]?.key || null;
  lista.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'src';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(f.key === st.fonteSel));
    b.dataset.key = f.key;
    b.style.animationDelay = `${Math.min(i * 30, 300)}ms`;
    const mini = document.createElement('span');
    mini.className = 'mini';
    const img = new Image();
    img.alt = '';
    img.onload = () => img.classList.add('ok');
    img.src = miniatura(f);
    mini.append(Object.assign(document.createElement('span'), { className: 'etiqueta tipo', textContent: f.tipo === 'monitor' ? 'Monitor' : 'Janela' }), img);
    b.append(mini, Object.assign(document.createElement('span'), { className: 'titulo', textContent: f.titulo, title: f.titulo }), Object.assign(document.createElement('span'), { className: 'tam', textContent: `${f.w}×${f.h}` }));
    b.onclick = () => {
      st.fonteSel = f.key;
      for (const x of g.children) x.setAttribute('aria-checked', String(x === b));
    };
    g.append(b);
  });
  if (!lista.length) g.append(Object.assign(document.createElement('p'), { className: 'vazio', textContent: st.modo === 'monitor' ? 'Nenhum monitor encontrado.' : 'Nenhuma janela aberta para mostrar.' }));
}

function desenharChips() {
  const c = $('chips');
  c.classList.toggle('hidden', !st.fontes.length || FONTE_TESTE);
  c.replaceChildren();
  const atual = st.stream?.fonte?.key;
  for (const f of st.fontes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-fonte';
    b.setAttribute('aria-pressed', String(f.key === atual));
    b.title = `${f.titulo} (${f.w}×${f.h})`;
    const i = st.fontes.indexOf(f);
    if (i < 9) b.append(Object.assign(document.createElement('kbd'), { textContent: String(i + 1) }));
    b.append(Object.assign(document.createElement('span'), { textContent: f.titulo }));
    b.onclick = () => f.key !== atual && trocarTela(f);
    c.append(b);
  }
}

/** Atalhos globais (Ctrl+Alt+PgUp/PgDn e Ctrl+Alt+1..9) enquanto ha fontes da placa para trocar. */
function ligarAtalhos() {
  if (st.atalhos || FONTE_TESTE) return;
  const es = new EventSource('/api/hotkeys');
  st.atalhos = es;
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.acao === 'pronto') {
      $('dica-atalhos').textContent = ev.ocupados.length ? `Atalhos: Ctrl+Alt+PgUp/PgDn, Ctrl+Alt+1–9 e Ctrl+Alt+P para pausar (em uso por outro programa: ${ev.ocupados.join(', ')})` : 'Atalhos de qualquer programa: Ctrl+Alt+PgUp/PgDn ou 1–9 troca a tela, Ctrl+Alt+P pausa';
      $('dica-atalhos').classList.remove('hidden');
      return;
    }
    if (!st.stream) return;
    if (ev.acao === 'pause') return pausar();
    const i = st.fontes.findIndex((f) => f.key === st.stream.fonte?.key);
    let alvo = null;
    if (ev.acao === 'n') alvo = st.fontes[ev.n - 1];
    else if (ev.acao === 'next') alvo = st.fontes[(i + 1) % st.fontes.length];
    else if (ev.acao === 'prev') alvo = st.fontes[(i - 1 + st.fontes.length) % st.fontes.length];
    if (alvo && alvo.key !== st.stream.fonte?.key) trocarTela(alvo);
  };
}

async function atualizarStatus() {
  try {
    const s = await (await fetch('/api/status')).json();
    if (st.buildId && s.buildId !== st.buildId) avisoVersaoNova(); // arquivos do painel mudaram: pergunta em vez de recarregar
    st.buildId = s.buildId;
    const primeira = !st.status;
    st.status = s;
    if (primeira) carregarFontes();
    desenharTunel();
    desenharServidor();
    desenharLink();
  } catch {
    /* servidor fora: o WebSocket ja mostra */
  }
}

function avisoVersaoNova() {
  if (document.querySelector('.faixa-versao')) return;
  const d = document.createElement('div');
  d.className = 'faixa-versao';
  d.setAttribute('role', 'status');
  const b = Object.assign(document.createElement('button'), { className: 'botao mini primario', textContent: 'Recarregar' });
  b.onclick = () => (st.stream ? toast('Pare a transmissão antes de recarregar') : location.reload());
  d.append(Object.assign(document.createElement('span'), { textContent: 'O painel foi atualizado.' }), b);
  document.body.append(d);
}

// fechar ou recarregar o painel encerra a sala na hora (antes ela ficava 90 s esperando o anfitriao voltar)
addEventListener('pagehide', () => st.stream && enviar({ t: 'end' }));

// ---------- eventos ----------
for (const b of $('modo').querySelectorAll('button'))
  b.onclick = () => {
    st.modo = b.dataset.modo;
    for (const x of $('modo').querySelectorAll('button')) alternar(x, x === b);
    desenharFontes();
    $('modo-dica').textContent = st.modo === 'monitor' ? 'Tela inteira é a mais fluida. Para mostrar só um programa, deixe ele em tela cheia.' : 'Janelas podem ficar lentas (perto de 10 fps) por limite do Windows. Para jogos e vídeos, prefira a tela inteira.';
  };
$('som').onclick = () => alternar($('som'), (st.som = !ligado($('som'))));
$('aprovar').onclick = () => alternar($('aprovar'), (st.aprovar = !ligado($('aprovar'))));
$('aprovar-vivo').onclick = () => {
  st.aprovar = !ligado($('aprovar-vivo'));
  alternar($('aprovar-vivo'), st.aprovar);
  alternar($('aprovar'), st.aprovar);
  enviar({ t: 'set', aprovar: st.aprovar });
};
$('iniciar').onclick = iniciar;

// ---------- so amigos, cor da sala, chat ----------
st.soAmigos = localStorage.getItem('ct.soAmigos') === '1';
alternar($('so-amigos'), st.soAmigos);
alternar($('so-amigos-vivo'), st.soAmigos);
for (const id of ['so-amigos', 'so-amigos-vivo'])
  $(id).onclick = () => {
    st.soAmigos = !ligado($(id));
    localStorage.setItem('ct.soAmigos', st.soAmigos ? '1' : '0');
    alternar($('so-amigos'), st.soAmigos);
    alternar($('so-amigos-vivo'), st.soAmigos);
    if (st.stream) enviar({ t: 'set', somenteAmigos: st.soAmigos });
    if (st.soAmigos) toast('Só amigos: quem não for seu amigo é recusado');
  };
/** Manda para a sala o que vem do perfil: nome no chat, cor de destaque e figurinhas de reacao. */
async function configurarSala() {
  const o = await opcoesSala();
  enviar({ t: 'set', somenteAmigos: st.soAmigos, nomeHost: o.nome || 'Quem transmite', tema: o.cor ?? null, reacoes: o.reacoes || 0 });
}
const chat = criarChat($('chat-host'), { enviar: (txt) => enviar({ t: 'chat', txt }), meuId: () => 'host', aoReceber: (m) => m.id !== 'host' && document.hidden && toast(`${m.de}: ${m.txt}`) });
$('chamar-amigos').onclick = () => chamarAmigos();
/** O que esta sendo mostrado (vai para os amigos como "jogando agora"). */
const tituloAtual = () => (FONTE_TESTE ? 'Fonte de teste' : st.fontes.find((f) => f.key === st.fonteSel)?.titulo || 'Tela');
$('trocar').onclick = () => trocarTela();
$('atualizar-fontes').onclick = carregarFontes;
$('usar-navegador').onclick = () => {
  st.usarNavegador = true;
  iniciar();
};
$('pausar').onclick = pausar;
$('parar').onclick = () => parar('');
$('som-vivo').onclick = somAoVivo;
$('alternar-previa').onclick = () => previa(st.previaOculta);
$('mostrar-previa').onclick = () => previa(true);
$('novo-codigo').onclick = () => enviar({ t: 'new-code' });
$('copiar-link').onclick = () => copiar(linkSala(), 'Link copiado');
$('copiar-codigo').onclick = () => st.sala && copiar(formatarCodigo(st.sala.code), 'Código copiado');
$('copiar-painel').onclick = () => copiar(location.origin + '/host', 'Endereço do painel copiado');
$('ligar-link').onclick = () => admin('tunnel', { acao: st.status?.tunnel?.status === 'missing' ? 'instalar' : 'ligar' }).then(atualizarStatus);
$('tunel').onclick = () => admin('tunnel', { acao: ligado($('tunel')) ? 'desligar' : 'ligar' }).then(atualizarStatus);
$('instalar-tunel').onclick = () => admin('tunnel', { acao: 'instalar' }).then(atualizarStatus);
$('copiar-registro').onclick = () => copiar([...$('registro').children].map((li) => li.innerText.replace('\n', ' ')).join('\n'), 'Registro copiado');
const ABAS = [['aba-transmissao', 'painel-transmissao'], ['aba-amigos', 'painel-amigos'], ['aba-servidor', 'painel-servidor']];
for (const [aba, painel] of ABAS)
  $(aba).onclick = () => {
    for (const [a, p] of ABAS) {
      $(a).setAttribute('aria-selected', String(a === aba));
      $(p).classList.toggle('hidden', p !== painel);
    }
  };

fetch('/api/admin/log')
  .then((r) => r.json())
  .then((j) => j.eventos.forEach(linhaRegistro))
  .catch(() => {});
function escolherPerfil(p) {
  st.perfil = PERFIS[p] ? p : 'auto';
  localStorage.setItem('ct.perfil', st.perfil);
  for (const b of document.querySelectorAll('.perfil button')) alternar(b, b.dataset.perfil === st.perfil);
  $('perfil-dica').textContent = PERFIS[st.perfil].dica;
  for (const par of st.pares.values()) aplicar(par, par.adapt.parametros());
}
for (const b of document.querySelectorAll('.perfil button')) b.onclick = () => escolherPerfil(b.dataset.perfil);
escolherPerfil(st.perfil);

iniciarAmigos({ toast, abrirAba: () => $('aba-amigos').click(), linkAtual: () => (st.stream ? linkSala() : ''), titulo: () => (st.stream ? tituloAtual() : ''), previa: () => (st.stream && !st.previaOculta ? $('previa') : null), aoMudarPerfil: () => st.sala && configurarSala() });
conectar();
atualizarStatus();
aCada(5000, atualizarStatus, { sempre: true }); // status segue com a aba escondida: o link e a sala dependem dele
aCada(2000, desenharNumeros);
aCada(4000, renovarMiniaturas);
if (FONTE_TESTE) document.title += ' (fonte de teste)';
