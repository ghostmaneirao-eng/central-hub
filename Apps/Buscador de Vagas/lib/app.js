// HTTP do Buscador de Vagas: pagina em /, API em /api/*. So escuta em 127.0.0.1 (dados pessoais ficam neste PC).
import fs from 'node:fs';
import path from 'node:path';
import { avaliar, juntar, lacunasGerais, vagaColada } from './analise.js';
import { buscarTudo, linksDeBusca, TERMOS_PT } from './fontes.js';
import { escolherProvedor, explicarErro, iaDisponivel, preparar } from './ia.js';
import { createRotasCv } from './rotas-cv.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

const CSP = [
  "default-src 'self'",
  // logos das empresas vem dos sites de vagas
  "img-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'self' http://tauri.localhost https://tauri.localhost tauri://localhost",
].join('; ');

const INTERVALO_BUSCA = 2 * 60 * 1000;
const BUSCA_AUTOMATICA = 3 * 60 * 60 * 1000; // sozinho, de 3 em 3 horas (com o app aberto)
export const STATUS = ['salva', 'candidatei', 'entrevista', 'resposta', 'descartada', ''];
const MAX_VAGAS = 400;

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

function lerCorpo(req, max = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const partes = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > max) {
        reject(new Error('Texto grande demais.'));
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

/** Host do pedido e este PC (127.0.0.1 ou localhost, qualquer porta). */
export function hostLocal(host = '') {
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(String(host));
}

/** POST so de quem esta neste PC: a Central (sem Origin) ou a propria pagina (mesma origem + X-BV). */
export function postPermitido(req, port) {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return req.headers['x-bv'] === '1' && [`http://127.0.0.1:${port}`, `http://localhost:${port}`].includes(origin);
}

export function createApp({ root, armazem, port, log = () => {}, fetchImpl = fetch, prepararImpl = preparar, encerrar = () => {}, gerarPdfImpl, abrirPastaImpl, automatico = false }) {
  const cvRotas = createRotasCv({ root, armazem, port, json, cabecalhos, ...(gerarPdfImpl ? { gerarPdfImpl } : {}), ...(abrirPastaImpl ? { abrirPastaImpl } : {}) });
  const pub = path.join(root, 'public');
  let buscando = false;
  let ultimaBusca = 0;
  let avisos = [];
  const preparando = new Set();
  let alertas = []; // ids de vagas boas (nota 70+) que chegaram na ultima busca automatica
  // nota em cache: so recalcula quando o perfil ou o texto da vaga mudam (a pagina consulta de 2 em 2 s nas buscas)
  const cacheNota = new Map();
  let chavePerfil = '';
  function analisar(v, perfil) {
    const kp = JSON.stringify([perfil.habilidades, perfil.nivel, perfil.preferencias]);
    if (kp !== chavePerfil) {
      cacheNota.clear();
      chavePerfil = kp;
    }
    const k = `${v.id}|${v.titulo}|${(v.descricao || '').length}|${v.local}|${v.regime}|${v.nivel}`;
    let a = cacheNota.get(k);
    if (!a) {
      a = avaliar(v, perfil);
      cacheNota.set(k, a);
    }
    return a;
  }

  function estado() {
    const perfil = armazem.perfil();
    const vagas = armazem
      .vagas()
      .filter((v) => v.status !== 'descartada')
      .map((v) => ({ ...v, analise: analisar(v, perfil) }))
      .sort((a, b) => b.analise.nota - a.analise.nota);
    const umDia = Date.now() - 86400000;
    return {
      perfil: { ...perfil, temCurriculo: Boolean(perfil.curriculo.trim()) },
      resumo: {
        novasHoje: vagas.filter((v) => v.encontradaEm && Date.parse(v.encontradaEm) > umDia).length,
        combinam: vagas.filter((v) => v.analise.nota >= 70 && !v.status).length,
        andamento: vagas.filter((v) => ['candidatei', 'entrevista'].includes(v.status)).length,
      },
      proximaBusca: ultimaBusca ? ultimaBusca + INTERVALO_BUSCA : 0,
      alertas,
      vagas,
      lacunas: lacunasGerais(vagas.filter((v) => v.analise.nota >= 40)),
      links: Object.fromEntries(TERMOS_PT.map((t) => [t, linksDeBusca(t, perfil.preferencias.cidade)])),
      buscando,
      ultimaBusca,
      avisos,
      ia: { ...iaDisponivel(), escolhida: escolherProvedor(perfil.ia) },
      preparando: [...preparando],
    };
  }

  /** Junta e grava; devolve os ids que nao existiam (a contagem de "novas" nao pode usar o tamanho da lista,
   * que fica no limite de MAX_VAGAS e troca antigas por novas). */
  function guardar(novas) {
    const antes = new Set(armazem.vagas().map((v) => v.id));
    const agora = new Date().toISOString();
    const todas = juntar(armazem.vagas(), novas);
    for (const v of todas) if (!antes.has(v.id) && !v.encontradaEm) v.encontradaEm = agora;
    todas.sort((a, b) => String(b.publicada || '').localeCompare(String(a.publicada || '')));
    // as que o usuario mexeu (salvou, preparou, candidatou) nunca saem
    const mexidas = todas.filter((v) => v.status || v.preparo);
    const resto = todas.filter((v) => !(v.status || v.preparo)).slice(0, Math.max(0, MAX_VAGAS - mexidas.length));
    const gravadas = [...mexidas, ...resto];
    armazem.salvarVagas(gravadas);
    return gravadas.filter((v) => !antes.has(v.id)).map((v) => v.id);
  }

  async function buscar({ sozinho = false } = {}) {
    if (buscando) return { ok: false, erro: 'Já estou buscando.' };
    const falta = ultimaBusca + INTERVALO_BUSCA - Date.now();
    if (falta > 0) return { ok: false, erro: `Busquei há pouco. Tente de novo em ${Math.ceil(falta / 1000)} s (para não sobrecarregar os sites).` };
    buscando = true;
    try {
      const r = await buscarTudo({ fetchImpl, log });
      avisos = r.avisos;
      const ids = new Set(guardar(r.vagas));
      ultimaBusca = Date.now();
      const novas = ids.size;
      if (sozinho) {
        const perfil = armazem.perfil();
        alertas = armazem.vagas().filter((v) => ids.has(v.id) && analisar(v, perfil).nota >= 70).map((v) => v.id);
      }
      log(`Busca${sozinho ? ' automática' : ''}: ${r.vagas.length} encontradas, ${novas} novas.`, 'ok');
      return { ok: true, encontradas: r.vagas.length, novas };
    } finally {
      buscando = false;
    }
  }

  function mudarVaga(id, fn) {
    const lista = armazem.vagas();
    const v = lista.find((x) => x.id === id);
    if (!v) return null;
    fn(v);
    armazem.salvarVagas(lista);
    return v;
  }

  async function api(req, res, rota, params) {
    if (req.method === 'GET' && rota === '/api/estado') return json(res, 200, estado());
    if (req.method === 'GET' && cvRotas.get(req, res, rota, params)) return;
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    if (!postPermitido(req, port)) return json(res, 403, { erro: 'Só a partir deste PC.' });
    let corpo;
    try {
      // o curriculo visual leva a foto (ate ~2,5 MB em base64)
      corpo = await lerCorpo(req, rota === '/api/cv' ? 3 * 1024 * 1024 : undefined);
    } catch (e) {
      return json(res, 413, { erro: e.message });
    }

    if (rota === '/api/admin/shutdown') {
      json(res, 200, { ok: true });
      return encerrar();
    }
    if (await cvRotas.post(res, rota, corpo)) return;
    if (rota === '/api/alertas/visto') {
      alertas = [];
      return json(res, 200, { ok: true });
    }
    if (rota === '/api/buscar') {
      const r = await buscar();
      return json(res, r.ok ? 200 : 429, r);
    }
    if (rota === '/api/perfil') {
      const p = armazem.salvarPerfil({
        ...(typeof corpo.curriculo === 'string' ? { curriculo: corpo.curriculo.slice(0, 60000) } : {}),
        ...(typeof corpo.portfolio === 'string' ? { portfolio: corpo.portfolio.trim().slice(0, 500) } : {}),
        ...(['estágio', 'júnior', 'pleno', 'sênior'].includes(corpo.nivel) ? { nivel: corpo.nivel } : {}),
        ...(['auto', 'gemini', 'claude'].includes(corpo.ia) ? { ia: corpo.ia } : {}),
        ...(corpo.preferencias && typeof corpo.preferencias === 'object' ? { preferencias: corpo.preferencias } : {}),
      });
      return json(res, 200, { ok: true, habilidades: p.habilidades });
    }
    if (rota === '/api/colar') {
      if (!String(corpo.texto || '').trim()) return json(res, 400, { erro: 'Cole o texto da vaga.' });
      const v = vagaColada({ texto: String(corpo.texto).slice(0, 60000), url: String(corpo.url || '').trim(), site: String(corpo.site || '') });
      guardar([v]);
      return json(res, 200, { ok: true, id: juntar([v])[0].id });
    }
    const m = rota.match(/^\/api\/vagas\/([a-z0-9]+)\/(status|preparar)$/);
    if (m && m[2] === 'status') {
      const status = STATUS.includes(corpo.status) ? corpo.status : null;
      if (status === null) return json(res, 400, { erro: 'Status inválido.' });
      const v = mudarVaga(m[1], (x) => {
        x.status = status;
        x.statusEm = new Date().toISOString();
        if (status === 'candidatei' && !x.candidatouEm) x.candidatouEm = x.statusEm;
        if (!status) delete x.candidatouEm;
      });
      return v ? json(res, 200, { ok: true }) : json(res, 404, { erro: 'Vaga não encontrada.' });
    }
    if (m && m[2] === 'preparar') {
      const perfil = armazem.perfil();
      if (!perfil.curriculo.trim()) return json(res, 400, { erro: 'Cole seu currículo no Perfil antes.' });
      const vaga = armazem.vagas().find((x) => x.id === m[1]);
      if (!vaga) return json(res, 404, { erro: 'Vaga não encontrada.' });
      if (preparando.has(vaga.id)) return json(res, 409, { erro: 'Já estou preparando esta vaga.' });
      preparando.add(vaga.id);
      try {
        const preparo = await prepararImpl({ vaga, perfil });
        mudarVaga(vaga.id, (x) => {
          x.preparo = preparo;
        });
        return json(res, 200, { ok: true, preparo });
      } catch (e) {
        log('Preparo falhou: ' + (e?.message || e), 'warn');
        return json(res, 502, { erro: explicarErro(e) });
      } finally {
        preparando.delete(vaga.id);
      }
    }
    return json(res, 404, { erro: 'Rota desconhecida.' });
  }

  function arquivo(res, rel) {
    const alvo = path.resolve(pub, rel);
    if (!alvo.startsWith(pub + path.sep)) return json(res, 404, { erro: 'Não encontrado.' });
    fs.readFile(alvo, (e, buf) => {
      if (e) return json(res, 404, { erro: 'Não encontrado.' });
      cabecalhos(res, { 'Content-Type': MIME[path.extname(alvo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.writeHead(200);
      res.end(buf);
    });
  }

  if (automatico) {
    const t = setInterval(() => {
      if (armazem.perfil().curriculo.trim()) buscar({ sozinho: true }).catch((e) => log('Busca automática falhou: ' + e.message, 'warn'));
    }, BUSCA_AUTOMATICA);
    t.unref?.();
  }

  return (req, res) => {
    // contra DNS rebinding: um site que aponta o proprio nome para 127.0.0.1 chega com outro Host
    if (!hostLocal(req.headers.host)) return json(res, 403, { erro: 'Acesso só por 127.0.0.1 ou localhost.' });
    const u = new URL(req.url, 'http://x');
    const rota = decodeURIComponent(u.pathname);
    if (rota.startsWith('/api/'))
      return api(req, res, rota, u.searchParams).catch((e) => {
        log('Erro: ' + (e?.stack || e), 'error');
        if (!res.headersSent) json(res, 500, { erro: 'Erro inesperado.' });
      });
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    if (cvRotas.get(req, res, rota, u.searchParams)) return;
    return arquivo(res, rota === '/' ? 'index.html' : rota.slice(1));
  };
}
