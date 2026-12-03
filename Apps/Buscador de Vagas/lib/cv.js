// Dados do curriculo visual: padrao, limpeza do que chega da pagina, importacao do texto do curriculo
// e versao ajustada a uma vaga (sem IA: so reordena e troca o perfil pelo da versao preparada).
import { habilidadesNoTexto, semAcento } from './analise.js';
import { siglaPadrao } from '../public/cv-render.js';

export const SECOES_PADRAO = [
  { id: 'contato', visivel: true, lado: 'lateral' },
  { id: 'links', visivel: true, lado: 'lateral' },
  { id: 'resumo', visivel: true, lado: 'principal' },
  { id: 'experiencia', visivel: true, lado: 'principal' },
  { id: 'formacao', visivel: true, lado: 'principal' },
  { id: 'cursos', visivel: true, lado: 'principal' },
  { id: 'habilidades', visivel: true, lado: 'principal' },
  { id: 'ferramentas', visivel: true, lado: 'lateral' },
  { id: 'idiomas', visivel: true, lado: 'lateral' },
  { id: 'interesses', visivel: true, lado: 'lateral' },
];

export const CV_VAZIO = {
  nome: '',
  cargo: '',
  foto: '',
  resumo: '',
  contatos: [],
  links: [],
  experiencias: [],
  formacao: [],
  cursos: [],
  habilidades: { modo: 'tags', itens: [] },
  ferramentas: { modo: 'circulo', itens: [] },
  idiomas: { modo: 'nivel', itens: [] },
  interesses: [],
  secoes: SECOES_PADRAO,
  aparencia: { modelo: 'coluna', cor: '#2f6df6', fonte: 'roboto', titulos: 'mesma', mostrarFoto: true, formatoFoto: 'retrato', fotoPB: false },
};

const txt = (v, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const lista = (v, max, fn) => (Array.isArray(v) ? v.slice(0, max).map(fn) : []);
const grupo = (g, padrao, fn) => ({ modo: txt(g?.modo, 20) || padrao, itens: lista(g?.itens, 40, fn) });

/** Limpa o que a pagina manda: so campos conhecidos, tamanhos limitados, foto so como data:image. */
export function normalizar(c = {}) {
  const ap = c.aparencia || {};
  const ids = new Set(SECOES_PADRAO.map((s) => s.id));
  const secoes = lista(c.secoes, 20, (s) => ({ id: txt(s?.id, 20), visivel: s?.visivel !== false, lado: s?.lado === 'lateral' ? 'lateral' : 'principal', ...(s?.titulo ? { titulo: txt(s.titulo, 40) } : {}) })).filter((s) => ids.has(s.id));
  for (const s of SECOES_PADRAO) if (!secoes.some((x) => x.id === s.id)) secoes.push({ ...s });
  const foto = typeof c.foto === 'string' && /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(c.foto) && c.foto.length < 2_500_000 ? c.foto : '';
  return {
    nome: txt(c.nome, 80),
    cargo: txt(c.cargo, 120),
    foto,
    resumo: txt(c.resumo, 2000),
    contatos: lista(c.contatos, 8, (x) => ({ tipo: txt(x?.tipo, 20), valor: txt(x?.valor, 160) })),
    links: lista(c.links, 10, (x) => ({ tipo: txt(x?.tipo, 20), rotulo: txt(x?.rotulo, 80), url: txt(x?.url, 300) })),
    experiencias: lista(c.experiencias, 15, (x) => ({ cargo: txt(x?.cargo, 120), empresa: txt(x?.empresa, 120), inicio: txt(x?.inicio, 30), fim: txt(x?.fim, 30), descricao: txt(x?.descricao, 2000) })),
    formacao: lista(c.formacao, 10, (x) => ({ curso: txt(x?.curso, 140), instituicao: txt(x?.instituicao, 140), inicio: txt(x?.inicio, 30), fim: txt(x?.fim, 30) })),
    cursos: lista(c.cursos, 20, (x) => ({ nome: txt(x?.nome, 140), instituicao: txt(x?.instituicao, 120), ano: txt(x?.ano, 20) })),
    habilidades: grupo(c.habilidades, 'tags', (x) => ({ nome: txt(x?.nome, 60), nivel: num(x?.nivel) })),
    ferramentas: grupo(c.ferramentas, 'circulo', (x) => ({ nome: txt(x?.nome, 60), nivel: num(x?.nivel), sigla: txt(x?.sigla, 4), cor: txt(x?.cor, 9), fundo: txt(x?.fundo, 9), siglaManual: Boolean(x?.siglaManual) })),
    idiomas: grupo(c.idiomas, 'nivel', (x) => ({ nome: txt(x?.nome, 40), nivel: num(x?.nivel) })),
    interesses: lista(c.interesses, 12, (x) => ({ nome: txt(x?.nome, 30), icone: txt(x?.icone, 30) })),
    secoes,
    aparencia: {
      modelo: txt(ap.modelo, 20) || 'coluna',
      cor: /^#[0-9a-f]{6}$/i.test(ap.cor || '') ? ap.cor : '#2f6df6',
      fonte: txt(ap.fonte, 20) || 'roboto',
      titulos: txt(ap.titulos, 20) || 'mesma',
      mostrarFoto: ap.mostrarFoto !== false,
      formatoFoto: txt(ap.formatoFoto, 20) || 'retrato',
      fotoPB: Boolean(ap.fotoPB),
    },
  };
}

/** Partes de um curriculo em Markdown: "## TITULO" -> linhas. */
function partes(md) {
  const r = { _topo: [] };
  let atual = '_topo';
  for (const l of String(md).split(/\r?\n/)) {
    const h = l.match(/^#{2,3}\s+(.*)$/);
    if (h) {
      atual = semAcento(h[1]).trim();
      r[atual] = [];
    } else r[atual].push(l);
  }
  return r;
}
const achar = (p, ...chaves) => Object.keys(p).find((k) => chaves.some((c) => k.includes(c))) || null;
// "ESCOLA PIXELS" -> "Escola Pixels"; "EDITOR DE VÍDEO" -> "Editor de Vídeo" (so mexe no que esta todo em maiusculas)
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em']);
export const titulo = (s) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/[^\s·|/-]+/g, (w, i) => (i > 0 && MINUSCULAS.has(w) ? w : w[0].toUpperCase() + w.slice(1))) : s;
const limpa = (l) => l.replace(/\*\*/g, '').replace(/^\s*[-•*]\s*/, '').trim();

/** Rascunho do curriculo visual a partir do texto do perfil (o usuario revisa no editor). */
export function importarDoTexto(md = '', base = CV_VAZIO) {
  const p = partes(md);
  const topo = p._topo.map((l) => l.trim()).filter(Boolean);
  const cv = normalizar({ ...structuredClone(base), contatos: [], links: [], experiencias: [], formacao: [], cursos: [], interesses: [] });
  cv.nome = titulo(limpa((topo.find((l) => /^#\s/.test(l)) || '').replace(/^#\s+/, '')));
  const cargo = topo.find((l) => /^\*\*.+\*\*$/.test(l));
  if (cargo) cv.cargo = titulo(limpa(cargo).replace(/\s*\|\s*/g, ' · '));
  for (const l of topo.map(limpa)) {
    const v = l.replace(/^[^:]+:\s*/, '');
    if (/^e-?mail\s*:/i.test(l)) cv.contatos.push({ tipo: 'email', valor: v });
    else if (/^(telefone|celular|whats)/i.test(l)) cv.contatos.push({ tipo: 'telefone', valor: v });
    else if (/^(portf[oó]lio|site|behance|linkedin|instagram)\s*:/i.test(l)) {
      const tipo = /behance/i.test(v) ? 'behance' : /linkedin/i.test(v) ? 'linkedin' : /instagram/i.test(v) ? 'instagram' : 'site';
      cv.links.push({ tipo, rotulo: '', url: v });
    } else if (/\s[–-]\s[A-Z]{2}$/.test(l)) cv.contatos.push({ tipo: 'local', valor: l });
  }
  const kResumo = achar(p, 'resumo', 'perfil', 'sobre');
  if (kResumo) cv.resumo = p[kResumo].map((l) => l.trim()).filter((l) => l && l !== '---').join('\n\n');

  const kExp = achar(p, 'experiencia');
  if (kExp) {
    let atual = null;
    for (const l of p[kExp]) {
      const t = l.trim();
      if (/^\*\*.+\*\*$/.test(t)) {
        const [a, b] = limpa(t).split(/\s*\|\s*/);
        atual = { cargo: b || a, empresa: b ? titulo(a) : '', inicio: '', fim: '', descricao: '' };
        cv.experiencias.push(atual);
      } else if (atual && /^\s*[-•*]\s+/.test(l)) atual.descricao += (atual.descricao ? '\n' : '') + limpa(l);
    }
  }
  const kForm = achar(p, 'formacao', 'educacao');
  if (kForm)
    for (const l of p[kForm].map((x) => x.trim()).filter(Boolean)) {
      const t = limpa(l);
      const ano = (t.match(/\b(19|20)\d{2}\b/) || [])[0] || '';
      cv.formacao.push({ curso: t.replace(/\s*[—-]\s*(19|20)\d{2}\.?$/, '').trim(), instituicao: '', inicio: '', fim: ano });
    }
  const kFerr = achar(p, 'ferramenta', 'software');
  if (kFerr)
    for (const l of p[kFerr]) {
      const m = limpa(l).match(/^([^:]+):/);
      if (m) cv.ferramentas.itens.push({ nome: m[1].trim(), nivel: 80, ...siglaPadrao(m[1]) });
    }
  const kIdi = achar(p, 'idioma');
  if (kIdi)
    for (const l of p[kIdi]) {
      const m = limpa(l).match(/^([^:]+):\s*(.*)$/);
      if (!m) continue;
      const n = semAcento(m[2]);
      const nivel = /nativ/.test(n) ? 100 : /fluent/.test(n) ? 85 : /avanc/.test(n) ? 70 : /conversa|intermed/.test(n) ? 50 : 25;
      cv.idiomas.itens.push({ nome: m[1].trim(), nivel });
    }
  // habilidades: as do vocabulario que nao sao ferramenta nem idioma
  const ferr = new Set(cv.ferramentas.itens.map((f) => semAcento(f.nome)));
  cv.habilidades.itens = habilidadesNoTexto(md)
    .filter((h) => !['Inglês', 'Espanhol', 'Portfólio'].includes(h) && ![...ferr].some((f) => f.includes(semAcento(h).replace(/ pro$/, ''))))
    .map((nome) => ({ nome, nivel: 70 }));
  return cv;
}

/** Secao de um curriculo em Markdown (ex.: o RESUMO da versao preparada para a vaga). */
export function secaoMd(md = '', ...chaves) {
  const p = partes(md);
  const k = achar(p, ...chaves);
  return k ? p[k].map((l) => l.trim()).filter((l) => l && l !== '---').join('\n\n') : '';
}

/**
 * Versao para uma vaga: o que a vaga pede vem primeiro nas habilidades e ferramentas; se ha versao
 * preparada pela IA, o perfil (resumo) e o dela. Nada e acrescentado.
 */
export function cvParaVaga(cv, vaga, preparo) {
  const texto = semAcento(`${vaga?.titulo || ''} ${vaga?.descricao || ''}`);
  const pedida = (nome) => {
    const n = semAcento(nome).replace(/^adobe /, '');
    return n.length > 1 && texto.includes(n.split(' ')[0]) ? 1 : 0;
  };
  const ordenar = (g) => ({ ...g, itens: [...g.itens].sort((a, b) => pedida(b.nome) - pedida(a.nome)) });
  const resumo = preparo?.curriculo ? secaoMd(preparo.curriculo, 'resumo', 'perfil', 'sobre') : '';
  return { ...cv, resumo: resumo || cv.resumo, habilidades: ordenar(cv.habilidades), ferramentas: ordenar(cv.ferramentas) };
}
