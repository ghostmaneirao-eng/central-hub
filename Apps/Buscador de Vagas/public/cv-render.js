// Curriculo visual: dados -> HTML. O mesmo modulo serve a previa (navegador) e o PDF (servidor, Node).
// So gera texto: tudo o que vem do usuario passa por esc(). Estilos em cv.css (classes .cv, .m-<modelo>).
import { LINHA, MARCA, MARCA_EM_LINHA } from './icones.js';

/** Modelos (inspirados nas referencias: coluna escura, coluna a direita, faixa colorida, arco, limpo). */
export const MODELOS = {
  coluna: { nome: 'Coluna escura', lado: 'esq', idNoLado: true, fotoAntes: true },
  direita: { nome: 'Coluna à direita', lado: 'dir', idNoLado: true, fotoAntes: false },
  faixa: { nome: 'Faixa colorida', lado: 'esq', idNoLado: false, fotoAntes: true },
  arco: { nome: 'Arco', lado: 'esq', idNoLado: true, fotoAntes: true },
  limpo: { nome: 'Limpo', lado: 'esq', idNoLado: true, fotoAntes: false },
};

export const FONTES = {
  roboto: { nome: 'Roboto Flex', corpo: '"Roboto Flex Variable", "Segoe UI", sans-serif' },
  montserrat: { nome: 'Montserrat', corpo: 'Montserrat, "Segoe UI", sans-serif' },
  poppins: { nome: 'Poppins', corpo: 'Poppins, "Segoe UI", sans-serif' },
};
export const TITULOS = {
  mesma: { nome: 'Igual ao texto' },
  archivo: { nome: 'Archivo Black (impacto)', familia: '"Archivo Black", Montserrat, sans-serif' },
};

/** Como mostrar o nivel (0-100) de uma habilidade, ferramenta ou idioma. */
export const MODOS = {
  nivel: 'Nível em palavras',
  tags: 'Só os nomes',
  barra: 'Barra',
  pontos: 'Pontos (1 a 5)',
  circulo: 'Círculo',
  porcentagem: 'Porcentagem',
  selos: 'Selos com sigla',
};

export const SECOES = {
  contato: 'Contato',
  links: 'Links',
  resumo: 'Perfil',
  experiencia: 'Experiência',
  formacao: 'Formação',
  cursos: 'Cursos',
  habilidades: 'Habilidades',
  ferramentas: 'Ferramentas',
  idiomas: 'Idiomas',
  interesses: 'Interesses',
};

export const TIPOS_LINK = {
  behance: 'Behance',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  dribbble: 'Dribbble',
  artstation: 'ArtStation',
  tiktok: 'TikTok',
  x: 'X',
  github: 'GitHub',
  whatsapp: 'WhatsApp',
  site: 'Site / portfólio',
};
export const TIPOS_CONTATO = { email: 'E-mail', telefone: 'Telefone', local: 'Cidade', site: 'Site' };
const ICONE_CONTATO = { email: 'mail', telefone: 'phone', local: 'map-pin', site: 'globe' };

export const ICONES_INTERESSE = 'headphones gamepad-2 camera film music plane book-open palette pen-tool coffee bike dumbbell chef-hat code mountain popcorn puzzle clapperboard brush monitor mic video layers wand-sparkles cake car dog cat trophy lightbulb heart star sparkles'.split(' ');

/** Siglas e cores conhecidas (o usuario pode mudar). */
export const FERRAMENTAS_CONHECIDAS = {
  photoshop: { sigla: 'Ps', cor: '#31a8ff', fundo: '#001e36' },
  illustrator: { sigla: 'Ai', cor: '#ff9a00', fundo: '#330000' },
  'after effects': { sigla: 'Ae', cor: '#d291ff', fundo: '#00005b' },
  premiere: { sigla: 'Pr', cor: '#9999ff', fundo: '#00005b' },
  indesign: { sigla: 'Id', cor: '#ff3366', fundo: '#49021f' },
  audition: { sigla: 'Au', cor: '#00e4bb', fundo: '#00005b' },
  lightroom: { sigla: 'Lr', cor: '#31a8ff', fundo: '#001e36' },
  figma: { sigla: 'Fg', cor: '#ffffff', fundo: '#1e1e1e' },
  'cinema 4d': { sigla: 'C4D', cor: '#ffffff', fundo: '#011a6a' },
  blender: { sigla: 'Bl', cor: '#ffffff', fundo: '#e87d0d' },
  davinci: { sigla: 'Dv', cor: '#ffffff', fundo: '#233a51' },
  canva: { sigla: 'Cv', cor: '#ffffff', fundo: '#00c4cc' },
  capcut: { sigla: 'Cc', cor: '#ffffff', fundo: '#000000' },
};
export function siglaPadrao(nome = '') {
  const n = nome.toLowerCase();
  const k = Object.keys(FERRAMENTAS_CONHECIDAS).find((x) => n.includes(x));
  if (k) return FERRAMENTAS_CONHECIDAS[k];
  const palavras = nome.replace(/adobe\s+/i, '').trim().split(/\s+/);
  const sigla = palavras.length > 1 ? palavras[0][0] + palavras[1][0] : (palavras[0] || '?').slice(0, 2);
  return { sigla: sigla.charAt(0).toUpperCase() + sigla.slice(1).toLowerCase(), cor: '#ffffff', fundo: '#2b2f38' };
}

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const cor = (c, padrao) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : padrao);
const url = (u) => (/^(https?:\/\/|mailto:|tel:)/i.test(u || '') ? u : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u || '') ? `https://${u}` : '');
const pct = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

export function icone(nome, classe = 'ic') {
  if (LINHA[nome]) return `<svg class="${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINHA[nome]}</svg>`;
  if (MARCA[nome]) {
    const linha = MARCA_EM_LINHA.includes(nome);
    return `<svg class="${classe}" viewBox="0 0 24 24" ${linha ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor"'} aria-hidden="true"><path d="${MARCA[nome]}"/></svg>`;
  }
  return '';
}

export function nivelEmPalavras(n, idioma = false) {
  const v = pct(n);
  if (idioma) return v >= 95 ? 'Nativo' : v >= 80 ? 'Fluente' : v >= 60 ? 'Avançado' : v >= 35 ? 'Intermediário' : 'Básico';
  return v >= 90 ? 'Especialista' : v >= 70 ? 'Avançado' : v >= 40 ? 'Intermediário' : 'Básico';
}

function anel(n, miolo) {
  const v = pct(n);
  const c = 2 * Math.PI * 20;
  return `<svg class="anel" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" class="anel-fundo"/><circle cx="24" cy="24" r="20" class="anel-cheio" stroke-dasharray="${((c * v) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 24 24)"/></svg><span class="anel-miolo">${miolo}</span>`;
}

/** Um item com nivel no modo escolhido. */
function itemNivel(it, modo, { idioma = false, ferramenta = false } = {}) {
  const v = pct(it.nivel);
  const nome = esc(it.nome);
  const s = ferramenta ? { ...siglaPadrao(it.nome), ...Object.fromEntries(Object.entries({ sigla: it.sigla, cor: it.cor, fundo: it.fundo }).filter(([, x]) => x)) } : null;
  const selo = s ? `<span class="selo" style="--sc:${cor(s.cor, '#fff')};--sf:${cor(s.fundo, '#2b2f38')}">${esc(s.sigla)}</span>` : '';
  switch (modo) {
    case 'tags':
      return `<li class="n-tag">${selo}${nome}</li>`;
    case 'barra':
      return `<li class="n-barra"><span class="n-nome">${selo}${nome}</span><span class="trilho"><i style="width:${v}%"></i></span></li>`;
    case 'pontos':
      return `<li class="n-pontos"><span class="n-nome">${selo}${nome}</span><span class="pontos" aria-label="${Math.round(v / 20)} de 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(v / 20) ? 'on' : ''}"></i>`).join('')}</span></li>`;
    case 'circulo':
      return `<li class="n-circulo"><span class="circ">${anel(v, s ? esc(s.sigla) : `${v}%`)}</span><span class="n-nome">${nome}</span></li>`;
    case 'porcentagem':
      return `<li class="n-pct"><span class="n-nome">${selo}${nome}</span><b>${v}%</b></li>`;
    case 'selos':
      return `<li class="n-selo"><span class="selo grande" style="--sc:${cor(s?.cor, '#fff')};--sf:${cor(s?.fundo, '#2b2f38')};--v:${v}%">${esc(s?.sigla || it.nome.slice(0, 2))}</span><span class="n-nome">${nome}</span></li>`;
    default:
      return `<li class="n-palavra"><span class="n-nome">${selo}${nome}</span><em>${nivelEmPalavras(v, idioma)}</em></li>`;
  }
}

function listaNivel(grupo, opcoes) {
  const itens = (grupo?.itens || []).filter((i) => i.nome?.trim());
  if (!itens.length) return '';
  const modo = MODOS[grupo.modo] ? grupo.modo : 'nivel';
  return `<ul class="niveis modo-${modo}">${itens.map((i) => itemNivel(i, modo, opcoes)).join('')}</ul>`;
}

const periodo = (a, b) => [a, b].filter((x) => String(x || '').trim()).map(esc).join(' – ');

function linhas(texto) {
  const ls = String(texto || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
  return ls.length ? `<ul class="marcadores">${ls.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
}

const CORPO = {
  contato: (cv) => {
    const cs = (cv.contatos || []).filter((c) => c.valor?.trim());
    return cs.length ? `<ul class="contatos">${cs.map((c) => `<li>${icone(ICONE_CONTATO[c.tipo] || 'link')}<span>${esc(c.valor)}</span></li>`).join('')}</ul>` : '';
  },
  links: (cv) => {
    const ls = (cv.links || []).filter((l) => url(l.url));
    return ls.length ? `<ul class="links">${ls.map((l) => `<li><a href="${esc(url(l.url))}">${icone(l.tipo === 'site' ? 'globe' : l.tipo) || icone('link')}<span>${esc(l.rotulo || l.url.replace(/^https?:\/\/(www\.)?/, ''))}</span></a></li>`).join('')}</ul>` : '';
  },
  resumo: (cv) => (cv.resumo?.trim() ? `<p class="resumo">${esc(cv.resumo.trim()).replace(/\n+/g, '<br>')}</p>` : ''),
  experiencia: (cv) => {
    const xs = (cv.experiencias || []).filter((x) => x.cargo || x.empresa);
    return xs.length
      ? `<div class="linha-tempo">${xs.map((x) => `<div class="evento"><div class="ev-meta"><b>${esc(x.cargo)}</b><span>${esc(x.empresa)}</span><small>${periodo(x.inicio, x.fim)}</small></div><div class="ev-texto">${linhas(x.descricao)}</div></div>`).join('')}</div>`
      : '';
  },
  formacao: (cv) => {
    const xs = (cv.formacao || []).filter((x) => x.curso || x.instituicao);
    return xs.length ? `<div class="linha-tempo">${xs.map((x) => `<div class="evento"><div class="ev-meta"><b>${esc(x.curso)}</b><span>${esc(x.instituicao)}</span><small>${periodo(x.inicio, x.fim)}</small></div></div>`).join('')}</div>` : '';
  },
  cursos: (cv) => {
    const xs = (cv.cursos || []).filter((x) => x.nome);
    return xs.length ? `<ul class="cursos">${xs.map((x) => `<li><b>${esc(x.nome)}</b>${x.instituicao ? ` · ${esc(x.instituicao)}` : ''}${x.ano ? ` <small>${esc(x.ano)}</small>` : ''}</li>`).join('')}</ul>` : '';
  },
  habilidades: (cv) => listaNivel(cv.habilidades),
  ferramentas: (cv) => listaNivel(cv.ferramentas, { ferramenta: true }),
  idiomas: (cv) => listaNivel(cv.idiomas, { idioma: true }),
  interesses: (cv) => {
    const xs = (cv.interesses || []).filter((x) => x.nome || x.icone);
    return xs.length ? `<ul class="interesses">${xs.map((x) => `<li><span class="bola">${icone(x.icone) || icone('star')}</span><small>${esc(x.nome)}</small></li>`).join('')}</ul>` : '';
  },
};

function secao(id, cv) {
  const conf = (cv.secoes || []).find((s) => s.id === id) || {};
  const corpo = CORPO[id]?.(cv) || '';
  if (!corpo) return '';
  return `<section class="sec sec-${id}"><h2>${esc(conf.titulo || SECOES[id])}</h2>${corpo}</section>`;
}

function identidade(cv) {
  // nome com palavra comprida (ex.: "Conceição" em caixa alta numa coluna estreita) diminui em vez de quebrar no meio
  const maior = Math.max(0, ...String(cv.nome || '').split(/\s+/).map((p) => p.length));
  const tam = maior >= 11 ? ' nome-muito-longo' : maior >= 8 ? ' nome-longo' : '';
  return `<header class="identidade${tam}"><h1>${esc(cv.nome || 'Seu nome')}</h1>${cv.cargo ? `<p class="cargo">${esc(cv.cargo)}</p>` : ''}</header>`;
}

function foto(cv) {
  const f = cv.aparencia?.mostrarFoto !== false && /^data:image\/(png|jpe?g|webp);base64,/.test(cv.foto || '') ? cv.foto : '';
  if (!f) return '';
  return `<figure class="foto f-${esc(cv.aparencia?.formatoFoto || 'retrato')}"><img src="${f}" alt=""></figure>`;
}

/** HTML do curriculo (um <article>). */
export function renderCV(cv = {}) {
  const ap = cv.aparencia || {};
  const m = MODELOS[ap.modelo] ? ap.modelo : 'coluna';
  const mod = MODELOS[m];
  const fonte = FONTES[ap.fonte] || FONTES.roboto;
  const titulo = TITULOS[ap.titulos]?.familia || fonte.corpo;
  const secoes = (cv.secoes || []).filter((s) => s.visivel !== false && SECOES[s.id]);
  const lado = secoes.filter((s) => s.lado === 'lateral').map((s) => secao(s.id, cv)).join('');
  const principal = secoes.filter((s) => s.lado !== 'lateral').map((s) => secao(s.id, cv)).join('');
  const id = identidade(cv);
  const ft = foto(cv);
  const topoLado = mod.idNoLado ? (mod.fotoAntes ? ft + id : id + ft) : ft;
  const estilo = `--acento:${cor(ap.cor, '#2f6df6')};--fonte:${fonte.corpo};--fonte-titulo:${titulo}`;
  return `<article class="cv m-${m} lado-${mod.lado}${ft ? ' com-foto' : ''}${ap.fotoPB ? ' foto-pb' : ''}" style="${esc(estilo)}"><aside class="cv-lado">${topoLado}${lado}</aside><main class="cv-corpo">${mod.idNoLado ? '' : id}${principal}</main></article>`;
}

/** Pagina completa para imprimir/exportar (PDF pelo Edge, ou HTML para baixar). `css` ja vem pronto. */
export function paginaCV(cv, css, titulo = 'Currículo') {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${css}</style></head><body class="cv-pagina">${renderCV(cv)}</body></html>`;
}
