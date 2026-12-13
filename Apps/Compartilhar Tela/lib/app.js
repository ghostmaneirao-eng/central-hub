// HTTP: paginas (espectador em / e /CODIGO, painel em /host so neste PC), /api/*, cabecalhos de seguranca.
// "Neste PC" = conexao de loopback SEM cabecalho de proxy: o tunel (cloudflared/ngrok) tambem chega por
// 127.0.0.1, mas sempre com X-Forwarded-For / CF-Connecting-IP. Pelo tunel so se assiste.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';

const PROXY = ['x-forwarded-for', 'cf-connecting-ip', 'x-real-ip', 'forwarded', 'cf-ray', 'x-forwarded-host', 'ngrok-trace-id'];
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export const ehLocal = (req) => LOOPBACK.has(req.socket?.remoteAddress) && !PROXY.some((h) => h in req.headers);

/** IP de quem chamou (pelo tunel, o do cabecalho do proxy). */
export function ipReal(req) {
  // so o tunel (que chega por 127.0.0.1) pode dizer o IP de quem chamou; conexao direta nao se disfarca
  const doTunel = LOOPBACK.has(req.socket?.remoteAddress);
  const h = doTunel && (req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim());
  return (h || req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
}

/**
 * POST de administracao: so neste PC. De navegador (tem Origin) exige `X-CT: 1` e a mesma origem
 * (bloqueia pagina de outro site); sem Origin e um programa local (a Central parando o app).
 */
export function adminPermitido(req, port) {
  if (!ehLocal(req)) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  const ok = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
  return req.headers['x-ct'] === '1' && ok.includes(origin);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

/** Fotos e banners dos amigos vem do ponto de encontro: so essa origem entra no img-src (lida do estado.json). */
let nuvemOrigem = '';
export function definirNuvem(url) {
  try {
    nuvemOrigem = url ? new URL(url).origin : '';
  } catch {
    nuvemOrigem = '';
  }
}
const csp = () => CSP.replace("img-src 'self' data: blob:", `img-src 'self' data: blob:${nuvemOrigem ? ' ' + nuvemOrigem : ''}`);

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self' ws: wss:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  // a Central mostra o painel num iframe
  "frame-ancestors 'self' http://tauri.localhost https://tauri.localhost tauri://localhost",
].join('; ');

function cabecalhos(res, extra = {}) {
  res.setHeader('Content-Security-Policy', csp());
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'display-capture=(self), camera=(), microphone=(), geolocation=()');
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
}

const json = (res, status, obj) => {
  cabecalhos(res, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.writeHead(status);
  res.end(JSON.stringify(obj));
};

function lerCorpo(req, max = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const partes = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > max) {
        reject(new Error('corpo grande demais'));
        req.destroy();
      } else partes.push(c);
    });
    req.on('end', () => {
      const t = Buffer.concat(partes).toString('utf8');
      try {
        resolve(t ? JSON.parse(t) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

/** Enderecos da rede local (para o QR quando nao ha link publico). */
export function enderecosLan(port) {
  const v = [];
  for (const lista of Object.values(os.networkInterfaces()))
    for (const a of lista || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) v.push(`http://${a.address}:${port}`);
  return v;
}

export function createApp({ root, config, log, signaling, tunnel, native, winlist, winaudio, hotkeys, amigos, reacoes, version, iceServers, encerrar, inicio = Date.now() }) {
  const pub = path.join(root, 'public');

  /** Muda quando algum arquivo do painel/espectador muda: as paginas recarregam sozinhas. */
  function buildId() {
    let m = 0;
    try {
      for (const f of fs.readdirSync(pub)) m = Math.max(m, fs.statSync(path.join(pub, f)).mtimeMs);
    } catch {
      /* sem public */
    }
    return Math.round(m).toString(36);
  }

  function arquivo(res, rel, req) {
    const alvo = path.resolve(pub, rel);
    if (!alvo.startsWith(pub + path.sep)) return nao(res);
    fs.stat(alvo, (e, st) => {
      if (e || !st.isFile()) return nao(res);
      cabecalhos(res, { 'Content-Type': MIME[path.extname(alvo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': st.size });
      res.writeHead(200);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(alvo).pipe(res);
    });
  }

  const nao = (res) => json(res, 404, { error: 'não encontrado' });
  const proibido = (res) => json(res, 403, { error: 'só neste computador' });

  /**
   * Captura pela placa entregue ao painel: o ffmpeg (gfxcapture + NVENC/AMF/QSV) gera H.264 e cada quadro sai como
   * [tipo u8][tamanho u32][dados]. Tipos: 0 = config (JSON {codec,w,h,encoder}), 1 = quadro-chave, 2 = quadro, 3 = fim (JSON {motivo}).
   * Uma captura por vez; fechar a conexao para o ffmpeg. Painel atrasado: pula quadros ate o proximo quadro-chave.
   */
  async function fluxoNativo(req, res, q) {
    if (!native) return json(res, 503, { error: 'captura pela placa indisponível' });
    const bloco = (tipo, dados) => {
      const cab = Buffer.alloc(5);
      cab[0] = tipo;
      cab.writeUInt32BE(dados.length, 1);
      return Buffer.concat([cab, dados]);
    };
    let fim = false;
    let pulando = false;
    let captura;
    const encerrar = (motivo) => {
      if (fim) return;
      fim = true;
      if (!res.writableEnded) res.end(bloco(3, Buffer.from(JSON.stringify({ motivo }))));
    };
    req.on('close', () => {
      fim = true;
      captura?.stop();
    });
    try {
      cabecalhos(res, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      captura = await native.start({
        hwnd: q.get('hwnd') ?? undefined,
        monitor: q.get('monitor') ?? undefined,
        w: q.get('w'),
        h: q.get('h'),
        fps: q.get('fps'),
        kbps: q.get('kbps'),
        onConfig: (c) => {
          if (!res.headersSent) res.writeHead(200);
          res.write(bloco(0, Buffer.from(JSON.stringify(c))));
        },
        onFrame: ({ key, data }) => {
          if (fim) return;
          if (res.writableLength > 8 * 1024 * 1024 && !key) {
            pulando = true; // o painel nao esta dando conta: espera o proximo quadro-chave
            return;
          }
          if (pulando && !key) return;
          pulando = false;
          res.write(bloco(key ? 1 : 2, data));
        },
        onEnd: (motivo) => encerrar(motivo),
      });
    } catch (e) {
      if (!res.headersSent) return json(res, 503, { error: e.message });
      return encerrar(e.message);
    }
    if (fim) captura.stop(); // o painel desistiu enquanto o ffmpeg abria
  }

  const publicUrl = () => (tunnel?.state.status === 'on' && tunnel.state.url) || config.publicUrl || '';

  function status() {
    return {
      version,
      buildId: buildId(),
      uptimeS: Math.round((Date.now() - inicio) / 1000),
      port: config.port,
      publicUrl: publicUrl(),
      lan: enderecosLan(config.port),
      tunnel: tunnel ? { ...tunnel.state } : { status: 'off' },
      tunnelWanted: !!tunnel?.wanted,
      native: native ? { ...native.state } : { status: 'unsupported' },
      windows: winlist ? { ...winlist.state } : { status: 'unsupported' },
      limits: { maxViewers: config.maxViewers, uploadKbps: config.uploadKbps },
      turn: !!config.turn,
      sfu: !!config.sfu,
      ...signaling.stats(),
    };
  }

  return async function handler(req, res) {
    let url, p;
    try {
      url = new URL(req.url, 'http://x');
      p = decodeURIComponent(url.pathname);
    } catch {
      return json(res, 400, { error: 'endereço inválido' });
    }
    const local = ehLocal(req);
    try {
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (p === '/' || /^\/[A-Za-z0-9-]{4,12}$/.test(p)) {
          if (p === '/host') return local ? arquivo(res, 'host.html', req) : proibido(res);
          return arquivo(res, 'index.html', req);
        }
        if (p === '/host.html') return local ? arquivo(res, 'host.html', req) : proibido(res);
        const fig = /^\/reacao\/([0-5])$/.exec(p);
        if (fig && reacoes) {
          const a = reacoes.arquivo(fig[1]);
          if (!a) return nao(res);
          cabecalhos(res, { 'Content-Type': a.tipo, 'Cache-Control': 'no-cache' });
          res.writeHead(200);
          return res.end(fs.readFileSync(a.caminho));
        }
        if (p === '/api/info') return json(res, 200, { name: 'Transmitir Tela', version, buildId: buildId() });
        if (p === '/api/ice') return json(res, 200, { iceServers });
        if (p.startsWith('/api/')) {
          if (!local) return proibido(res);
          if (p === '/api/status') return json(res, 200, status());
          if (p === '/api/qr') {
            const svg = await QRCode.toString(String(url.searchParams.get('text') || '').slice(0, 500), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
            cabecalhos(res, { 'Content-Type': MIME['.svg'], 'Cache-Control': 'no-store' });
            res.writeHead(200);
            return res.end(svg);
          }
          if (p === '/api/windows') {
            if (!winlist) return json(res, 200, { ok: false, error: 'não disponível', monitors: [], windows: [] });
            await winlist.prepare();
            return json(res, 200, await winlist.list());
          }
          if (p === '/api/native/stream') return fluxoNativo(req, res, url.searchParams);
          if (p === '/api/audio') return winaudio ? winaudio.servir(req, res, url.searchParams) : json(res, 503, { error: 'som indisponível' });
          if (p === '/api/hotkeys') return hotkeys ? hotkeys.servir(req, res) : json(res, 503, { error: 'atalhos indisponíveis' });
          if (p === '/api/native/thumb') {
            const buf = native ? await native.thumb({ hwnd: url.searchParams.get('hwnd'), monitor: url.searchParams.get('monitor') ?? undefined }) : null;
            if (!buf) return nao(res);
            cabecalhos(res, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
            res.writeHead(200);
            return res.end(buf);
          }
          if (p === '/api/reacoes') return json(res, 200, { total: reacoes ? reacoes.contar() : 0 });
          if (p === '/api/amigos') return json(res, 200, amigos ? await amigos.situacao() : { configurado: false });
          if (p === '/api/admin/log') return json(res, 200, { eventos: log.recentes(Math.min(300, +url.searchParams.get('n') || 300)) });
          if (p === '/api/admin/diag') return json(res, 200, { linhas: log.diagRecente(Math.min(1000, +url.searchParams.get('n') || 100)) });
          return nao(res);
        }
        // estaticos do painel/espectador (sem pastas)
        if (/^\/[\w.-]+\.(js|css|svg|png|webp|ico|woff2|wasm|html)$/.test(p) && p !== '/host.html') return arquivo(res, p.slice(1), req);
        return nao(res);
      }
      if (req.method === 'POST') {
        if (p === '/api/diag') {
          if (!local) return proibido(res);
          log.diag(await lerCorpo(req));
          return json(res, 200, { ok: true });
        }
        if (!p.startsWith('/api/admin/')) return nao(res);
        if (!adminPermitido(req, config.port)) return proibido(res);
        if (p === '/api/admin/shutdown') {
          json(res, 200, { ok: true });
          log('Parada pedida: avisando quem está na sala e encerrando.', 'warn');
          setImmediate(() => encerrar('server-stopped'));
          return;
        }
        if (p === '/api/admin/amigos') {
          if (!amigos) return json(res, 503, { error: 'indisponível' });
          try {
            return json(res, 200, await amigos.acao(await lerCorpo(req, 4_500_000))); // imagem/GIF ate ~3 MB em base64
          } catch (e) {
            return json(res, e.status && e.status < 600 ? e.status : 502, { error: e.message });
          }
        }
        if (p === '/api/admin/reacoes') {
          if (!reacoes) return json(res, 503, { error: 'indisponível' });
          try {
            const m = await lerCorpo(req, 500_000);
            return json(res, 200, { total: m.apagar != null ? reacoes.apagar(+m.apagar) : reacoes.salvar(m.dados) });
          } catch (e) {
            return json(res, e.status || 400, { error: e.message });
          }
        }
        if (p === '/api/admin/tunnel') {
          const { acao } = await lerCorpo(req);
          if (!tunnel) return json(res, 400, { error: 'sem túnel' });
          if (acao === 'ligar') tunnel.start();
          else if (acao === 'desligar') tunnel.stop();
          else if (acao === 'instalar') tunnel.install();
          else return json(res, 400, { error: 'ação inválida' });
          return json(res, 200, { ok: true, tunnel: { ...tunnel.state } });
        }
        return nao(res);
      }
      res.writeHead(405);
      res.end();
    } catch (e) {
      log(`Erro em ${req.method} ${p}: ${e.message}`, 'error');
      if (!res.headersSent) json(res, 500, { error: 'erro interno' });
      else res.end();
    }
  };
}
