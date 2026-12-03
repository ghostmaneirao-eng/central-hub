// Configuracao: padroes + config.json (privado: tokens, TURN, link fixo) + estado.json (o que o painel liga/desliga).
import fs from 'node:fs';
import path from 'node:path';

export const PADRAO = Object.freeze({
  port: 47820,
  publicUrl: '',
  hostKey: '',
  maxViewers: 100,
  maxRooms: 200,
  uploadKbps: 0, // teto total de envio, dividido entre quem assiste (0 = sem teto)
  turn: null,
  sfu: null,
  ngrokDomain: '',
  ngrokToken: '',
  tunnelToken: '',
  tunnel: true, // link publico liga sozinho ao abrir (ADR-004)
});

/** Valores de exemplo do config.example.json nao valem como configuracao. */
const ehExemplo = (v) => typeof v === 'string' && /seu-|exemplo|ID-DO-|TOKEN-DO-|^usuario$|^senha$/i.test(v);

function lerJson(arq) {
  try {
    return JSON.parse(fs.readFileSync(arq, 'utf8').replace(/^﻿/, ''));
  } catch {
    return {};
  }
}

export function loadConfig(root, env = process.env) {
  const c = { ...PADRAO, ...lerJson(path.join(root, 'config.json')) };
  for (const k of ['publicUrl', 'hostKey', 'ngrokDomain', 'ngrokToken', 'tunnelToken']) if (ehExemplo(c[k])) c[k] = '';
  if (c.turn && (ehExemplo(c.turn.urls) || !c.turn.urls)) c.turn = null;
  if (c.sfu && (ehExemplo(c.sfu.appId) || ehExemplo(c.sfu.token))) c.sfu = null;
  const estado = lerJson(path.join(root, 'estado.json'));
  if (typeof estado.tunnel === 'boolean') c.tunnel = estado.tunnel;
  if (env.PORT && Number.isInteger(+env.PORT)) c.port = +env.PORT;
  c.maxViewers = limitar(c.maxViewers, 1, 1000, PADRAO.maxViewers);
  c.maxRooms = limitar(c.maxRooms, 1, 1000, PADRAO.maxRooms);
  c.uploadKbps = limitar(c.uploadKbps, 0, 10_000_000, 0);
  return c;
}

const limitar = (v, min, max, padrao) => (Number.isFinite(+v) ? Math.min(max, Math.max(min, Math.round(+v))) : padrao);

export function salvarEstado(root, patch) {
  const arq = path.join(root, 'estado.json');
  const novo = { ...lerJson(arq), ...patch };
  fs.writeFileSync(arq, JSON.stringify(novo, null, 2));
  return novo;
}

/** Servidores ICE para o WebRTC: STUN publicos + TURN do config (se houver). */
export function iceServers(c) {
  const v = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  if (c.turn?.urls) v.push({ urls: c.turn.urls, username: c.turn.username || undefined, credential: c.turn.credential || undefined });
  return v;
}

/** Copia para log sem segredos. */
export function mascarar(c) {
  const m = { ...c };
  for (const k of ['hostKey', 'ngrokToken', 'tunnelToken']) if (m[k]) m[k] = '***';
  if (m.turn) m.turn = { ...m.turn, credential: m.turn.credential ? '***' : '' };
  if (m.sfu) m.sfu = { ...m.sfu, token: m.sfu.token ? '***' : '' };
  return m;
}
