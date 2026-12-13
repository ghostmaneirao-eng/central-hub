// Transmitir Tela — servidor (versao em central.json, pacote.versao).
// node server.js [--open]   (porta 47820 ou PORT; config.json opcional)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createApp, definirNuvem, ehLocal, ipReal } from './lib/app.js';
import { createAmigos } from './lib/amigos.js';
import { abrirJanela } from './lib/browser.js';
import { registrar as registrarLink } from './lib/protocolo.js';
import { createReacoes } from './lib/reacoes.js';
import { iceServers, loadConfig, mascarar, salvarEstado } from './lib/config.js';
import { createLogger } from './lib/logs.js';
import { createNative } from './lib/native.js';
import { createSignaling } from './lib/signaling.js';
import { createTunnel } from './lib/tunnel.js';
import { createHotkeys } from './lib/hotkey.js';
import { createWinAudio } from './lib/winaudio.js';
import { createWinList } from './lib/winlist.js';

const root = path.dirname(fileURLToPath(import.meta.url));
// uma fonte so para a versao: a que a Central instala (antes ficava 2.1.0 aqui e 2.0.0 no package.json)
const VERSAO = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'central.json'), 'utf8')).pacote.versao;
  } catch {
    return '0.0.0';
  }
})();
const WS_POR_IP = 12;

const log = createLogger(path.join(root, 'logs'));
const config = loadConfig(root);
const ice = iceServers(config);
log(`Transmitir Tela ${VERSAO} iniciando. Config: ${JSON.stringify(mascarar({ port: config.port, maxViewers: config.maxViewers, uploadKbps: config.uploadKbps, turn: config.turn, tunnel: config.tunnel }))}`);

const signaling = createSignaling({ log, maxViewers: config.maxViewers, maxRooms: config.maxRooms, uploadKbps: config.uploadKbps, hostKey: config.hostKey, ice });
const tunnel = createTunnel({
  port: config.port,
  log,
  token: config.tunnelToken,
  ngrokDomain: config.ngrokDomain,
  ngrokToken: config.ngrokToken,
  publicUrl: config.publicUrl,
  onChange: (s) => avisarPainel({ t: 'tunnel', ...s }),
});
const native = createNative({ log });
const winlist = createWinList({ root, log });
const winaudio = createWinAudio({ root, log });
const hotkeys = createHotkeys({ root, log });
const amigos = createAmigos({ root, log, aoMudarNuvem: definirNuvem, painelAberto: () => paineis.size > 0, abrir: (u) => abrirJanela(u, { root, log, pasta: '.janela-assistir', tamanho: '1280,760' }) });

let encerrando = false;
function encerrar(motivo) {
  if (encerrando) return;
  encerrando = true;
  signaling.endAll(motivo);
  amigos.encerrar();
  tunnel.stop();
  native.stop();
  hotkeys.desligar();
  // da tempo das mensagens "encerrada" sairem antes de fechar
  setTimeout(() => {
    wss.close();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  }, 300);
}

const app = createApp({ root, config, log, signaling, tunnel, native, winlist, winaudio, hotkeys, amigos, reacoes: createReacoes(root), version: VERSAO, iceServers: ice, encerrar });
const server = http.createServer(app);

// WebSocket /ws: ate 12 conexoes por IP; mensagens grandes so do anfitriao (rota alternativa)
const porIp = new Map();
const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });
const paineis = new Set(); // conexoes /ws?painel=1 (so neste PC): recebem o registro e o estado do tunel
function avisarPainel(obj) {
  const s = JSON.stringify(obj);
  for (const w of paineis) if (w.readyState === 1) w.send(s);
}
log.ouvir((e) => avisarPainel({ t: 'log', ...e }));

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws') return socket.destroy();
  const ip = ipReal(req);
  const n = porIp.get(ip) || 0;
  if (n >= WS_POR_IP) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    return socket.destroy();
  }
  const local = ehLocal(req);
  wss.handleUpgrade(req, socket, head, (ws) => {
    porIp.set(ip, n + 1);
    ws.on('close', () => {
      const r = (porIp.get(ip) || 1) - 1;
      if (r > 0) porIp.set(ip, r);
      else porIp.delete(ip);
      paineis.delete(ws);
    });
    if (local && url.searchParams.get('painel') === '1') paineis.add(ws);
    signaling.handleConnection(ws, { ip, local });
  });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    log(`A porta ${config.port} já está em uso: o Transmitir Tela provavelmente já está aberto. Abra http://127.0.0.1:${config.port}/host`, 'error');
    if (process.argv.includes('--open')) abrirJanela(`http://127.0.0.1:${config.port}/host`, { root, log });
    setTimeout(() => process.exit(1), 300);
  } else {
    log('Erro no servidor: ' + e.message, 'error');
  }
});

server.listen(config.port, '0.0.0.0', () => {
  log(`Pronto: painel em http://127.0.0.1:${config.port}/host`, 'ok');
  if (config.tunnel) tunnel.start();
  native.prepare().catch(() => {});
  registrarLink({ root, log });
  if (process.argv.includes('--open')) abrirJanela(`http://127.0.0.1:${config.port}/host`, { root, log });
});

// o painel liga/desliga o link publico e isso e lembrado
const ligar = tunnel.start;
const desligar = tunnel.stop;
tunnel.start = () => {
  salvarEstado(root, { tunnel: true });
  ligar();
};
tunnel.stop = () => {
  if (!encerrando) salvarEstado(root, { tunnel: false });
  desligar();
};

// rede de seguranca: um erro inesperado vira registro, nao derruba quem esta assistindo
process.on('uncaughtException', (e) => log('Erro inesperado: ' + (e.stack || e.message), 'error'));
process.on('unhandledRejection', (e) => log('Promessa rejeitada: ' + (e?.stack || e), 'error'));
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sinal, () => encerrar('server-stopped'));
