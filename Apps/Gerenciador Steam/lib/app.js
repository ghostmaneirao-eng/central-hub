// HTTP do Gerenciador Steam: pagina em /, API em /api/*. So escuta em 127.0.0.1.
// A chave e o token nunca saem daqui: nem na resposta, nem no log.
import fs from 'node:fs';
import path from 'node:path';
import { checklist, filtrar, FILTRO_PADRAO, juntar, juntarLocal, limparFiltro, mudarProgresso, sortear } from './biblioteca.js';
import * as botPadrao from './bot.js';
import { aplicarConfig, configPublica } from './config.js';
import * as steamPadrao from './steam.js';
import { traduzirGuia as traduzirPadrao } from './traduzir.js';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const CSP = [
  "default-src 'self'",
  // capas, icones de conquista e cartas vem das CDNs da Steam
  "img-src 'self' data: https://*.steamstatic.com https://steamcdn-a.akamaihd.net https://media.steampowered.com https://images.steamusercontent.com https://steamuserimages-a.akamaihd.net",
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

const appidDe = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 1e9 ? n : null;
};

const VALE_CONTAGEM_MS = 7 * 24 * 3600 * 1000;
/** Reconta o que nunca foi contado, o que foi jogado desde a contagem e o que tem mais de uma semana. */
export const precisaContar = (jogo, conta, agora = Date.now()) => !conta || conta.minutos !== jogo.minutos || agora - (conta.quando || 0) > VALE_CONTAGEM_MS;

export function createApp({ root, port, armazem, local = async () => ({ conta: null, instalados: new Set() }), steam = steamPadrao, bot = botPadrao, traduzir = traduzirPadrao, log = () => {}, encerrar = () => {}, fetchImpl = fetch, pausa = 250, pausaBot = 900, esperas429 = [30000, 60000, 120000] }) {
  const pub = path.join(root, 'public');
  let pc = { conta: null, instalados: new Set() };
  const lendoLocal = local()
    .then((x) => (pc = x))
    .catch((e) => log('Steam local: ' + e.message, 'warn'));
  let varredura = null; // { feitos, total, erros }
  let atualizando = false;
  let cartasCache = null; // { quando, dados }

  const cfg = () => armazem.config();
  const steamid = () => cfg().steamid || pc.conta?.steamid || null;
  function exigir({ chave = true } = {}) {
    const c = cfg();
    const id = steamid();
    if (chave && !c.chave) throw Object.assign(new Error('Coloque a sua chave da Steam em Configurar (ícone de engrenagem no rodapé).'), { status: 400 });
    if (!id) throw Object.assign(new Error('Não achei a sua conta: informe o SteamID64 em Configurar.'), { status: 400 });
    return { chave: c.chave, steamid: id, fetchImpl };
  }

  const biblioteca = () => armazem.ler('biblioteca.json', { jogos: [], atualizado: null, familia: null });
  const conquistasResumo = () => armazem.ler('conquistas.json', {});
  const roleta = () => ({ filtro: { ...FILTRO_PADRAO }, predefinicoes: [], ...armazem.ler('roleta.json', {}) });
  const progressoTodo = () => armazem.ler('progresso.json', {});

  function estado() {
    const b = biblioteca();
    const inst = pc.instalados || new Set();
    return {
      config: configPublica(cfg()),
      conta: { steamid: steamid(), nome: pc.conta?.nome || null, local: Boolean(pc.conta) },
      biblioteca: { ...b, jogos: b.jogos.map((j) => ({ ...j, instalado: inst.has(j.appid) })) },
      conquistas: conquistasResumo(),
      roleta: roleta(),
      varredura,
      atualizando,
    };
  }

  /** Conquistas de um jogo: Web API com a chave; sem chave ou se ela falhar, o bot (XML publico). */
  async function conquistasDe(appid, { resumo = false } = {}) {
    const base = exigir({ chave: false });
    if (base.chave) {
      try {
        return { ...(resumo ? await steam.resumoConquistas({ ...base, appid }) : await steam.conquistasDoJogo({ ...base, appid })), fonte: 'api' };
      } catch (e) {
        if (e.status === 429) throw e;
      }
    }
    const r = await bot.conquistasPublicas({ steamid: base.steamid, appid, fetchImpl });
    return { ...(resumo ? { total: r.total, feitas: r.feitas } : r), fonte: 'bot' };
  }

  async function atualizarBiblioteca() {
    const base = exigir({ chave: false });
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
      meus = await bot.bibliotecaLocal({ pasta: pc.pasta, steamid: base.steamid });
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
    if (fonte === 'api') jogos = juntar(meus, familia.jogos, new Set(), base.steamid);
    else ({ jogos, incerta } = juntarLocal(meus, familia.grupo ? familia.jogos : null, new Set(), base.steamid));
    armazem.gravar('biblioteca.json', { jogos, atualizado: Date.now(), fonte, erroApi, origemIncerta: incerta, familia: { grupo: familia.grupo ? String(familia.grupo) : null, jogos: familia.jogos.length, erro: familia.erro, ativa: Boolean(c.familia?.token) } });
  }

  /** O bot vasculha: conta as conquistas de cada jogo da biblioteca (devagar, com cache). */
  async function varrer({ tudo = true } = {}) {
    const usaApi = Boolean(exigir({ chave: false }).chave);
    const novos = {};
    const ja = conquistasResumo();
    const alvo = biblioteca().jogos.filter((j) => (tudo || j.minutos > 0) && precisaContar(j, ja[j.appid]))
      .sort((a, b) => (ja[a.appid]?.quando || 0) - (ja[b.appid]?.quando || 0)); // nunca contados primeiro
    varredura = { feitos: 0, total: alvo.length, erros: 0, fonte: usaApi ? 'api' : 'bot' };
    // relê o arquivo antes de gravar: o /api/jogo pode ter gravado uma contagem mais nova no meio
    const salvar = () => armazem.gravar('conquistas.json', { ...conquistasResumo(), ...novos });
    let limitado = 0;
    for (let i = 0; i < alvo.length; i++) {
      const j = alvo[i];
      try {
        const r = await conquistasDe(j.appid, { resumo: true });
        novos[j.appid] = { total: r.total, feitas: r.feitas, minutos: j.minutos, quando: Date.now() };
        limitado = 0;
      } catch (e) {
        if (e.status === 429 && limitado < esperas429.length) {
          salvar();
          const ms = esperas429[limitado++];
          varredura.esperando = Date.now() + ms;
          await new Promise((r) => setTimeout(r, ms));
          delete varredura.esperando;
          i--; // o mesmo jogo de novo
          continue;
        }
        varredura.erros++;
        if (e.status === 403 || e.status === 429) {
          varredura.parou = e.message;
          break;
        }
      }
      varredura.feitos++;
      if (varredura.feitos % 10 === 0) salvar();
      await new Promise((r) => setTimeout(r, usaApi ? pausa : pausaBot));
    }
    salvar();
    varredura = { ...varredura, fim: Date.now() };
  }

  async function api(req, res, rota, q) {
    const post = req.method === 'POST';
    if (req.method !== 'GET' && !postPermitido(req, port)) return json(res, 403, { erro: 'Pedido recusado.' });
    if (rota === '/api/estado' && !post) {
      await lendoLocal;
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
    if (rota === '/api/varrer' && post) {
      if (varredura && !varredura.fim) return json(res, 409, { erro: 'A contagem de conquistas já está rodando.' });
      const corpo = await lerCorpo(req);
      exigir({ chave: false });
      if (!biblioteca().jogos.length) return json(res, 400, { erro: 'Atualize a biblioteca antes (seta no rodapé).' });
      varrer({ tudo: corpo.tudo !== false }).catch((e) => {
        varredura = { ...(varredura || {}), fim: Date.now(), parou: e.message };
      });
      return json(res, 202, { ok: true });
    }
    if (rota === '/api/roleta' && post) {
      const corpo = await lerCorpo(req);
      const atual = roleta();
      const filtro = corpo.filtro ? limparFiltro(corpo.filtro) : atual.filtro;
      const predefinicoes = Array.isArray(corpo.predefinicoes) ? corpo.predefinicoes.slice(0, 30).map((p) => ({ nome: String(p?.nome || 'Sem nome').slice(0, 40), filtro: limparFiltro(p?.filtro) })) : atual.predefinicoes;
      armazem.gravar('roleta.json', { filtro, predefinicoes });
      if (!corpo.sortear) return json(res, 200, { roleta: { filtro, predefinicoes } });
      const inst = pc.instalados || new Set();
      const lista = filtrar(biblioteca().jogos.map((j) => ({ ...j, instalado: inst.has(j.appid) })), filtro, conquistasResumo());
      return json(res, 200, { roleta: { filtro, predefinicoes }, candidatos: lista.length, sorteado: sortear(lista), amostra: lista.slice(0, 60).map((j) => j.appid) });
    }
    if (rota === '/api/jogo' && !post) {
      const appid = appidDe(q.get('appid'));
      if (!appid) return json(res, 400, { erro: 'Jogo inválido.' });
      let conquistas = null;
      let erroConquistas = null;
      try {
        conquistas = await conquistasDe(appid);
        const cache = conquistasResumo();
        const minutos = biblioteca().jogos.find((x) => x.appid === appid)?.minutos;
        cache[appid] = { total: conquistas.total, feitas: conquistas.feitas, minutos, quando: Date.now() };
        armazem.gravar('conquistas.json', cache);
      } catch (e) {
        erroConquistas = e.message;
      }
      const salvo = progressoTodo()[appid] || { passos: [] };
      return json(res, 200, { appid, conquistas, erroConquistas, checklist: checklist(salvo, conquistas), guias: salvo.guias || [] });
    }
    if (rota === '/api/progresso' && post) {
      const corpo = await lerCorpo(req, 256 * 1024);
      const appid = appidDe(corpo.appid);
      if (!appid) return json(res, 400, { erro: 'Jogo inválido.' });
      const todo = progressoTodo();
      todo[appid] = mudarProgresso(todo[appid] || { passos: [] }, corpo.acao || {});
      if (corpo.acao?.tipo === 'importar' && corpo.acao.guia) todo[appid].guias = [...new Set([...(todo[appid].guias || []), String(corpo.acao.guia)])];
      armazem.gravar('progresso.json', todo);
      return json(res, 200, { passos: todo[appid].passos });
    }
    if (rota === '/api/cartas' && !post) {
      const base = exigir({ chave: false });
      if (!cartasCache || Date.now() - cartasCache.quando > 10 * 60000 || q.get('novo')) {
        const inv = await steam.inventario({ steamid: base.steamid, fetchImpl });
        let ins = null;
        if (cfg().chave) ins = await steam.insignias({ chave: cfg().chave, steamid: base.steamid, fetchImpl }).catch(() => null);
        cartasCache = { quando: Date.now(), dados: { jogos: steam.agruparCartas(inv), insignias: ins } };
      }
      return json(res, 200, cartasCache.dados);
    }
    if (rota === '/api/cartas/jogo' && !post) {
      const appid = appidDe(q.get('appid'));
      if (!appid) return json(res, 400, { erro: 'Jogo inválido.' });
      return json(res, 200, await steam.cartasDoJogo({ steamid: exigir({ chave: false }).steamid, appid, fetchImpl }));
    }
    if (rota === '/api/guias' && !post) {
      const appid = appidDe(q.get('appid'));
      if (!appid) return json(res, 400, { erro: 'Jogo inválido.' });
      const busca = String(q.get('q') || '').slice(0, 80);
      const chave = cfg().chave;
      if (chave) {
        try {
          return json(res, 200, { guias: await steam.buscarGuias({ chave, appid, busca, fetchImpl }), fonte: 'api' });
        } catch (e) {
          log('Guias pela API falharam, usando a página pública: ' + e.message, 'warn');
        }
      }
      return json(res, 200, { guias: await bot.guiasPublicos({ appid, busca, fetchImpl }), fonte: 'bot' });
    }
    if (rota === '/api/guia' && post) {
      const corpo = await lerCorpo(req);
      const id = String(corpo.id || '');
      if (!/^\d{1,20}$/.test(id)) return json(res, 400, { erro: 'Guia inválido.' });
      const nome = `guias/${id}.json`;
      let g = armazem.ler(nome, null);
      if (!g || corpo.novo) {
        const original = await steam.lerGuia({ id, fetchImpl });
        g = { id, original, traducao: null, erroTraducao: null, quando: Date.now() };
      }
      if (!g.traducao && corpo.traduzir !== false) {
        try {
          g.traducao = await traduzir(g.original, { fetchImpl });
          g.erroTraducao = null;
        } catch (e) {
          g.erroTraducao = e.message;
        }
      }
      armazem.gravar(nome, g);
      return json(res, 200, g);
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
      if (rota.startsWith('/api/')) return await api(req, res, rota, u.searchParams);
      return estatico(req, res, rota);
    } catch (e) {
      const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
      if (status >= 500) log('Erro: ' + e.message, 'error');
      if (!res.headersSent) json(res, status, { erro: e.message });
    }
  };
}
