// Gerencia o link público. Três modos:
//  - rápido (padrão): cloudflared cria https://xxxx.trycloudflare.com, endereço NOVO a cada vez que liga.
//  - Cloudflare fixo: com `tunnelToken` (túnel nomeado, conta + domínio seu) o endereço é sempre o mesmo (`publicUrl`).
//  - ngrok fixo: com `ngrokDomain` (domínio estático grátis da conta ngrok) o endereço é sempre https://<domínio>.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;

export function candidates(env = process.env, name = 'cloudflared') {
  const exe = name + '.exe';
  return [name,
    path.join(env.ProgramFiles || 'C:\\Program Files', name, exe),
    path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', name, exe),
    path.join(env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', exe),
    path.join(env.LOCALAPPDATA || '', 'Programs', name, exe),
  ];
}

/** Traduz a saída do cloudflared/ngrok em um motivo que dá para entender e agir. */
export function explain(text) {
  const t = String(text);
  if (/429|too many requests|rate.?limit/i.test(t)) return 'A Cloudflare limitou a criação de links temporários (muitas tentativas seguidas). Espere alguns minutos ou use o link fixo.';
  if (/ERR_NGROK_4018|authtoken|authentication failed/i.test(t)) return 'O ngrok recusou o Authtoken. Confira se copiou inteiro, sem espaços.';
  if (/ERR_NGROK_\d+/i.test(t)) return 'O ngrok recusou o pedido: ' + (t.match(/ERR_NGROK_\d+/i) || [''])[0] + '. Confira o domínio e a conta.';
  if (/no such host|dial tcp|i\/o timeout|network is unreachable|connection refused|tls handshake|failed to dial|no recent network activity/i.test(t)) return 'Sem acesso à Cloudflare/ngrok (internet, DNS, firewall ou VPN bloqueando). Veja o registro para o detalhe.';
  if (/unauthorized|invalid token|token/i.test(t)) return 'Token recusado. Confira o token no config.json.';
  return '';
}

export function createTunnel({
  port, log = () => {}, onChange = () => {}, spawnImpl = spawn, binaries, retryMs = 5000, maxRetryMs = 60_000,
  token = '', ngrokDomain = '', ngrokToken = '', publicUrl = '', stableAfterMs = 4000, protocol = 'http2',
}) {
  const mode = ngrokDomain ? 'ngrok' : token ? 'cloudflare-fixo' : 'rapido';
  const bins = binaries || candidates(process.env, mode === 'ngrok' ? 'ngrok' : 'cloudflared');
  const bin0 = mode === 'ngrok' ? 'ngrok' : 'cloudflared';
  const fixedUrl = mode === 'ngrok' ? `https://${String(ngrokDomain).replace(/^https?:\/\//, '').replace(/\/+$/, '')}` : mode === 'cloudflare-fixo' ? String(publicUrl || '').replace(/\/+$/, '') : '';
  const state = { status: 'off', url: '', error: '', mode, fixed: !!fixedUrl, tentativa: 0 };
  let child = null, wanted = false, retry = null, okTimer = null, fails = 0;
  const set = (patch) => { Object.assign(state, patch); onChange({ ...state }); };

  // cloudflared rápido: http2 (TCP) em vez de QUIC (UDP 7844), que muitas redes e roteadores bloqueiam e deixam caindo.
  const argsFor = () => mode === 'ngrok' ? ['http', `--url=${fixedUrl.replace('https://', '')}`, ...(ngrokToken ? [`--authtoken=${ngrokToken}`] : []), String(port)]
    : mode === 'cloudflare-fixo' ? ['tunnel', '--no-autoupdate', '--protocol', protocol, 'run', '--token', token]
      : ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate', '--protocol', protocol];

  function launch(list) {
    if (!list.length) { set({ status: 'missing', url: '', error: `${mode === 'ngrok' ? 'ngrok' : 'cloudflared'} não está instalado.` }); return; }
    const [bin, ...rest] = list;
    if (bin !== bin0 && !fs.existsSync(bin)) return launch(rest);
    let c;
    try { c = spawnImpl(bin, argsFor(), { windowsHide: true }); }
    catch { return launch(rest); }
    let spawned = false; const tail = [];
    c.once('spawn', () => { spawned = true; });
    c.once('error', e => { if (!spawned && e.code === 'ENOENT') launch(rest); else { set({ status: 'error', error: e.message }); } });
    const feed = buf => {
      const text = String(buf).replace(/--authtoken=\S+/g, '--authtoken=***');
      text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => { tail.push(l.replace(/--authtoken=\S+/g, '--authtoken=***').slice(0, 220)); if (tail.length > 14) tail.shift(); });
      if (mode === 'rapido') {
        const m = text.match(URL_RE);
        if (m && state.url !== m[0]) { fails = 0; set({ status: 'on', url: m[0], error: '', tentativa: 0 }); log(`Link público ativo: ${m[0]}`, 'ok'); }
      }
      const why = explain(text);
      if (why && mode !== 'rapido') set({ status: 'error', error: why });
      if (/\bERR\b|\bWRN\b|error|failed/i.test(text) && !text.match(URL_RE)) log(`${bin0}: ` + text.trim().split('\n').pop().slice(0, 200), 'warn');
    };
    c.stdout?.on('data', feed); c.stderr?.on('data', feed);
    c.once('exit', code => {
      clearTimeout(okTimer);
      if (child !== c) return;
      child = null;
      if (!wanted) return;
      fails++;
      const wait = Math.min(maxRetryMs, retryMs * 2 ** Math.min(fails - 1, 5));    // espera cada vez mais, para não martelar o servidor
      const why = explain(tail.join('\n')) || `O túnel caiu (código ${code}).`;
      set({ status: 'error', url: '', error: `${why} Nova tentativa em ${Math.round(wait / 1000)} s.`, tentativa: fails });
      log(`${bin0} saiu (código ${code}), tentativa ${fails}. Últimas linhas: ` + tail.slice(-6).join(' | ').slice(0, 600), 'warn');
      retry = setTimeout(() => wanted && start(), wait);
    });
    child = c;
    // modos fixos: o endereço já é conhecido; considera "ativo" se o processo continua vivo depois de alguns segundos
    if (fixedUrl) okTimer = setTimeout(() => { if (child === c && state.status !== 'error') { fails = 0; set({ status: 'on', url: fixedUrl, error: '', tentativa: 0 }); log(`Link público fixo ativo: ${fixedUrl}`, 'ok'); } }, stableAfterMs);
  }

  function start() {
    wanted = true; clearTimeout(retry);
    if (child) return;
    set({ status: 'starting', url: '', error: '' });
    launch(bins);
  }
  function stop() {
    wanted = false; clearTimeout(retry); clearTimeout(okTimer); fails = 0;
    const c = child; child = null;
    if (c) c.kill();
    set({ status: 'off', url: '', error: '', tentativa: 0 });
  }
  function install() {
    if (state.status === 'installing') return;
    set({ status: 'installing', error: '' });
    const id = mode === 'ngrok' ? 'Ngrok.Ngrok' : 'Cloudflare.cloudflared';
    log(`Instalando ${bin0} pelo winget…`);
    const w = spawnImpl('winget', ['install', '--id', id, '-e', '--accept-source-agreements', '--accept-package-agreements'], { windowsHide: true });
    const pipe = b => String(b).split(/\r?\n/).map(s => s.replace(/[\u2500-\u259f\|\/-]{2,}/g, '').trim()).filter(s => s.length > 3).forEach(s => log('winget: ' + s));
    w.stdout?.on('data', pipe); w.stderr?.on('data', pipe);
    w.once('error', e => set({ status: 'missing', error: 'winget indisponível: ' + e.message }));
    w.once('exit', code => {
      if (code === 0) { log(`${bin0} instalado.`, 'ok'); start(); }
      else { set({ status: 'missing', error: `A instalação falhou (código ${code}). Instale o ${bin0} manualmente.` }); log(state.error, 'error'); }
    });
  }
  return { state, start, stop, install, get wanted() { return wanted; } };
}
