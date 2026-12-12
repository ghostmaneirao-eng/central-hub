// Pecas pequenas usadas pela roleta e pelo instalador.
export const $ = (id) => document.getElementById(id);
export const reduzir = matchMedia('(prefers-reduced-motion: reduce)');

export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v; // so com SVG fixo deste app
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f.nodeType ? f : String(f));
  return n;
}

// a Steam mudou o endereco das capas: os jogos novos so existem no store_item_assets
const CAPAS = [
  (id) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`,
  (id) => `https://cdn.akamai.steamstatic.com/steam/apps/${id}/header.jpg`,
];
export const capa = (appid) => CAPAS[0](appid);
/** <img> da capa: tenta o endereco novo, depois o antigo; sem nenhum, some (fica o nome por baixo). */
export function imgCapa(appid, attrs = {}) {
  let k = 0;
  return el('img', {
    src: CAPAS[0](appid), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', ...attrs,
    onerror: (e) => (++k < CAPAS.length ? (e.target.src = CAPAS[k](appid)) : e.target.remove()),
  });
}

export const horas = (min) => (!min ? 'nunca jogado' : min < 60 ? `${min} min` : `${(min / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`);
export const gb = (b) => `${(b / 1024 ** 3).toLocaleString('pt-BR', { maximumFractionDigits: b > 100 * 1024 ** 3 ? 0 : 1 })} GB`;

const SVG = {
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
  fechar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  filtro: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  baixar: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  jogar: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
  estrela: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  dado: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/></svg>',
};
export const icone = (n) => el('span', { 'aria-hidden': 'true', html: SVG[n] });

export async function api(rota, corpo) {
  const r = await fetch(rota, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-GS': '1' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

export function aviso(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => t.classList.add('hidden'), 4800);
}
