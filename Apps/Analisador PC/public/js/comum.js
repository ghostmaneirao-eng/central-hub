// Comum a todas as vistas: estado, DOM, API, folha, aviso, icones e pequenos movimentos.
export const S = { E: null, vista: 'geral', pontos: [] };
let ultimoFoco = null;
const mqReduzido = matchMedia('(prefers-reduced-motion: reduce)');
export const reduzido = () => mqReduzido.matches;
export const $ = (id) => document.getElementById(id);
export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v; // so com SVG fixo deste arquivo
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f.nodeType ? f : String(f));
  return n;
}

export const reais = (v) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v % 1 ? 2 : 0 }));
export const data = (s) => (s ? s.split('-').reverse().join('/') : '—');
export const SIT = { bom: 'Bom', ok: 'Ok', fraco: 'Fraco' };

export const ICONES = {
  gpu: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="9" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/><path d="M4 17v3M8 17v3"/></svg>',
  cpu: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M10 2v4M14 2v4M10 18v4M14 18v4M2 10h4M2 14h4M18 10h4M18 14h4"/></svg>',
  ram: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 10v3M10 10v3M14 10v3M18 10v3M4 16v2M20 16v2"/></svg>',
  armazenamento: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4"/><circle cx="17" cy="15" r="1"/></svg>',
  placa: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="6" height="6"/><path d="M16 7h2M16 10h2M7 17h10"/></svg>',
  fonte: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="9" cy="12" r="3"/><path d="m16 9-1.5 3h2L15 15"/></svg>',
  monitores: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  ssd: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 12h6M17 12h0"/></svg>',
};
export const icone = (tipo) => el('span', { 'aria-hidden': 'true', html: ICONES[tipo] || ICONES.placa });

export async function api(rota, corpo) {
  const r = await fetch(rota, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-APC': '1' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

export function aviso(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => t.classList.add('hidden'), 4200);
}

/* ---------- folha ---------- */
export function abrirFolha(titulo, ...conteudo) {
  ultimoFoco = document.activeElement;
  $('folha-t').textContent = titulo;
  $('folha-corpo').replaceChildren(...conteudo.flat(2).filter((n) => n != null && n !== false));
  $('folha').classList.remove('hidden');
  $('veu').classList.remove('hidden');
  $('folha-t').focus();
}
export function fecharFolha() {
  $('folha').classList.add('hidden');
  $('veu').classList.add('hidden');
  ultimoFoco?.focus?.();
}
/** Anel de nota: enche de 0 ate v (CSS @property) com o numero contando junto. */
export function anel(v, cls = '', rotulo) {
  const num = el('b', {}, v);
  const n = el('div', { class: `anel ${cls}`, style: `--v:${v}`, role: 'img', 'aria-label': `${rotulo || 'Nota'}: ${v} de 100` }, num, cls ? null : el('small', {}, 'de 100'));
  queueMicrotask(() => contar(num, v, { ms: 1100 }));
  return n;
}

/** Numero que corre de `de` ate `ate` (ease-out); respeita o movimento reduzido. */
export function contar(alvo, ate, { de = 0, ms = 900, fmt = (x) => String(Math.round(x)) } = {}) {
  if (reduzido() || de === ate) return void (alvo.textContent = fmt(ate));
  const t0 = performance.now();
  const passo = (t) => {
    if (!alvo.isConnected) return;
    const k = Math.min(1, (t - t0) / ms);
    alvo.textContent = fmt(de + (ate - de) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(passo);
  };
  alvo.textContent = fmt(de);
  requestAnimationFrame(passo);
}

/** Esqueleto animado no lugar de "carregando": `linhas` blocos com alturas variadas. */
export const esqueleto = (linhas = 3, alto = 72) =>
  el('div', { class: 'esqueleto', 'aria-busy': 'true', 'aria-label': 'Carregando' }, Array.from({ length: linhas }, (_, i) => el('span', { class: 'sk', style: `height:${i ? alto : alto * 1.6}px;--i:${i}` })));

/** Estado vazio padrao: icone, titulo, texto e uma acao opcional. */
export const vazio = (tipo, titulo, texto, acao = null) =>
  el('div', { class: 'vazio' }, el('span', { class: 'vazio-ico' }, icone(tipo)), el('b', {}, titulo), texto ? el('p', { class: 'mut small' }, texto) : null, acao);
