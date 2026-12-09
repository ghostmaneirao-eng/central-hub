// Desenha as legendas animadas num canvas a partir do motion spec do servidor (POST /legendas).
// O mesmo codigo serve para a previa e, depois, para exportar quadro a quadro (fase 7):
// tudo e funcao do tempo `t`, sem estado.
import arquivoBlack from "../../assets/fontes-legenda/archivo-black-latin-400-normal.woff2";
import m600 from "../../assets/fontes-legenda/montserrat-latin-600-normal.woff2";
import m700 from "../../assets/fontes-legenda/montserrat-latin-700-normal.woff2";
import m800 from "../../assets/fontes-legenda/montserrat-latin-800-normal.woff2";

export interface Props {
  escala?: number;
  x?: number;
  y?: number;
  rotacao?: number;
}
export interface Chave {
  t: number;
  opacity: number;
  props?: Props;
  fill?: number;
  glow?: number;
  rgb_split?: number;
  blur?: number;
}
export interface Animacao {
  type: "spring" | "keyframes";
  duration_ms: number;
  delay_ms: number;
  stagger_ms: number;
  per_letter?: boolean;
  easing: string;
  keyframes: Chave[];
  transform_origin: string;
  loop?: { duration_ms: number; keyframes: Chave[] };
  exit: { trigger: string; at: number; duration_ms: number; easing: string; keyframes: Chave[] };
}
export interface PalavraLegenda {
  word: string;
  start: number;
  end: number;
  screen: number;
  screen_start: number;
  screen_end: number;
  appear: "screen" | "word";
  font_size: number;
  font_family: string;
  x: number;
  y: number;
  width: number;
  color: string;
  highlight_color: string | null;
  emphasized: boolean;
  active_box: string | null;
  animation: Animacao;
  outline: { width: number; color: string } | null;
  shadow: { x: number; y: number; blur: number; color: string } | null;
  rgb_split: { px: number; cores: string[] } | null;
  cursor: boolean;
  // etapas 9, 11-13 (estilos de producoes maiores)
  inactive_opacity?: number | null;
  letter_spacing?: number;
  mask?: boolean;
  pill?: string | null;
  shake_px?: number;
  punch?: number;
  emoji?: string | null;
}
export interface Legendas {
  effect: string;
  video: { width: number; height: number; fps: number };
  words: PalavraLegenda[];
  layout_check: { face_overlap: boolean; safe_area_violation: boolean; max_font_used: number; min_font_used: number; warnings: string[] };
}

// ── fontes ──────────────────────────────────────────────────────────────────
const FONTES: Record<string, [string, string, string]> = {
  "montserrat-800": ["Legenda Montserrat", m800, "800"],
  "montserrat-700": ["Legenda Montserrat", m700, "700"],
  "montserrat-600": ["Legenda Montserrat", m600, "600"],
  "archivo-black": ["Legenda Archivo", arquivoBlack, "400"],
};
let carregando: Promise<void> | null = null;
export function carregarFontes(): Promise<void> {
  carregando ??= Promise.all(
    Object.values(FONTES).map(async ([familia, url, peso]) => {
      const f = new FontFace(familia, `url(${url})`, { weight: peso });
      document.fonts.add(await f.load());
    }),
  ).then(() => undefined);
  return carregando;
}
export const fonteCss = (nome: string, px: number) => {
  const [familia, , peso] = FONTES[nome] ?? FONTES["montserrat-800"];
  return `${peso} ${px}px "${familia}", sans-serif`;
};

// ── curvas ──────────────────────────────────────────────────────────────────
/** cubic-bezier(x1,y1,x2,y2) -> funcao de 0..1 (Newton + bissecao, como os navegadores). */
export function curva(easing: string): (p: number) => number {
  if (easing === "linear" || easing === "spring") return (p) => p;
  const m = easing.match(/cubic-bezier\(([^)]+)\)/);
  if (!m) return (p) => p;
  const [x1, y1, x2, y2] = m[1].split(",").map(Number);
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  const dx = (t: number) => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
  return (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let t = p;
    for (let i = 0; i < 8; i++) {
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (bx(t) - p) / d;
    }
    if (t < 0 || t > 1 || Math.abs(bx(t) - p) > 1e-4) {
      let a = 0, b = 1;
      t = p;
      for (let i = 0; i < 30; i++) {
        if (bx(t) < p) a = t;
        else b = t;
        t = (a + b) / 2;
      }
    }
    return by(t);
  };
}

export interface Estado {
  escala: number;
  x: number;
  y: number;
  rotacao: number;
  opacidade: number;
  fill: number;
  glow: number;
  split: number;
  blur: number;
}
const NEUTRO: Estado = { escala: 1, x: 0, y: 0, rotacao: 0, opacidade: 1, fill: 1, glow: 1, split: 0, blur: 0 };

function noKeyframe(k: Chave): Partial<Estado> {
  const p = k.props ?? {};
  const e: Partial<Estado> = { opacidade: k.opacity };
  if (p.escala !== undefined) e.escala = p.escala;
  if (p.x !== undefined) e.x = p.x;
  if (p.y !== undefined) e.y = p.y;
  if (p.rotacao !== undefined) e.rotacao = p.rotacao;
  if (k.fill !== undefined) e.fill = k.fill;
  if (k.glow !== undefined) e.glow = k.glow;
  if (k.rgb_split !== undefined) e.split = k.rgb_split;
  if (k.blur !== undefined) e.blur = k.blur;
  return e;
}

/** Valor dos keyframes no progresso p (0..1, ja com easing). Propriedade ausente num keyframe herda o anterior. */
const cache = new WeakMap<Chave[], { est: Partial<Estado>[]; nomes: Set<keyof Estado> }>();
/** Keyframes normalizados uma vez so por lista (etapa 18: o canvas chama isto a cada quadro, por palavra). */
function normalizar(chaves: Chave[]) {
  let c = cache.get(chaves);
  if (c) return c;
  const est = chaves.map(noKeyframe);
  // completa propriedades faltantes com o valor conhecido mais proximo
  const nomes = new Set(est.flatMap((e) => Object.keys(e))) as Set<keyof Estado>;
  for (const n of nomes) {
    let ult = est.find((e) => e[n] !== undefined)?.[n];
    for (const e of est) {
      if (e[n] === undefined) e[n] = ult;
      else ult = e[n];
    }
  }
  c = { est, nomes };
  cache.set(chaves, c);
  return c;
}

export function amostrar(chaves: Chave[], p: number): Partial<Estado> {
  if (!chaves.length) return {};
  const { est, nomes } = normalizar(chaves);
  if (p <= chaves[0].t) return { ...est[0] };
  for (let i = 1; i < chaves.length; i++) {
    if (p <= chaves[i].t) {
      const a = chaves[i - 1].t, b = chaves[i].t;
      const f = b > a ? (p - a) / (b - a) : 1;
      const out: Partial<Estado> = {};
      for (const n of nomes) out[n] = (est[i - 1][n] as number) + ((est[i][n] as number) - (est[i - 1][n] as number)) * f;
      return out;
    }
  }
  return { ...est[est.length - 1] };
}

/** Estado de uma palavra no tempo t (null = invisivel). */
export function estadoDaPalavra(w: PalavraLegenda, t: number): Estado | null {
  const a = w.animation;
  const inicioVisivel = w.appear === "screen" ? w.screen_start : w.start;
  if (t < inicioVisivel) return null;
  const fimSaida = a.exit.at + a.exit.duration_ms / 1000;
  if (t >= fimSaida) return null;
  let e: Estado = { ...NEUTRO };
  // entrada
  const dur = Math.max(1, a.duration_ms) / 1000;
  const p = Math.min(1, Math.max(0, (t - w.start - a.delay_ms / 1000) / dur));
  const pe = a.type === "spring" ? p : curva(a.easing)(p);
  e = { ...e, ...amostrar(a.keyframes, pe) };
  if (w.appear === "screen" && t < w.start) e.fill = 0; // karaoke: a palavra espera a fala com preenchimento zero
  // laco (neon) depois da entrada
  if (a.loop && t > w.start + dur) {
    const q = (((t - w.start - dur) * 1000) % a.loop.duration_ms) / a.loop.duration_ms;
    e = { ...e, ...amostrar(a.loop.keyframes, q) };
  }
  // saida
  if (t >= a.exit.at) {
    const q = Math.min(1, (t - a.exit.at) / Math.max(0.001, a.exit.duration_ms / 1000));
    const s = amostrar(a.exit.keyframes, curva(a.exit.easing)(q));
    e = {
      ...e,
      escala: e.escala * (s.escala ?? 1),
      x: e.x + (s.x ?? 0),
      y: e.y + (s.y ?? 0),
      blur: Math.max(e.blur, s.blur ?? 0),
      opacidade: e.opacidade * (s.opacidade ?? 1),
    };
  }
  return e;
}

/** Quantas letras ja apareceram (Typewriter). */
export function letrasVisiveis(w: PalavraLegenda, t: number): number {
  const a = w.animation;
  if (!a.per_letter || !a.stagger_ms) return w.word.length;
  return Math.max(0, Math.min(w.word.length, Math.floor(((t - w.start) * 1000) / a.stagger_ms) + 1));
}

function origem(w: PalavraLegenda): [number, number] {
  const [ox, oy] = w.animation.transform_origin.split(" ").map((v) => parseFloat(v) / 100);
  return [(ox - 0.5) * w.width, (oy - 0.5) * w.font_size];
}

/** Desenha o quadro do tempo t. O canvas tem o tamanho do video (px do video). */
export interface Opcoes {
  /** Etapa 17: "reduzir movimento" do sistema tira tremor, pulso e o estalo do emoji. */
  reduzir?: boolean;
}

export function desenhar(ctx: CanvasRenderingContext2D, leg: Legendas, t: number, op: Opcoes = {}) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const w of leg.words) {
    const e = estadoDaPalavra(w, t);
    if (!e || e.opacidade <= 0.001) continue;
    const falando = t >= w.start && t < w.end;
    // com pilula o destaque e a cor do texto SOBRE a pilula: fora da fala a palavra fica na cor normal
    const corBase = w.emphasized && w.highlight_color && !w.pill ? w.highlight_color : w.color;
    const [ox, oy] = origem(w);
    const fx = op.reduzir ? { escala: 1, dx: 0, dy: 0 } : efeitosDaFala(w, t, falando);
    ctx.save();
    // etapa 13: mascara = a palavra so aparece dentro da faixa da propria linha (sobe "por tras" dela)
    if (w.mask) {
      ctx.beginPath();
      ctx.rect(w.x - w.width / 2 - w.font_size, w.y - w.font_size * 0.62, w.width + w.font_size * 2, w.font_size * 1.24);
      ctx.clip();
    }
    const atenuada = w.inactive_opacity != null && !falando ? w.inactive_opacity : 1;
    ctx.globalAlpha = Math.min(1, e.opacidade) * atenuada;
    ctx.translate(w.x + e.x + fx.dx + ox, w.y + e.y + fx.dy + oy);
    ctx.rotate((e.rotacao * Math.PI) / 180);
    ctx.scale(e.escala * fx.escala, e.escala * fx.escala);
    ctx.translate(-ox, -oy);
    if (e.blur > 0.05) ctx.filter = `blur(${e.blur}px)`;
    ctx.font = fonteCss(w.font_family, w.font_size);
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${w.letter_spacing ?? 0}px`;
    const texto = w.word.slice(0, letrasVisiveis(w, t));
    // por letra: texto parcial alinhado a esquerda, para as letras nao andarem enquanto aparecem
    // o letterSpacing do canvas poe espaco tambem depois da ultima letra; o servidor mede sem ele: compensa no centro
    const xTexto = w.animation.per_letter ? -w.width / 2 : (w.letter_spacing ?? 0) / 2;
    ctx.textAlign = w.animation.per_letter ? "left" : "center";
    // caixa da palavra ativa (Hormozi)
    if (w.active_box && falando) {
      const pad = w.font_size * 0.18;
      ctx.fillStyle = w.active_box;
      ctx.beginPath();
      ctx.roundRect(-w.width / 2 - pad, -w.font_size * 0.62, w.width + pad * 2, w.font_size * 1.24, w.font_size * 0.18);
      ctx.fill();
    }
    // etapa 13: pilula que acompanha a palavra falada (cresce em 120 ms)
    if (w.pill && falando) {
      const k = 1 - (1 - Math.min(1, (t - w.start) / 0.12)) ** 3;
      const pw = (w.width + w.font_size * 0.5) * (0.7 + 0.3 * k);
      const ph = w.font_size * 1.2;
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.fillStyle = w.pill;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.restore();
    }
    if (w.shadow) {
      ctx.shadowColor = w.shadow.color;
      ctx.shadowBlur = w.shadow.blur * e.glow;
      ctx.shadowOffsetX = w.shadow.x;
      ctx.shadowOffsetY = w.shadow.y;
    }
    if (w.outline) {
      ctx.strokeStyle = w.outline.color;
      ctx.lineWidth = w.outline.width * 2;
      ctx.strokeText(texto, xTexto, 0);
      ctx.shadowColor = "transparent";
    }
    if (w.rgb_split && e.split > 0.01) {
      const d = w.rgb_split.px * e.split;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = w.rgb_split.cores[0];
      ctx.fillText(texto, xTexto - d, 0);
      ctx.fillStyle = w.rgb_split.cores[1];
      ctx.fillText(texto, xTexto + d, 0);
      ctx.globalCompositeOperation = "source-over";
    }
    const ativa = falando && (w.active_box || w.pill) && w.highlight_color ? w.highlight_color : corBase;
    ctx.fillStyle = ativa;
    ctx.fillText(texto, xTexto, 0);
    // karaoke: preenchimento da esquerda para a direita
    if (w.appear === "screen" && w.highlight_color && e.fill > 0 && temPreenchimento(w)) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w.width / 2, -w.font_size, w.width * Math.min(1, e.fill), w.font_size * 2);
      ctx.clip();
      ctx.fillStyle = w.highlight_color;
      ctx.fillText(texto, xTexto, 0);
      ctx.restore();
    }
    // cursor piscando (Typewriter) na ultima palavra que esta sendo digitada
    if (w.cursor && texto.length < w.word.length && Math.floor(t * 2) % 2 === 0) {
      const lw = ctx.measureText(texto).width;
      ctx.fillStyle = w.color;
      ctx.fillRect(xTexto + lw + 4, -w.font_size * 0.45, Math.max(3, w.font_size * 0.06), w.font_size * 0.9);
    }
    ctx.restore();
    if (w.emoji) desenharEmoji(ctx, w, e, t, op.reduzir, { escala: e.escala * fx.escala, alfa: atenuada, dx: fx.dx, dy: fx.dy });
  }
}

/** So o karaoke anima o preenchimento; nos outros estilos que aparecem com a tela, o destaque nao e pintado por cima. */
const temPreenchimento = (w: PalavraLegenda) => w.animation.keyframes.some((k) => k.fill !== undefined);

/** Etapa 9: pulso de escala (punch) e tremor nas palavras de enfase enquanto sao faladas. */
export function efeitosDaFala(w: PalavraLegenda, t: number, falando: boolean) {
  let escala = 1, dx = 0, dy = 0;
  if (falando && w.punch) {
    const p = Math.min(1, (t - w.start) / 0.22);
    escala += w.punch * Math.sin(Math.PI * p);
  }
  if (falando && w.shake_px) {
    const amort = Math.max(0, 1 - (t - w.start) / 0.5);
    dx = Math.sin(t * 61) * w.shake_px * amort;
    dy = Math.cos(t * 47) * w.shake_px * 0.6 * amort;
  }
  return { escala, dx, dy };
}

const ESTALO = curva("cubic-bezier(0.34, 1.56, 0.64, 1)");

/** Etapa 12: emoji acima da palavra, entra com estalo quando ela e falada. */
function desenharEmoji(
  ctx: CanvasRenderingContext2D,
  w: PalavraLegenda,
  e: Estado,
  t: number,
  reduzir = false,
  da: { escala: number; alfa: number; dx: number; dy: number } = { escala: 1, alfa: 1, dx: 0, dy: 0 },
) {
  if (t < w.start) return;
  const p = Math.min(1, (t - w.start) / 0.3);
  const s = reduzir ? 1 : ESTALO(p);
  ctx.save();
  // acompanha a palavra: escala (entrada/saida/pulso), atenuacao e tremor
  ctx.globalAlpha = Math.min(1, e.opacidade) * da.alfa * Math.min(1, p * 3);
  ctx.translate(w.x + e.x + da.dx, w.y + e.y + da.dy - w.font_size * 1.05 * da.escala);
  ctx.scale(s * da.escala, s * da.escala);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(w.font_size * 0.85)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  ctx.fillText(w.emoji!, 0, 0);
  ctx.restore();
}
