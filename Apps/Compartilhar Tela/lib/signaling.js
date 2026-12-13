// Sinalizacao (WebSocket /ws): salas, codigos, QR de uso unico, senha, aprovacao, expulsao, retomada,
// limites, teto de envio e repasse da rota alternativa. O video em si vai P2P (WebRTC); aqui so passam
// as mensagens de negociacao — e, na rota alternativa, os pacotes binarios do anfitriao.
//
// Protocolo (JSON {t: ...}):
//  anfitriao -> servidor: host{code?,senha?,aprovar?,resume?,key?} set{senha?,aprovar?} qr new-code approve{id} reject{id}
//                         kick{id} signal{to,data} pause{on} relaycfg{...} end ping  + binario = rota alternativa
//  servidor -> anfitriao: hosted code viewer-request viewer-join viewer-left viewer-stats signal{from,data}
//                         viewer-relay{id,on} relay-need{count} relay-key qr qr-used budget ended error pong
//  espectador -> servidor: join{code,name?,senha?,q?} rejoin{token} signal{data} relay{on} relay-key stats{...} leave ping
//  servidor -> espectador: joined waiting need-password rejected kicked host-offline host-back paused{on}
//                         ended{reason} signal{data} relaycfg error{code,msg} pong  + binario da rota alternativa
import { codigoEscolhidoValido, confereSenha, formatar, hashSenha, normalizar, novoCodigo, token } from './codes.js';

export const REACOES = ['👏', '😂', '😮', '❤️', '🔥', '👍'];

export const LIMITES = Object.freeze({
  entradasPorMinuto: 30, // por IP
  msgsPor10s: 400, // por conexao (binario do anfitriao nao conta)
  bytesPorMsg: 64 * 1024, // texto; o binario do anfitriao pode ser maior
  toleranciaAnfitriaoMs: 90_000, // a sala espera o anfitriao voltar
  rotacaoCodigoMs: 3 * 60_000, // codigo sorteado muda a cada 3 min
  qrMs: 90_000, // QR vale 90 s...
  qrToleranciaMs: 15_000, // ...+15 s (ADR-010)
  kbpsMinimoPorEspectador: 800,
  bufferRotaMax: 4 * 1024 * 1024, // espectador lento na rota alternativa: descarta e pede quadro-chave
});

const NUM = /^-?\d+(\.\d+)?$/;
/** Estatisticas do espectador: so numeros e textos curtos, poucos campos. */
function limparStats(s) {
  const out = {};
  if (!s || typeof s !== 'object') return out;
  for (const [k, v] of Object.entries(s).slice(0, 24)) {
    if (!/^[a-zA-Z]{1,20}$/.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string' && (NUM.test(v) || v.length <= 40)) out[k] = v.slice(0, 40);
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

const nomeLimpo = (n) => String(n ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24) || 'Convidado';

export function createSignaling({
  log = () => {},
  maxViewers = 100,
  maxRooms = 200,
  uploadKbps = 0,
  hostKey = '',
  ice = [],
  limites = LIMITES,
  now = () => Date.now(),
  timers = { setTimeout, clearTimeout, setInterval, clearInterval },
} = {}) {
  const salas = new Set();
  const porCodigo = new Map(); // codigo atual e o anterior -> sala
  const porTokenAnfitriao = new Map();
  const porTokenEspectador = new Map(); // token -> {sala, id}
  const entradas = new Map(); // ip -> [instantes]
  let seq = 0;

  const enviar = (sock, obj) => {
    try {
      if (sock && sock.readyState !== 3) sock.send(JSON.stringify(obj));
    } catch {
      /* conexao caindo */
    }
  };

  // ---------- salas ----------
  function indexar(sala) {
    for (const [c, s] of porCodigo) if (s === sala) porCodigo.delete(c);
    porCodigo.set(sala.code, sala);
    if (sala.prevCode) porCodigo.set(sala.prevCode, sala);
  }

  function girarCodigo(sala) {
    let c;
    do c = novoCodigo();
    while (porCodigo.has(c));
    sala.prevCode = sala.code;
    sala.code = c;
    indexar(sala);
    enviar(sala.host, { t: 'code', code: c, display: formatar(c), fixed: false, rotatesAt: now() + limites.rotacaoCodigoMs });
  }

  function criarSala(sock, m) {
    let code;
    let fixed = false;
    if (m.code != null && m.code !== '') {
      code = normalizar(m.code);
      if (!codigoEscolhidoValido(code)) return enviar(sock, { t: 'error', code: 'bad-code-format', msg: 'O código precisa ter de 4 a 10 letras ou números.' });
      if (porCodigo.has(code)) return enviar(sock, { t: 'error', code: 'code-taken', msg: 'Esse código já está em uso.' });
      fixed = true;
    } else {
      do code = novoCodigo();
      while (porCodigo.has(code));
    }
    if (salas.size >= maxRooms) return enviar(sock, { t: 'error', code: 'rooms-full', msg: 'O servidor chegou ao limite de salas.' });
    const sala = {
      id: ++seq,
      code,
      prevCode: null,
      fixed,
      senha: m.senha ? hashSenha(String(m.senha).slice(0, 64)) : null,
      aprovar: !!m.aprovar,
      host: sock,
      hostToken: token(),
      offlineTimer: null,
      viewers: new Map(),
      pendentes: new Map(),
      caidos: new Map(),
      qr: new Map(),
      paused: false,
      relayCfg: null,
      criada: now(),
      girar: fixed ? null : timers.setInterval(() => girarCodigo(sala), limites.rotacaoCodigoMs),
    };
    salas.add(sala);
    indexar(sala);
    porTokenAnfitriao.set(sala.hostToken, sala);
    sock.sala = sala;
    sock.papel = 'host';
    log(`Sala ${formatar(code)} criada.`, 'evento');
    enviar(sock, hosted(sala, false));
  }

  const hosted = (sala, resumed) => ({
    t: 'hosted',
    code: sala.code,
    display: formatar(sala.code),
    fixed: sala.fixed,
    rotatesAt: sala.fixed ? null : now() + limites.rotacaoCodigoMs,
    resumeToken: sala.hostToken,
    resumed,
    senha: !!sala.senha,
    aprovar: sala.aprovar,
    paused: sala.paused,
    ice,
    viewers: [...sala.viewers.values()].map(resumo),
    pending: [...sala.pendentes.values()].map(resumo),
  });

  const resumo = (v) => ({ id: v.id, name: v.name, ip: v.ip, since: v.desde, relay: v.relay, stats: v.stats });

  function retomar(sock, m) {
    const sala = porTokenAnfitriao.get(String(m.resume));
    if (!sala || !salas.has(sala)) return false;
    if (sala.host && sala.host !== sock && sala.host.readyState === 1) sala.host.close(4000, 'outro painel assumiu');
    timers.clearTimeout(sala.offlineTimer);
    sala.offlineTimer = null;
    sala.host = sock;
    sock.sala = sala;
    sock.papel = 'host';
    enviar(sock, hosted(sala, true));
    for (const v of sala.viewers.values()) enviar(v.sock, { t: 'host-back' });
    if (contarRota(sala)) enviar(sock, { t: 'relay-need', count: contarRota(sala) });
    log(`Anfitrião voltou à sala ${formatar(sala.code)}.`, 'evento');
    return true;
  }

  function fecharSala(sala, reason) {
    if (!salas.has(sala)) return;
    salas.delete(sala);
    timers.clearInterval(sala.girar);
    timers.clearTimeout(sala.offlineTimer);
    for (const [c, s] of porCodigo) if (s === sala) porCodigo.delete(c);
    porTokenAnfitriao.delete(sala.hostToken);
    for (const v of [...sala.viewers.values(), ...sala.pendentes.values()]) {
      porTokenEspectador.delete(v.token);
      enviar(v.sock, { t: 'ended', reason });
      v.sock.sala = null;
      try {
        v.sock.close(1000, reason);
      } catch {
        /* ja fechou */
      }
    }
    if (sala.host) {
      enviar(sala.host, { t: 'ended', reason });
      sala.host.sala = null;
    }
    log(`Sala ${formatar(sala.code)} encerrada (${reason}).`, 'evento');
  }

  // ---------- espectadores ----------
  function podeEntrar(ip) {
    const t = now();
    if (entradas.size > 1000) for (const [k, v] of entradas) if (t - v[v.length - 1] >= 60_000) entradas.delete(k);
    const lista = (entradas.get(ip) || []).filter((x) => t - x < 60_000);
    lista.push(t);
    entradas.set(ip, lista);
    return lista.length <= limites.entradasPorMinuto;
  }

  function orcamento(sala) {
    if (!sala.host) return;
    const n = sala.viewers.size;
    const porEspectador = uploadKbps > 0 ? Math.max(limites.kbpsMinimoPorEspectador, Math.floor(uploadKbps / Math.max(1, n))) : 0;
    enviar(sala.host, { t: 'budget', perViewerKbps: porEspectador, totalKbps: uploadKbps, viewers: n });
  }

  const contarRota = (sala) => [...sala.viewers.values()].filter((v) => v.relay).length;

  function admitir(sala, v, via) {
    sala.pendentes.delete(v.id);
    sala.viewers.set(v.id, v);
    v.sock.sala = sala;
    enviar(v.sock, { t: 'joined', id: v.id, token: v.token, name: v.name, paused: sala.paused, hostOnline: !!sala.host, ice, tema: sala.tema ?? null, reacoes: sala.reacoes || 0, chat: sala.chat || [] });
    enviar(sala.host, { t: 'viewer-join', ...resumo(v), via });
    orcamento(sala);
    log(`${v.name} entrou na sala ${formatar(sala.code)} (${via}).`, 'evento', { ip: v.ip });
  }

  /** Chat da sala: guarda as ultimas 50 e manda para todo mundo (anfitriao e quem assiste). */
  function conversar(sala, msg) {
    const item = { ...msg, em: now() };
    sala.chat = [...(sala.chat || []).slice(-49), item];
    enviar(sala.host, { t: 'chat', ...item });
    for (const v of sala.viewers.values()) enviar(v.sock, { t: 'chat', ...item });
  }

  function entrar(sock, m, ip) {
    if (!podeEntrar(ip)) return enviar(sock, { t: 'error', code: 'rate', msg: 'Muitas tentativas. Espere um minuto.' });
    const sala = porCodigo.get(normalizar(m.code));
    if (!sala) return enviar(sock, { t: 'error', code: 'bad-code', msg: 'Código não encontrado. Confira com quem está transmitindo.' });
    if (sala.viewers.size + sala.pendentes.size >= maxViewers) return enviar(sock, { t: 'error', code: 'full', msg: 'A sala está cheia.' });
    let via = 'código';
    let direto = false;
    if (m.q) {
      const exp = sala.qr.get(String(m.q));
      sala.qr.delete(String(m.q)); // uso unico, valendo ou nao
      if (exp && now() <= exp + limites.qrToleranciaMs) {
        direto = true;
        via = 'QR';
        enviar(sala.host, { t: 'qr-used' });
      }
    }
    if (!direto && sala.senha) {
      if (m.senha == null || m.senha === '') return enviar(sock, { t: 'need-password' });
      if (!confereSenha(String(m.senha).slice(0, 64), sala.senha)) return enviar(sock, { t: 'error', code: 'bad-password', msg: 'Senha incorreta.' });
    }
    const v = { id: 'v' + ++seq, sock, name: nomeLimpo(m.name), ip, token: token(), relay: false, desde: now(), stats: {} };
    porTokenEspectador.set(v.token, { sala, id: v.id });
    sock.papel = 'viewer';
    sock.viewer = v;
    sock.sala = sala;
    if (sala.somenteAmigos || (!direto && sala.aprovar)) {
      // so amigos: todo mundo passa pelo painel, que confere o bilhete do ponto de encontro e libera sozinho
      v.bilhete = String(m.ticket || '').slice(0, 600);
      sala.pendentes.set(v.id, v);
      enviar(sock, { t: 'waiting', somenteAmigos: !!sala.somenteAmigos });
      enviar(sala.host, { t: 'viewer-request', ...resumo(v), ticket: v.bilhete, somenteAmigos: !!sala.somenteAmigos });
      log(`${v.name} pediu para entrar na sala ${formatar(sala.code)}.`, 'evento');
      return;
    }
    admitir(sala, v, via);
  }

  /** Espectador que caiu volta com o token (o codigo pode ter mudado nesse meio tempo). */
  function reentrar(sock, m, ip) {
    const ref = porTokenEspectador.get(String(m.token));
    const sala = ref?.sala;
    if (!sala || !salas.has(sala)) return enviar(sock, { t: 'ended', reason: 'gone' });
    let antigo = sala.viewers.get(ref.id) || sala.pendentes.get(ref.id);
    const caido = sala.caidos.get(ref.id);
    sala.caidos.delete(ref.id);
    if (!antigo && caido && now() <= caido.ate) {
      antigo = caido.v;
      sala.viewers.set(antigo.id, antigo);
    }
    if (!antigo) {
      porTokenEspectador.delete(String(m.token));
      return enviar(sock, { t: 'ended', reason: 'gone' });
    }
    if (antigo.sock !== sock) {
      antigo.sock.viewer = null;
      antigo.sock.sala = null;
      try {
        antigo.sock.close(4001, 'reconectou');
      } catch {
        /* ja fechou */
      }
    }
    antigo.sock = sock;
    antigo.ip = ip;
    antigo.relay = false;
    sock.papel = 'viewer';
    sock.viewer = antigo;
    sock.sala = sala;
    if (sala.pendentes.has(antigo.id)) return enviar(sock, { t: 'waiting' });
    enviar(sock, { t: 'joined', id: antigo.id, token: antigo.token, name: antigo.name, paused: sala.paused, hostOnline: !!sala.host, ice, rejoined: true });
    enviar(sala.host, { t: 'viewer-join', ...resumo(antigo), via: 'retomada' });
  }

  function sair(sock, motivo) {
    const v = sock.viewer;
    const sala = sock.sala;
    if (!v || !sala) return;
    const estava = sala.viewers.delete(v.id) || sala.pendentes.delete(v.id);
    sock.viewer = null;
    sock.sala = null;
    if (motivo === 'leave') porTokenEspectador.delete(v.token);
    if (!estava) return;
    if (motivo === 'disconnect') sala.caidos.set(v.id, { v, ate: now() + 60_000 }); // pode voltar com o token
    enviar(sala.host, { t: 'viewer-left', id: v.id, reason: motivo });
    if (v.relay) enviar(sala.host, { t: 'relay-need', count: contarRota(sala) });
    orcamento(sala);
    log(`${v.name} saiu da sala ${formatar(sala.code)}.`, 'evento');
  }

  // ---------- mensagens ----------
  function doAnfitriao(sock, m, ctx) {
    const sala = sock.sala;
    if (m.t === 'host') {
      if (!(ctx.local || (hostKey && m.key === hostKey))) {
        enviar(sock, { t: 'error', code: 'forbidden', msg: 'Só dá para transmitir a partir deste computador.' });
        return sock.close(1008, 'forbidden');
      }
      if (sala) return enviar(sock, { t: 'error', code: 'already-hosting' });
      if (m.resume && retomar(sock, m)) return;
      return criarSala(sock, m);
    }
    if (!sala || sock.papel !== 'host') return enviar(sock, { t: 'error', code: 'no-room' });
    switch (m.t) {
      case 'set':
        if ('senha' in m) sala.senha = m.senha ? hashSenha(String(m.senha).slice(0, 64)) : null;
        if ('aprovar' in m) sala.aprovar = !!m.aprovar;
        if ('somenteAmigos' in m) sala.somenteAmigos = !!m.somenteAmigos;
        if ('nomeHost' in m) sala.nomeHost = nomeLimpo(m.nomeHost);
        if ('reacoes' in m) sala.reacoes = Math.max(0, Math.min(6, Math.floor(+m.reacoes) || 0));
        if ('tema' in m) {
          sala.tema = Number.isInteger(m.tema) ? ((m.tema % 360) + 360) % 360 : null;
        }
        if ('tema' in m || 'reacoes' in m) for (const v of sala.viewers.values()) enviar(v.sock, { t: 'tema', tema: sala.tema ?? null, reacoes: sala.reacoes || 0 });
        return enviar(sock, { t: 'set-ok', senha: !!sala.senha, aprovar: sala.aprovar, somenteAmigos: !!sala.somenteAmigos });
      case 'chat': {
        const txt = String(m.txt || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
        if (!txt) return;
        return conversar(sala, { de: sala.nomeHost || 'Quem transmite', id: 'host', txt });
      }
      case 'new-code': // "Gera codigo e QR novos agora" (so para codigo sorteado)
        if (sala.fixed) return enviar(sock, { t: 'error', code: 'fixed-code' });
        timers.clearInterval(sala.girar);
        girarCodigo(sala);
        sala.prevCode = null; // o antigo deixa de valer na hora
        indexar(sala);
        sala.qr.clear();
        sala.girar = timers.setInterval(() => girarCodigo(sala), limites.rotacaoCodigoMs);
        return;
      case 'qr': {
        const t = token(12);
        const exp = now() + limites.qrMs;
        for (const [k, e] of sala.qr) if (now() > e + limites.qrToleranciaMs) sala.qr.delete(k);
        sala.qr.set(t, exp);
        return enviar(sock, { t: 'qr', token: t, path: `/${sala.code}?q=${t}`, expiresAt: exp });
      }
      case 'approve':
      case 'reject': {
        const v = sala.pendentes.get(m.id);
        if (!v) return;
        if (m.t === 'approve') return admitir(sala, v, 'aprovado');
        sala.pendentes.delete(v.id);
        porTokenEspectador.delete(v.token);
        enviar(v.sock, { t: 'rejected' });
        v.sock.close(1000, 'rejected');
        return;
      }
      case 'kick': {
        const v = sala.viewers.get(m.id) || sala.pendentes.get(m.id);
        if (!v) return;
        sala.viewers.delete(v.id);
        sala.pendentes.delete(v.id);
        porTokenEspectador.delete(v.token);
        enviar(v.sock, { t: 'kicked' });
        v.sock.viewer = null;
        v.sock.close(1000, 'kicked');
        enviar(sock, { t: 'viewer-left', id: v.id, reason: 'kicked' });
        orcamento(sala);
        log(`${v.name} foi removido da sala ${formatar(sala.code)}.`, 'evento');
        return;
      }
      case 'signal': {
        const v = sala.viewers.get(m.to);
        if (v) enviar(v.sock, { t: 'signal', data: m.data });
        return;
      }
      case 'pause':
        sala.paused = !!m.on;
        for (const v of sala.viewers.values()) enviar(v.sock, { t: 'paused', on: sala.paused });
        return;
      case 'relaycfg':
        sala.relayCfg = { ...m };
        for (const v of sala.viewers.values()) if (v.relay) enviar(v.sock, sala.relayCfg);
        return;
      case 'end':
        return fecharSala(sala, 'host-ended');
    }
  }

  function doEspectador(sock, m, ctx) {
    switch (m.t) {
      case 'join':
        if (sock.sala) return enviar(sock, { t: 'error', code: 'already-joined' });
        return entrar(sock, m, ctx.ip);
      case 'rejoin':
        return reentrar(sock, m, ctx.ip);
      case 'leave':
        return sair(sock, 'leave');
    }
    const v = sock.viewer;
    const sala = sock.sala;
    if (!v || !sala || !sala.viewers.has(v.id)) return;
    switch (m.t) {
      case 'signal':
        return enviar(sala.host, { t: 'signal', from: v.id, data: m.data });
      case 'stats':
        v.stats = limparStats(m.stats ?? m);
        return enviar(sala.host, { t: 'viewer-stats', id: v.id, stats: v.stats });
      case 'chat': {
        const txt = String(m.txt || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
        if (!txt || now() - (v.ultimoChat || 0) < 800) return;
        v.ultimoChat = now();
        return conversar(sala, { de: v.name, id: v.id, txt });
      }
      case 'react': {
        // reacao de quem assiste: emojis da lista ou figurinhas da sala (img:0..5), no maximo 1 a cada 700 ms
        const propria = /^img:([0-5])$/.exec(String(m.e));
        if ((!REACOES.includes(m.e) && !(propria && +propria[1] < (sala.reacoes || 0))) || now() - (v.ultimaReacao || 0) < 700) return;
        v.ultimaReacao = now();
        return enviar(sala.host, { t: 'reaction', id: v.id, name: v.name, e: m.e });
      }
      case 'relay-key': // o decodificador do espectador se perdeu: pede um quadro-chave (no maximo 1 a cada 2 s)
        if (v.relay && now() - (sala.ultimaChave || 0) > 2000) {
          sala.ultimaChave = now();
          enviar(sala.host, { t: 'relay-key' });
        }
        return;
      case 'relay': {
        const antes = v.relay;
        v.relay = !!m.on;
        if (v.relay === antes) return;
        enviar(sala.host, { t: 'viewer-relay', id: v.id, on: v.relay });
        enviar(sala.host, { t: 'relay-need', count: contarRota(sala) });
        if (v.relay) {
          if (sala.relayCfg) enviar(sock, sala.relayCfg);
          enviar(sala.host, { t: 'relay-key' });
        }
        log(`${v.name} ${v.relay ? 'passou para' : 'saiu da'} rota alternativa.`, 'evento');
        return;
      }
    }
  }

  /** Repasse binario do anfitriao (rota alternativa) para quem pediu a rota. */
  function rota(sock, dados) {
    const sala = sock.sala;
    if (!sala || sock.papel !== 'host') return;
    let pedirChave = false;
    for (const v of sala.viewers.values()) {
      if (!v.relay) continue;
      if ((v.sock.bufferedAmount || 0) > limites.bufferRotaMax) {
        pedirChave = true; // atrasado: perde este pacote e o anfitriao manda um quadro-chave
        continue;
      }
      try {
        v.sock.send(dados, { binary: true });
      } catch {
        /* caiu */
      }
    }
    if (pedirChave && now() - (sala.ultimaChave || 0) > 2000) {
      sala.ultimaChave = now();
      enviar(sala.host, { t: 'relay-key' });
    }
  }

  /** Liga uma conexao WebSocket ja aceita. ctx = {ip, local}. */
  function handleConnection(sock, ctx) {
    let janela = now();
    let msgs = 0;
    sock.on('message', (dados, binario) => {
      if (binario) return rota(sock, dados);
      if (dados.length > limites.bytesPorMsg) return sock.close(1009, 'mensagem grande demais');
      if (now() - janela > 10_000) {
        janela = now();
        msgs = 0;
      }
      if (++msgs > limites.msgsPor10s) return sock.close(1008, 'mensagens demais');
      let m;
      try {
        m = JSON.parse(String(dados));
      } catch {
        return;
      }
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'ping') return enviar(sock, { t: 'pong', at: now() });
      if (sock.papel === 'host' || m.t === 'host') return doAnfitriao(sock, m, ctx);
      return doEspectador(sock, m, ctx);
    });
    sock.on('close', () => {
      if (sock.papel === 'host' && sock.sala && sock.sala.host === sock) {
        const sala = sock.sala;
        sala.host = null;
        for (const v of sala.viewers.values()) enviar(v.sock, { t: 'host-offline' });
        sala.offlineTimer = timers.setTimeout(() => fecharSala(sala, 'host-gone'), limites.toleranciaAnfitriaoMs);
        log(`Anfitrião da sala ${formatar(sala.code)} caiu; esperando ${limites.toleranciaAnfitriaoMs / 1000} s.`, 'warn');
      } else if (sock.papel === 'viewer') sair(sock, 'disconnect');
    });
  }

  /** Parada educada: avisa todo mundo (anfitriao e espectadores) e fecha as salas. */
  function endAll(reason = 'server-stopped') {
    for (const s of [...salas]) {
      const host = s.host;
      fecharSala(s, reason);
      try {
        host?.close(1001, reason);
      } catch {
        /* ja fechou */
      }
    }
  }

  const stats = () => ({
    salas: salas.size,
    espectadores: [...salas].reduce((n, s) => n + s.viewers.size, 0),
    lista: [...salas].map((s) => ({ code: formatar(s.code), host: !!s.host, viewers: [...s.viewers.values()].map(resumo), pending: s.pendentes.size })),
  });

  return { handleConnection, endAll, stats, _salas: salas };
}
