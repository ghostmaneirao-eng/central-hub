// HTTP do Analisador PC: pagina em /, API em /api/*. So escuta em 127.0.0.1.
import fs from 'node:fs';
import path from 'node:path';
import { analisar } from './analise.js';
import { comModelos, IDS_MODELO, receita } from './montagem.js';
import { atualizarCatalogo, linksDeBusca } from './precos.js';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const MAX_GLB = 60 * 1024 * 1024;
const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'self' http://tauri.localhost https://tauri.localhost tauri://localhost",
].join('; ');

export const PERFIL_PADRAO = { uso: 'equilibrado', orcamento: 2000, fonte: { nome: 'Rise Mode Zeus', watts: 1000, selo: 'Platinum', modular: true } };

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

function lerBinario(req, max, grandeDemais = `Modelo grande demais (máximo ${Math.round(max / 1048576)} MB).`) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const partes = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > max) {
        reject(new Error(grandeDemais));
        req.destroy();
      } else partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}

// JSON do pedido; vazio ou invalido vira {} (as rotas validam campo a campo).
async function lerCorpo(req, max = 64 * 1024) {
  const bruto = await lerBinario(req, max, 'Pedido grande demais.');
  try {
    return bruto.length ? JSON.parse(bruto.toString('utf8')) : {};
  } catch {
    return {};
  }
}

/** POST so de quem esta neste PC: a Central (sem Origin) ou a propria pagina (mesma origem + X-APC). */
export function postPermitido(req, port) {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return req.headers['x-apc'] === '1' && [`http://127.0.0.1:${port}`, `http://localhost:${port}`].includes(origin);
}

/** Dados do usuario (perfil e catalogo de precos) em dados/. */
export function createArmazem(pasta, catalogoBase) {
  const arq = (n) => path.join(pasta, n);
  const ler = (n, padrao) => {
    try {
      return JSON.parse(fs.readFileSync(arq(n), 'utf8'));
    } catch (e) {
      // arquivo ilegivel (nao o que so nao existe): guarda uma copia antes que o proximo gravar o substitua
      if (e.code !== 'ENOENT') try { fs.copyFileSync(arq(n), arq(n) + '.bak'); } catch {}
      return padrao;
    }
  };
  const gravar = (n, v) => {
    fs.mkdirSync(pasta, { recursive: true });
    fs.writeFileSync(arq(n) + '.tmp', JSON.stringify(v, null, 2));
    fs.renameSync(arq(n) + '.tmp', arq(n));
  };
  return {
    perfil: () => ({ ...PERFIL_PADRAO, ...ler('perfil.json', {}) }),
    salvarPerfil: (p) => gravar('perfil.json', p),
    // o catalogo do usuario so vale se for mais novo que o que vem com o app
    catalogo: () => {
      const meu = ler('catalogo.json', null);
      return meu && String(meu.atualizado) >= String(catalogoBase.atualizado) ? meu : catalogoBase;
    },
    salvarCatalogo: (c) => gravar('catalogo.json', c),
    testes: () => ler('testes.json', null),
    salvarTestes: (t) => gravar('testes.json', t),
    historicoTestes: () => ler('testes-historico.json', []),
    salvarHistoricoTestes: (h) => gravar('testes-historico.json', h.slice(-10)),
    pastaModelos: path.join(pasta, 'modelos'),
  };
}

export function limparPerfil(atual, corpo) {
  const p = { ...atual };
  if (['edicao', 'equilibrado', 'jogos'].includes(corpo.uso)) p.uso = corpo.uso;
  const orc = Number(corpo.orcamento);
  if (Number.isFinite(orc) && orc >= 0 && orc <= 100000) p.orcamento = Math.round(orc);
  if (corpo.fonte && typeof corpo.fonte === 'object') {
    const w = Number(corpo.fonte.watts);
    p.fonte = { nome: String(corpo.fonte.nome || '').slice(0, 80), watts: Number.isFinite(w) && w > 0 && w < 3000 ? Math.round(w) : 0, selo: String(corpo.fonte.selo || '').slice(0, 20), modular: Boolean(corpo.fonte.modular) };
  }
  return p;
}

export function createApp({ root, port, armazem, sensores, inventario, testes, processos = null, log = () => {}, encerrar = () => {}, fetchImpl = fetch }) {
  const pub = path.join(root, 'public');
  let pc = null;
  let erroPc = null;
  let lendo = null;
  let resultadosTestes = armazem.testes?.() ?? null;
  let testando = false;
  let atualizandoPrecos = false;

  function lerPc() {
    if (!lendo) {
      lendo = inventario()
        .then((x) => {
          pc = x;
          erroPc = null;
        })
        .catch((e) => {
          erroPc = e.message;
          log(e.message, 'error');
        })
        .finally(() => {
          lendo = null;
        });
    }
    return lendo;
  }

  function estado() {
    const perfil = armazem.perfil();
    const catalogo = armazem.catalogo();
    const analise = pc ? analisar({ pc, medidas: sensores.resumo(), testes: resultadosTestes, perfil, catalogo }) : null;
    return {
      pc, erroPc, lendo: Boolean(lendo), perfil, analise, testes: resultadosTestes, testesAnterior: (armazem.historicoTestes?.() || []).at(-1) || null, testando, atualizandoPrecos,
      catalogo: { ...catalogo, itens: catalogo.itens.map((i) => ({ ...i, buscar: linksDeBusca(i.busca || i.nome) })) },
    };
  }

  async function rodarTestes() {
    testando = true;
    try {
      const cpu = await testes.cpu();
      const ram = await testes.ram();
      const discos = [];
      for (const v of pc?.volumes || []) {
        try {
          discos.push(await testes.disco({ letra: v.letra }));
        } catch (e) {
          log(`Teste do disco ${v.letra}: ${e.message}`, 'warn');
        }
      }
      // a rodada anterior vai para o historico: a pagina mostra o antes e depois
      if (resultadosTestes) armazem.salvarHistoricoTestes?.([...(armazem.historicoTestes?.() || []), resultadosTestes]);
      resultadosTestes = { cpu, ram, discos, quando: Date.now() };
      armazem.salvarTestes?.(resultadosTestes);
    } finally {
      testando = false;
    }
  }

  async function api(req, res, rota) {
    const post = req.method === 'POST';
    if (req.method !== 'GET' && !postPermitido(req, port)) return json(res, 403, { erro: 'Pedido recusado.' });
    // os sensores so medem enquanto alguem esta olhando
    if ((rota === '/api/estado' || rota === '/api/ao-vivo') && req.method === 'GET') sensores.usar?.();
    if (rota === '/api/estado' && req.method === 'GET') return json(res, 200, estado());
    if (rota === '/api/ao-vivo' && req.method === 'GET') return json(res, 200, { pontos: sensores.pontos() });
    if (rota === '/api/processos' && req.method === 'GET') {
      if (!processos) return json(res, 503, { erro: 'Leitura de programas indisponível.' });
      return json(res, 200, await processos.topo());
    }
    if (rota === '/api/reler' && post) {
      await lerPc();
      return json(res, 200, estado());
    }
    if (rota === '/api/testes' && post) {
      if (testando) return json(res, 409, { erro: 'Os testes já estão rodando.' });
      if (!pc) await lerPc();
      rodarTestes().catch((e) => log('Testes: ' + e.message, 'error'));
      return json(res, 202, { ok: true });
    }
    if (rota === '/api/perfil' && post) {
      armazem.salvarPerfil(limparPerfil(armazem.perfil(), await lerCorpo(req)));
      return json(res, 200, estado());
    }
    if (rota === '/api/precos' && post) {
      if (atualizandoPrecos) return json(res, 409, { erro: 'Já estou atualizando.' });
      atualizandoPrecos = true;
      try {
        const r = await atualizarCatalogo(armazem.catalogo(), { fetchImpl });
        armazem.salvarCatalogo(r.catalogo);
        return json(res, 200, { lidas: r.lidas, falhas: r.falhas, estado: estado() });
      } finally {
        atualizandoPrecos = false;
      }
    }
    if (rota === '/api/montagem' && req.method === 'GET') {
      if (!pc) await lerPc();
      if (!pc) return json(res, 503, { erro: erroPc || 'Ainda lendo as peças.' });
      const q = new URL(req.url, 'http://x').searchParams;
      const gpu = q.get('gpu');
      const r = receita(pc, { trocas: gpu ? { gpu, nome: q.get('nome') || gpu } : {}, fonte: armazem.perfil().fonte });
      const existe = (onde, tipo) => fs.existsSync(path.join(onde === 'usuario' ? armazem.pastaModelos : path.join(pub, 'modelos'), `${tipo}.glb`));
      return json(res, 200, comModelos(r, existe));
    }
    if (rota === '/api/modelo' && (post || req.method === 'DELETE')) {
      const tipo = new URL(req.url, 'http://x').searchParams.get('tipo');
      if (!IDS_MODELO.includes(tipo)) return json(res, 400, { erro: 'Tipo de peça desconhecido.' });
      const arq = path.join(armazem.pastaModelos, `${tipo}.glb`);
      if (req.method === 'DELETE') {
        fs.rmSync(arq, { force: true });
        return json(res, 200, { ok: true });
      }
      const corpo = await lerBinario(req, MAX_GLB);
      if (corpo.length < 12 || corpo.toString('latin1', 0, 4) !== 'glTF') return json(res, 400, { erro: 'O arquivo precisa ser um modelo .glb (glTF binário). Exporte do Blender em File > Export > glTF 2.0 (.glb).' });
      fs.mkdirSync(armazem.pastaModelos, { recursive: true });
      fs.writeFileSync(arq, corpo);
      return json(res, 200, { ok: true, url: `/modelos-usuario/${tipo}.glb` });
    }
    if (rota === '/api/admin/shutdown' && post) {
      json(res, 200, { ok: true });
      return setTimeout(encerrar, 50);
    }
    return json(res, 404, { erro: 'Rota não existe.' });
  }

  function estatico(req, res, rota) {
    const usuario = rota.startsWith('/modelos-usuario/');
    const base = usuario ? armazem.pastaModelos : pub;
    const nome = rota === '/' ? 'index.html' : usuario ? rota.slice('/modelos-usuario/'.length) : rota.slice(1);
    const arq = path.normalize(path.join(base, nome));
    if (!arq.startsWith(base + path.sep) || !fs.existsSync(arq) || !fs.statSync(arq).isFile()) {
      cabecalhos(res);
      res.writeHead(404);
      return res.end('Não encontrado');
    }
    cabecalhos(res, { 'Content-Type': MIME[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.writeHead(200);
    fs.createReadStream(arq).pipe(res);
  }

  lerPc();
  return async (req, res) => {
    // so atende quem chama este PC pelo nome local (barra DNS rebinding)
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host || '')) return json(res, 403, { erro: 'Pedido recusado.' });
    let rota;
    try {
      rota = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      return json(res, 400, { erro: 'Endereço inválido.' });
    }
    try {
      if (rota.startsWith('/api/')) return await api(req, res, rota);
      return estatico(req, res, rota);
    } catch (e) {
      log('Erro: ' + (e.stack || e.message), 'error');
      if (!res.headersSent) json(res, 500, { erro: e.message });
    }
  };
}
