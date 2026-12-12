import https from 'node:https';
import http from 'node:http';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { generate as generateCert } from 'selfsigned';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');     // o que o celular vê (HTTPS)
const PANEL = path.join(__dirname, 'panel');       // o painel do PC (só 127.0.0.1): QR que renova, aparelhos, pausa
const CONFIG_FILE = process.env.REMOTE_CONFIG || path.join(__dirname, 'config.json');
const CERT_DIR = process.env.REMOTE_CERT_DIR || path.join(__dirname, 'cert');
const HTTPS_PORT = Number(process.env.PORT) || 47800;
const CONTROL_PORT = HTTPS_PORT + 1;                // só 127.0.0.1: painel + API de controle
const PAIR_TTL = Number(process.env.PAIR_TTL_MS) || 90_000;   // cada QR vale 90 s e só pode ser usado uma vez
const PAIR_GRACE = Math.min(15_000, Math.floor(PAIR_TTL / 3));                          // o QR anterior ainda vale 15 s (quem acabou de escanear não perde)
const NO_CONTROL = process.env.REMOTE_NO_INPUT === '1';       // testes: não injeta entrada de verdade

// ---------- config: aparelhos pareados (só o hash da chave fica no disco) ----------
const hashKey = k => crypto.createHash('sha256').update(String(k)).digest('hex');
function loadConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') try { fs.copyFileSync(CONFIG_FILE, CONFIG_FILE + '.bak'); } catch {} }   // estragado: guarda uma cópia antes de recomeçar
  let dirty = false;
  if (cfg.token) { delete cfg.token; dirty = true; }          // o token único antigo (valia para sempre) deixou de existir
  if (!Array.isArray(cfg.devices) || process.argv.includes('--revoke-all')) { cfg.devices = []; dirty = true; }
  if (dirty) fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
  return cfg;
}
const config = loadConfig();
const saveConfig = () => { try { fs.writeFileSync(CONFIG_FILE + '.tmp', JSON.stringify(config, null, 2)); fs.renameSync(CONFIG_FILE + '.tmp', CONFIG_FILE); } catch (e) { console.error('config:', e.message); } };

// ---------- rede ----------
function primaryIp() {   // IP da rede que realmente sai para o roteador (evita adaptador virtual)
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    try {
      const s = dgram.createSocket('udp4');
      s.on('error', () => { try { s.close(); } catch {} fin(null); });
      s.connect(53, '1.1.1.1', () => { try { fin(s.address().address); } catch { fin(null); } try { s.close(); } catch {} });
    } catch { fin(null); }
    setTimeout(() => fin(null), 700);
  });
}
function lanAddresses(primary) {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      if (i.address.startsWith('169.254.')) continue;
      const virtual = /vethernet|wsl|virtualbox|vmware|hyper-v|docker|loopback|zerotier|tailscale|hamachi/i.test(name);
      const score = (i.address === primary ? 20 : 0) + (virtual ? 0 : i.address.startsWith('192.168.') ? 3 : i.address.startsWith('10.') ? 2 : 1);
      out.push({ name, address: i.address, score });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
let addrs = lanAddresses(await primaryIp());

// ---------- certificado autoassinado (necessário p/ microfone no celular) ----------
async function getCert() {
  const key = path.join(CERT_DIR, 'key.pem');
  const crt = path.join(CERT_DIR, 'cert.pem');
  const ipsFile = path.join(CERT_DIR, 'ips.txt');
  const ips = addrs.map(a => a.address).join(',');
  if (fs.existsSync(key) && fs.existsSync(crt) && fs.existsSync(ipsFile) && fs.readFileSync(ipsFile, 'utf8') === ips) {
    return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
  }
  const altNames = [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...addrs.map(a => ({ type: 7, ip: a.address }))];
  const pems = await generateCert([{ name: 'commonName', value: 'pc-remote' }], {
    days: 3650, keySize: 2048, extensions: [{ name: 'subjectAltName', altNames }],
  });
  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(key, pems.private);
  fs.writeFileSync(crt, pems.cert);
  fs.writeFileSync(ipsFile, ips);
  return { key: pems.private, cert: pems.cert };
}

// ---------- injeção de entrada (PowerShell persistente) ----------
let helper = null, helperFalhas = 0;
function startHelper() {
  if (NO_CONTROL) return;
  helper = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'helper.ps1')], {
    stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true,
  });
  helper.stdout.on('data', () => {});
  helper.stdin.on('error', () => {});
  const inicio = Date.now();
  // se o auxiliar cai logo ao abrir, espera cada vez mais (0,5 s ... 30 s) em vez de reabrir sem parar
  helper.on('exit', () => { helper = null; helperFalhas = Date.now() - inicio > 10_000 ? 0 : helperFalhas + 1; setTimeout(startHelper, Math.min(30_000, 500 * 2 ** helperFalhas)); });
}
const sent = [];   // últimas linhas enviadas (usado nos testes)
const send = line => { if (NO_CONTROL) { sent.push(line); if (sent.length > 200) sent.shift(); return; } if (helper && helper.stdin.writable) helper.stdin.write(line + '\n'); };

// ---------- contexto do PC: o que está na tela agora? (só roda com celular conectado) ----------
const BROWSERS = /^(chrome|msedge|firefox|brave|opera|vivaldi|arc|iexplore)$/;
const VIDEO_PROCS = /^(vlc|mpv|potplayer.*|wmplayer|mpc-hc.*|video\.ui|movies|kodi|plex|netflix|disneyplus|primevideo)$/;
const MUSIC_PROCS = /^(spotify|itunes|music\.ui|foobar2000|tidal|deezer|amazonmusic|musicbee|aimp)$/;
const VIDEO_SITES = /youtube|netflix|prime video|primevideo|disney|hbo|\bmax\b|twitch|globoplay|vimeo|crunchyroll|plex|pluto|telecine|paramount|apple tv/;
const MUSIC_SITES = /spotify|deezer|soundcloud|youtube music|tidal|amazon music/;
const WATCH_TITLE = / [-–—|] (youtube|vimeo|twitch)/;
const PRETTY = { chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', brave: 'Brave', opera: 'Opera', vlc: 'VLC', spotify: 'Spotify', powerpnt: 'PowerPoint', explorer: 'Explorer', code: 'VS Code', winword: 'Word', excel: 'Excel', notepad: 'Bloco de Notas', whatsapp: 'WhatsApp', discord: 'Discord', telegram: 'Telegram', slack: 'Slack' };

function modeOf(raw, playing) {
  const p = (raw.proc || '').toLowerCase(), t = (raw.title || '').toLowerCase();
  if (raw.edit) return 'text';
  if (MUSIC_PROCS.test(p)) return 'music';
  if (VIDEO_PROCS.test(p)) return 'video';
  if (/^(powerpnt|acrord32|acrobat|impress|soffice)$/.test(p) && (raw.fs || /slide show|apresentação|slideshow/.test(t))) return 'slides';
  if (BROWSERS.test(p)) {
    if (MUSIC_SITES.test(t)) return 'music';
    if (VIDEO_SITES.test(t) && (playing || raw.fs || WATCH_TITLE.test(t))) return 'video';
    if (raw.fs && playing) return 'video';
    return 'browse';
  }
  if (raw.fs && playing) return 'video';
  return 'desktop';
}

let ctxProc = null, ctxBuf = '', lastPlayingAt = 0, current = null, cand = null, candN = 0, lastSent = '';
function broadcast(obj) {
  const s = JSON.stringify(obj);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}
function onCtx(raw) {
  const now = Date.now();
  if (raw.peak > 0.01) lastPlayingAt = now;
  const playing = now - lastPlayingAt < 2500;
  const mode = modeOf(raw, playing);
  if (!current) { current = mode; cand = null; }
  else if (mode !== current) {
    if (cand === mode) candN++; else { cand = mode; candN = 1; }
    if (candN >= 2) { current = mode; cand = null; candN = 0; }
  } else { cand = null; candN = 0; }
  const p = (raw.proc || '').toLowerCase();
  const msg = { t: 'ctx', mode: current, app: PRETTY[p] || (p ? p[0].toUpperCase() + p.slice(1) : ''), title: (raw.title || '').slice(0, 80), playing, fs: !!raw.fs, vol: typeof raw.vol === 'number' && raw.vol >= 0 ? Math.round(raw.vol * 100) : null, mute: !!raw.mute };
  const s = JSON.stringify(msg);
  if (s !== lastSent) { lastSent = s; broadcast(msg); }
}
function startCtx() {
  if (ctxProc || NO_CONTROL) return;
  const proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'context.ps1')], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  ctxProc = proc; ctxBuf = '';
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', d => {
    ctxBuf += d;
    let i;
    while ((i = ctxBuf.indexOf('\n')) >= 0) {
      const line = ctxBuf.slice(0, i).trim(); ctxBuf = ctxBuf.slice(i + 1);
      if (line.startsWith('{')) { try { onCtx(JSON.parse(line)); } catch {} }
    }
  });
  proc.on('exit', () => { if (ctxProc === proc) { ctxProc = null; if (wss.clients.size) setTimeout(startCtx, 1000); } });
}
function stopCtx() { if (ctxProc) { const p = ctxProc; ctxProc = null; p.kill(); } current = null; cand = null; lastSent = ''; }

const KEYS = {
  backspace: 0x08, tab: 0x09, enter: 0x0D, shift: 0x10, ctrl: 0x11, alt: 0x12, esc: 0x1B, space: 0x20,
  pgup: 0x21, pgdn: 0x22, end: 0x23, home: 0x24, left: 0x25, up: 0x26, right: 0x27, down: 0x28,
  printscreen: 0x2C, delete: 0x2E, win: 0x5B, volmute: 0xAD, voldown: 0xAE, volup: 0xAF,
  next: 0xB0, prev: 0xB1, stop: 0xB2, playpause: 0xB3, plus: 0xBB, minus: 0xBD,
};
for (let i = 0; i < 26; i++) KEYS[String.fromCharCode(97 + i)] = 0x41 + i;
for (let i = 0; i < 10; i++) KEYS[String(i)] = 0x30 + i;
for (let i = 1; i <= 12; i++) KEYS['f' + i] = 0x6F + i;

const num = (v, lim) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0; };

let paused = false;   // o dono do PC pode pausar o controle de dentro do painel
// botões do mouse que cada celular está segurando: soltos se ele cair ou se o PC pausar
function soltar(ws) {
  for (const b of ws.held) send(`BU ${b}`);
  ws.held.clear();
}
function handle(m, held) {
  if (paused) return;
  switch (m.t) {
    case 'm': { const x = num(m.x, 600), y = num(m.y, 600); if (x || y) send(`M ${x} ${y}`); break; }
    case 'b': {
      const b = ['l', 'r', 'm'].includes(m.b) ? m.b : null; if (!b) break;
      if (m.a === 'd') { held.add(b); send(`BD ${b}`); return; }
      held.delete(b);
      if (m.a === 'u') send(`BU ${b}`);
      else if (m.a === 'dbl') { send(`BD ${b}`); send(`BU ${b}`); send(`BD ${b}`); send(`BU ${b}`); }
      else { send(`BD ${b}`); send(`BU ${b}`); }
      break;
    }
    case 's': { const y = num(m.y, 2400), x = num(m.x, 2400); if (y) send(`W ${y}`); if (x) send(`HW ${x}`); break; }
    case 'k': { const v = KEYS[m.k]; if (v) send(`K ${v}`); break; }
    case 'c': {
      if (!Array.isArray(m.keys) || m.keys.length > 5) break;
      const vks = m.keys.map(k => KEYS[k]);
      if (vks.every(Boolean)) send(`C ${vks.join(',')}`);
      break;
    }
    case 'bs': { const n = Math.max(0, Math.min(200, Math.round(Number(m.n)) || 0)); for (let i = 0; i < n; i++) send(`K ${KEYS.backspace}`); break; }
    case 'pw': {
      // energia: bloquear, suspender, desligar em 60 s (da para cancelar) e cancelar
      const CMDS = {
        lock: ['rundll32.exe', ['user32.dll,LockWorkStation']],
        sleep: ['rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']],
        off: ['shutdown.exe', ['/s', '/t', '60', '/c', 'Desligando pelo Controle pelo Celular. Cancele no celular ou com shutdown /a.']],
        cancel: ['shutdown.exe', ['/a']],
      };
      const c = CMDS[m.a]; if (!c) break;
      if (NO_CONTROL) { sent.push(`PW ${m.a}`); break; }
      spawn(c[0], c[1], { windowsHide: true, stdio: 'ignore', detached: true }).on('error', () => {}).unref();
      break;
    }
    case 'txt': {
      if (typeof m.s !== 'string') break;
      const s = m.s.slice(0, 2000);
      if (s) send('T ' + Buffer.from(s, 'utf8').toString('base64'));
      break;
    }
  }
}

// ---------- pareamento: QR de uso único que renova sozinho ----------
const codes = new Map();            // código -> expira em
let lastPaired = null;              // { id, name, at } (o painel usa para comemorar)
const fails = new Map();            // ip -> { n, until } (limite de tentativas erradas)
function newCode() {
  const now = Date.now();
  for (const [c, exp] of codes) { if (exp <= now) codes.delete(c); else codes.set(c, Math.min(exp, now + PAIR_GRACE)); }
  const code = crypto.randomBytes(9).toString('base64url');
  codes.set(code, now + PAIR_TTL);
  return code;
}
function currentCode(force = false) {
  const now = Date.now();
  let best = null;
  for (const [c, exp] of codes) { if (exp > now + PAIR_GRACE && (!best || exp > best[1])) best = [c, exp]; }
  if (force || !best) { const c = newCode(); return { code: c, exp: codes.get(c) }; }
  return { code: best[0], exp: best[1] };
}
const clientIp = req => req.socket.remoteAddress || '?';
function tooMany(ip) { const f = fails.get(ip); return !!f && f.until > Date.now() && f.n >= 8; }
function failed(ip) { const f = fails.get(ip) || { n: 0, until: 0 }; if (f.until && f.until < Date.now()) f.n = 0; f.n++; f.until = Date.now() + 5 * 60_000; fails.set(ip, f); }
const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) || 'Celular';

function claim(code, name) {
  const exp = codes.get(code);
  if (!exp || exp < Date.now()) return null;
  codes.delete(code);                                   // uso único
  const key = crypto.randomBytes(24).toString('base64url');
  const dev = { id: crypto.randomBytes(4).toString('hex'), name: cleanName(name), hash: hashKey(key), created: Date.now(), lastSeen: Date.now() };
  config.devices.push(dev); saveConfig();
  lastPaired = { id: dev.id, name: dev.name, at: Date.now() };
  return { key, id: dev.id };
}
const deviceByKey = k => { if (!k) return null; const h = hashKey(k); return config.devices.find(d => { try { return crypto.timingSafeEqual(Buffer.from(d.hash), Buffer.from(h)); } catch { return false; } }) || null; };
const onlineIds = () => new Set([...wss.clients].filter(c => c.readyState === 1 && c.dev).map(c => c.dev.id));

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
function readBody(req, limit = 2048) {
  return new Promise((ok, bad) => {
    let size = 0; const chunks = [];
    req.on('data', d => { size += d.length; if (size > limit) { bad(new Error('grande')); req.destroy(); } else chunks.push(d); });
    req.on('end', () => { try { ok(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { bad(e); } });
    req.on('error', bad);
  });
}
function serveStatic(root, rel, res) {
  const file = path.normalize(path.join(root, rel === '/' ? '/index.html' : decodeURIComponent(rel)));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}
const pairUrl = (address, code) => `https://${address}:${HTTPS_PORT}/?p=${code}`;

// celular (HTTPS, rede local)
async function onPhoneRequest(req, res) {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/claim' && req.method === 'POST') {
      const ip = clientIp(req);
      if (tooMany(ip)) return json(res, 429, { error: 'muitas tentativas' });
      const b = await readBody(req);
      const r = claim(String(b.code || ''), b.name);
      if (!r) { failed(ip); return json(res, 410, { error: 'expirado' }); }
      return json(res, 200, r);
    }
    if (url.pathname === '/api/check') {
      const d = deviceByKey(url.searchParams.get('k'));
      return json(res, d ? 200 : 401, { ok: !!d });
    }
    return serveStatic(PUBLIC, url.pathname, res);
  } catch { if (!res.headersSent) json(res, 400, { error: 'pedido inválido' }); }
}

// PC (só 127.0.0.1): painel e controle. Confere Host/Origin para nenhuma página da internet conseguir mandar comandos.
const localHost = new Set([`127.0.0.1:${CONTROL_PORT}`, `localhost:${CONTROL_PORT}`]);
async function onControlRequest(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!localHost.has(String(req.headers.host))) { res.writeHead(403); return res.end(); }
  const origin = req.headers.origin;
  if (origin && ![`http://127.0.0.1:${CONTROL_PORT}`, `http://localhost:${CONTROL_PORT}`].includes(origin)) { res.writeHead(403); return res.end(); }
  try {
    if (url.pathname === '/api/debug/sent' && NO_CONTROL) return json(res, 200, { sent });
    if (url.pathname === '/api/status') {
      const have = url.searchParams.get('have');
      const { code, exp } = currentCode();
      const on = onlineIds();
      const nets = await Promise.all((addrs.length ? addrs : [{ address: 'localhost', name: 'localhost' }]).map(async a => {
        const u = pairUrl(a.address, code);
        return { name: a.name, address: a.address, url: u, svg: have === code ? undefined : await QRCode.toString(u, { type: 'svg', margin: 1, width: 300 }) };
      }));
      return json(res, 200, {
        code, exp, now: Date.now(), ttl: PAIR_TTL, grace: PAIR_GRACE, nets, paused, lastPaired,
        online: on.size, devices: config.devices.map(d => ({ id: d.id, name: d.name, created: d.created, lastSeen: d.lastSeen, online: on.has(d.id) })),
      });
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (url.pathname === '/api/renew') { const c = currentCode(true); return json(res, 200, { code: c.code, exp: c.exp }); }
      if (url.pathname === '/api/pause') { paused = !!b.on; if (paused) for (const c of wss.clients) if (c.held) soltar(c); broadcast({ t: 'paused', on: paused }); return json(res, 200, { paused }); }
      if (url.pathname === '/api/revoke') {
        const i = config.devices.findIndex(d => d.id === b.id);
        if (i < 0) return json(res, 404, { error: 'não achei' });
        const [d] = config.devices.splice(i, 1); saveConfig();
        for (const c of wss.clients) if (c.dev && c.dev.id === d.id) c.close(4001, 'revogado');
        return json(res, 200, { ok: true });
      }
      if (url.pathname === '/api/rename') {
        const d = config.devices.find(x => x.id === b.id); if (!d) return json(res, 404, { error: 'não achei' });
        d.name = cleanName(b.name); saveConfig(); return json(res, 200, { ok: true });
      }
      return json(res, 404, { error: 'rota' });
    }
    return serveStatic(PANEL, url.pathname, res);
  } catch { if (!res.headersSent) json(res, 400, { error: 'pedido inválido' }); }
}

// ---------- main ----------
startHelper();
const tls = await getCert();
const server = process.env.REMOTE_INSECURE === '1' ? http.createServer(onPhoneRequest) : https.createServer(tls, onPhoneRequest);   // INSECURE: só para testar a interface no navegador
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://x');
  const dev = url.pathname === '/ws' ? deviceByKey(url.searchParams.get('k')) : null;
  if (!dev) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return socket.destroy(); }
  wss.handleUpgrade(req, socket, head, ws => { ws.dev = dev; wss.emit('connection', ws, req); });
});

wss.on('connection', ws => {
  console.log(`📱 ${ws.dev.name} conectado`);
  ws.dev.lastSeen = Date.now(); saveConfig();
  startCtx();
  ws.held = new Set();
  ws.send(JSON.stringify({ t: 'hello', name: ws.dev.name, paused }));
  if (lastSent) ws.send(lastSent);
  ws.on('message', data => { try { handle(JSON.parse(data), ws.held); } catch {} });
  ws.on('close', () => {
    soltar(ws);
    console.log(`📱 ${ws.dev.name} desconectado`);
    ws.dev.lastSeen = Date.now(); saveConfig();
    setTimeout(() => { if (!wss.clients.size) stopCtx(); }, 300);
  });
});

// porta ocupada = já está aberto (pela Central ou pelo atalho): não derruba com erro, só mostra o painel que já existe
let jaAvisou = false;
const portaOcupada = e => {
  if (jaAvisou) return; jaAvisou = true;
  if (e.code !== 'EADDRINUSE') { console.error(`Não consegui abrir a porta: ${e.message}`); process.exit(1); }
  console.log('O Controle Remoto já está aberto.');   // com --open, o painel que já existe é aberto pela linha do fim do arquivo
  setTimeout(() => process.exit(0), 500);
};
server.on('error', portaOcupada);
server.listen(HTTPS_PORT, process.env.REMOTE_HOST || '0.0.0.0');
http.createServer(onControlRequest).on('error', portaOcupada).listen(CONTROL_PORT, '127.0.0.1');
// a rede pode mudar com o programa aberto: reconfere o IP e refaz o certificado só se necessário
setInterval(async () => { const a = lanAddresses(await primaryIp()); if (a.map(x => x.address).join() !== addrs.map(x => x.address).join()) addrs = a; }, 30_000);

const first = currentCode();
console.log('\n  Controle remoto do PC\n');
console.log(`  Painel (QR que renova sozinho): http://127.0.0.1:${CONTROL_PORT}/`);
console.log(`  Aparelhos pareados: ${config.devices.length}`);
if (process.argv.includes('--open')) spawn('cmd', ['/c', 'start', '', `http://127.0.0.1:${CONTROL_PORT}/`], { stdio: 'ignore', windowsHide: true }).unref();
if (process.argv.includes('--print-qr')) console.log(await QRCode.toString(pairUrl((addrs[0] || { address: 'localhost' }).address, first.code), { type: 'terminal', small: true }));
