// HTTP do Gerenciador Steam: pagina em /, API em /api/*. So escuta em 127.0.0.1.
// A chave e o token nunca saem daqui: nem na resposta, nem no log.
import fs from 'node:fs';
import path from 'node:path';
import { amostrar, filtrar, juntar, juntarLocal, limparFiltro, sortear } from './biblioteca.js';
import * as botPadrao from './bot.js';
import { aplicarConfig, configPublica } from './config.js';
import * as instaladorPadrao from './instalar.js';
import * as steamPadrao from './steam.js';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const CSP = [
  "default-src 'self'",
  // as capas vem das CDNs da Steam
  "img-src 'self' data: https://*.steamstatic.com https://steamcdn-a.akamaihd.net",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'self' http://tauri.localhost https://tauri.localhost tauri://localhost",
].join('; ');

function cabecalhos(res, extra = {}) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
}
const json = (res, status, obj) => {
  cabecalhos(res, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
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
        reject(Object.assign(new Error('Pedido grande demais.'), { status: 413 }));
        req.destroy();
      } else partes.push(c);
    });
    req.on('end', () => {
      try {
        resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

/** POST so de quem esta neste PC: a Central (sem Origin) ou a propria pagina (mesma origem + X-GS). */
export function postPermitido(req, port) {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return req.headers['x-gs'] === '1' && [`http://127.0.0.1:${port}`, `http://localhost:${port}`].includes(origin);
}

export function createApp({ root, port, armazem, local = async () => ({ conta: null, instalados: new Set() }), steam = steamPadrao, bot = botPadrao, instalador = instaladorPadrao, log = () => {}, encerrar = () => {}, fetchImpl = fetch }) {
  const pub = path.join(root, 'public');
  let pc = { conta: null, instalados: new Set() };
  const lendoLocal = local()
    .then((x) => (pc = x))
    .catch((e) => log('Steam local: ' + e.message, 'warn'));
  let atualizando = false;

  const cfg = () => armazem.config();
  const steamid = () => cfg().steamid || pc.conta?.steamid || null;
  function exigir() {
    const c = cfg();
    const id = steamid();
    if (!id) throw Object.assign(new Error('Não achei a sua conta: informe o SteamID64 em Configurar.'), { status: 400 });
    return { chave: c.chave, steamid: id, fetchImpl };
  }

  const biblioteca = () => armazem.ler('biblioteca.json', { jogos: [], atualizado: null, familia: null });
  // nomes de jogos ja vistos: a Steam poda o appinfo.vdf e o jogo sumiria da roleta (comecam pela biblioteca salva)
  function conhecidos() {
    const salvo = armazem.ler('conhecidos.json', null);
    if (salvo) return new Map(Object.entries(salvo).map(([k, v]) => [Number(k), v]));
    return new Map(biblioteca().jogos.map((j) => [j.appid, { nome: j.nome, tipo: 'game' }]));
  }
  function guardarConhecidos(mapa) {
    if (mapa?.size) armazem.gravar('conhecidos.json', Object.fromEntries(mapa));
  }
  // limpa ao ler: um roleta.json antigo (ou editado a mao) nao quebra a pagina
  const roleta = () => ({ filtro: limparFiltro(armazem.ler('roleta.json', {}).filtro || {}) });
  function estado() {
    const b = biblioteca();
    const inst = pc.instalados || new Set();
    return {
      config: configPublica(cfg()),
      conta: { steamid: steamid(), nome: pc.conta?.nome || null, local: Boolean(pc.conta) },
      biblioteca: { ...b, jogos: b.jogos.map((j) => ({ ...j, instalado: inst.has(j.appid) })) },
      roleta: roleta(),
      atualizando,
    };
  }

  async function atualizarBiblioteca() {
    // rele a Steam deste PC: conta e instalados podem ter mudado desde que o app abriu
    pc = await local().catch(() => pc);
    const base = exigir();
    let meus = null;
    let fonte = 'api';
    let erroApi = null;
    if (base.chave) {
      try {
        meus = await steam.meusJogos(base);
      } catch (e) {
        erroApi = e.message;
        log('Web API falhou, usando o bot local: ' + e.message, 'warn');
      }
    }
    if (!meus) {
      fonte = 'bot';
      meus = await bot.bibliotecaLocal({ pasta: pc.pasta, steamid: base.steamid, conhecidos: conhecidos(), fetchImpl });
      guardarConhecidos(meus.conhecidos);
    }
    let familia = { grupo: null, jogos: [], erro: null };
    const c = cfg();
    if (c.familia?.token) {
      if (c.familia.expira && c.familia.expira * 1000 < Date.now()) familia.erro = 'O token da Família Steam venceu: cole um novo em Configurar.';
      else {
        try {
          familia = { ...(await steam.jogosDaFamilia({ token: c.familia.token, steamid: base.steamid, fetchImpl })), erro: null };
        } catch (e) {
          familia.erro = `Família Steam: ${e.message}`;
          log(familia.erro, 'warn');
        }
      }
    }
    let jogos;
    let incerta = false;
    let soLocais = 0;
    if (fonte === 'api') {
      const locais = familia.grupo ? [] : await bot.bibliotecaLocal({ pasta: pc.pasta, steamid: base.steamid, conhecidos: conhecidos(), fetchImpl }).catch(() => []);
      guardarConhecidos(locais.conhecidos);
      jogos = juntar(meus, familia.jogos, new Set(), base.steamid, locais);
      const meusIds = new Set(meus.map((j) => j.appid));
      soLocais = locais.filter((j) => !meusIds.has(j.appid)).length;
    } else ({ jogos, incerta } = juntarLocal(meus, familia.grupo ? familia.jogos : null, new Set(), base.steamid));
    // foto e nome de quem empresta cada jogo da Familia (falhar aqui so tira as bolinhas)
    const donos = [...new Set(jogos.filter((j) => j.origem === 'familia').flatMap((j) => j.donos || []))];
    let perfis = biblioteca().perfis || {};
    if (donos.length && steam.perfis) perfis = await steam.perfis({ chave: base.chave, token: c.familia?.token, steamids: donos, fetchImpl }).catch((e) => { log('Perfis da Família: ' + e.message, 'warn'); return perfis; });
    armazem.gravar('biblioteca.json', { perfis, jogos, atualizado: Date.now(), fonte, erroApi, soLocais, origemIncerta: incerta, familia: { grupo: familia.grupo ? String(familia.grupo) : null, jogos: familia.jogos.length, erro: familia.erro, ativa: Boolean(c.familia?.token) } });
  }

  async function api(req, res, rota) {
    const post = req.method === 'POST';
    if (req.method !== 'GET' && !postPermitido(req, port)) return json(res, 403, { erro: 'Pedido recusado.' });
    if (rota === '/api/estado' && !post) {
      await lendoLocal;
      pc = await local().catch(() => pc); // instalados de agora: um jogo pode ter acabado de baixar
      return json(res, 200, estado());
    }
    if (rota === '/api/config' && post) {
      const r = aplicarConfig(cfg(), await lerCorpo(req));
      if (r.erro) return json(res, 400, { erro: r.erro });
      armazem.salvarConfig(r.config);
      return json(res, 200, estado());
    }
    if (rota === '/api/biblioteca' && post) {
      if (atualizando) return json(res, 409, { erro: 'Já estou atualizando.' });
      atualizando = true;
      try {
        await atualizarBiblioteca();
      } finally {
        atualizando = false;
      }
      return json(res, 200, estado());
    }
    if (rota === '/api/roleta' && post) {
      const corpo = await lerCorpo(req);
      const filtro = corpo.filtro ? limparFiltro(corpo.filtro) : roleta().filtro;
      armazem.gravar('roleta.json', { filtro });
      if (!corpo.sortear) return json(res, 200, { roleta: { filtro } });
      pc = await local().catch(() => pc);
      const inst = pc.instalados || new Set();
      const lista = filtrar(biblioteca().jogos.map((j) => ({ ...j, instalado: inst.has(j.appid) })), filtro);
      const sorteado = sortear(lista, Math.random, filtro.peso);
      return json(res, 200, { roleta: { filtro }, candidatos: lista.length, sorteado: sorteado && { ...sorteado }, amostra: amostrar(lista, 60).map((j) => j.appid) });
    }
    if (rota === '/api/bibliotecas' && !post) {
      await lendoLocal;
      return json(res, 200, { bibliotecas: instalador.bibliotecas(pc.pasta) });
    }
    if (rota.startsWith('/api/download/') && !post) {
      await lendoLocal;
      const appid = Number(rota.slice('/api/download/'.length));
      if (!Number.isInteger(appid) || appid <= 0) return json(res, 400, { erro: 'Jogo inválido.' });
      return json(res, 200, instalador.progresso(pc.pasta, appid));
    }
    if (rota === '/api/jogos-ssd' && post) {
      await lendoLocal;
      const { biblioteca: b } = await lerCorpo(req);
      const lib = instalador.bibliotecas(pc.pasta).find((l) => l.caminho.toLowerCase() === String(b || '').toLowerCase());
      if (!lib) return json(res, 404, { erro: 'Essa biblioteca não existe neste PC.' });
      return json(res, 200, { jogos: instalador.jogosDaBiblioteca(lib.caminho) });
    }
    if (rota === '/api/desinstalar' && post) {
      await lendoLocal;
      const appid = Number((await lerCorpo(req)).appid);
      if (!(pc.instalados || new Set()).has(appid)) return json(res, 404, { erro: 'Esse jogo não está instalado.' });
      const r = instalador.desinstalar(appid);
      if (r.erro) return json(res, 400, r);
      log(`Desinstalar ${appid} pedido à Steam`);
      return json(res, 200, r);
    }
    if (rota === '/api/instalar' && post) {
      await lendoLocal;
      const corpo = await lerCorpo(req);
      const appid = Number(corpo.appid);
      const jogo = biblioteca().jogos.find((j) => j.appid === appid);
      if (!jogo) return json(res, 404, { erro: 'Esse jogo não está na sua biblioteca.' });
      const r = await instalador.instalar({ pastaSteam: pc.pasta, appid, nome: jogo.nome, biblioteca: corpo.biblioteca, fecharSteam: corpo.fecharSteam === true });
      if (r.erro) return json(res, 400, r);
      if (r.ok) log(`Instalando ${appid} em ${r.biblioteca || 'biblioteca existente'}`);
      return json(res, 200, r);
    }
    if (rota === '/api/admin/shutdown' && post) {
      json(res, 200, { ok: true });
      return setTimeout(encerrar, 50);
    }
    return json(res, 404, { erro: 'Rota não existe.' });
  }

  function estatico(req, res, rota) {
    const nome = rota === '/' ? 'index.html' : rota.slice(1);
    const arq = path.normalize(path.join(pub, nome));
    if (!arq.startsWith(pub + path.sep) || !fs.existsSync(arq) || !fs.statSync(arq).isFile()) {
      cabecalhos(res);
      res.writeHead(404);
      return res.end('Não encontrado');
    }
    cabecalhos(res, { 'Content-Type': MIME[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.writeHead(200);
    fs.createReadStream(arq).pipe(res);
  }

  return async (req, res) => {
    // so atende quem chama este PC pelo nome local (barra DNS rebinding)
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host || '')) return json(res, 403, { erro: 'Pedido recusado.' });
    let u;
    try {
      u = new URL(req.url, 'http://x');
      decodeURIComponent(u.pathname);
    } catch {
      return json(res, 400, { erro: 'Endereço inválido.' });
    }
    const rota = decodeURIComponent(u.pathname);
    try {
      if (rota.startsWith('/api/')) return await api(req, res, rota);
      return estatico(req, res, rota);
    } catch (e) {
      const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
      if (status >= 500) log('Erro: ' + e.message, 'error');
      if (!res.headersSent) json(res, status, { erro: e.message });
    }
  };
}
