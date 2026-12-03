// Geometrias, texturas procedurais e ambiente do cracha (original: `O3`, `OQ`, `I3`, `IQ`, `UQ`, `Hy`,
// `FQ`, `kQ`, `zQ`, `U3`, `BQ`, `Xb`, `R4`, `Vy`, `PQ`, `km`, `Gy`).
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  ExtrudeGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type WebGLRenderer,
} from "three";
import { ALTURA_ARGOLA, CHANFRO, ESPESSURA, type Medidas } from "./fisica";

export const TAMANHOS = { portrait: [1.6, 2.25], landscape: [2.25, 1.6] } as const;
/** Pontos da secao da fita (largura 0..1) e o angulo da normal em cada um. */
export const SECAO_FITA = [0, 0.07, 0.93, 1];
export const NORMAIS_FITA = [-0.95, -0.28, 0.28, 0.95];
/** Raio da argola e altura da presilha. */
export const RAIO_ARGOLA = 0.036;
export const ALTURA_PRESILHA = 0.15;

export const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const misturar = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cor CSS -> rgb 0..1. */
export function corRgb(cor: string, padrao: [number, number, number]): [number, number, number] {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return padrao;
    ctx.fillStyle = "#000000";
    ctx.fillStyle = cor;
    const s = ctx.fillStyle;
    if (s.startsWith("#")) {
      const n = parseInt(s.slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    const m = s.match(/[\d.]+/g);
    return !m || m.length < 3 ? padrao : [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255];
  } catch {
    return padrao;
  }
}
const luminancia = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const rgba = (c: number[], a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;

/** Gerador pseudoaleatorio deterministico (mulberry32). */
const aleatorio = (semente: number) => {
  let s = semente >>> 0;
  return () => {
    s = (s + 1831565813) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Retangulo arredondado com cantos de bezier (aproximacao de circulo, k = 0.4477). */
function retanguloArredondado(p: Path, x: number, y: number, w: number, h: number, r0: number) {
  const r = Math.max(0, Math.min(r0, w / 2, h / 2));
  const k = r * 0.4477;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.bezierCurveTo(x + w - k, y, x + w, y + k, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.bezierCurveTo(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.bezierCurveTo(x + k, y + h, x, y + h - k, x, y + h - r);
  p.lineTo(x, y + r);
  p.bezierCurveTo(x, y + k, x + k, y, x + r, y);
}

/** Carrega uma imagem uma vez so (cache por url); erro vira null. */
export function carregarImagem(cache: Map<string, Promise<HTMLImageElement | null>>, url?: string) {
  if (!url) return Promise.resolve(null);
  const ja = cache.get(url);
  if (ja) return ja;
  const p = new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
  cache.set(url, p);
  return p;
}

export function medidas(orientacao: keyof typeof TAMANHOS, cantos: number): Medidas {
  const [w, h] = TAMANHOS[orientacao] || TAMANHOS.portrait;
  const radius = misturar(0.03, Math.min(w, h) * 0.2, limitar(cantos, 0, 1));
  const ringY = h / 2 - 0.055;
  return { width: w, height: h, radius, slot: { width: 0.34, height: 0.07, y: h / 2 - 0.13 }, ringY, hangY: ringY + ALTURA_ARGOLA };
}

/** Corpo extrudado (com o furo da fita) e a face plana com uv 0..1. */
export function geometriaDoCartao(m: Medidas) {
  const { width: w, height: h, radius, slot } = m;
  const forma = new Shape();
  retanguloArredondado(forma, -w / 2 + CHANFRO, -h / 2 + CHANFRO, w - CHANFRO * 2, h - CHANFRO * 2, Math.max(radius - CHANFRO, 0.005));
  const furo = new Path();
  retanguloArredondado(furo, -slot.width / 2 - CHANFRO, slot.y - slot.height / 2 - CHANFRO, slot.width + CHANFRO * 2, slot.height + CHANFRO * 2, slot.height / 2 + CHANFRO);
  forma.holes.push(furo);
  const body = new ExtrudeGeometry(forma, { depth: ESPESSURA, bevelEnabled: true, bevelThickness: CHANFRO, bevelSize: CHANFRO, bevelSegments: 5, curveSegments: 24 });
  body.translate(0, 0, -ESPESSURA / 2);
  const face = new ShapeGeometry(forma, 24);
  const pos = face.getAttribute("position");
  const uv = face.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
  return { body, face };
}

/** Presilha metalica que segura a fita. */
export function geometriaDaPresilha(largura: number) {
  const forma = new Shape();
  const w = largura * 1.16;
  retanguloArredondado(forma, -w / 2 + 0.014, -ALTURA_PRESILHA / 2 + 0.014, w - 0.028, ALTURA_PRESILHA - 0.028, 0.024);
  const g = new ExtrudeGeometry(forma, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 6, curveSegments: 10 });
  g.translate(0, 0, -0.01);
  return g;
}

/** Malha da fita: `n` secoes ao longo da curva, cada uma com os pontos de SECAO_FITA. */
export function geometriaDaFita(n: number) {
  const k = SECAO_FITA.length;
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * k * 3), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(n * k * 3), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(n * k * 2), 2));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < k - 1; j++) {
      const a = i * k + j;
      idx.push(a, a + k, a + 1, a + 1, a + k, a + k + 1);
    }
  g.setIndex(idx);
  return g;
}

/** Ambiente de estudio (paineis de luz) pre-filtrado para os reflexos. */
export function ambienteDeEstudio(renderer: WebGLRenderer) {
  const cena = new Scene();
  cena.background = new Color(0.035, 0.035, 0.04);
  const plano = new PlaneGeometry(1, 1);
  const mats: MeshBasicMaterial[] = [];
  const painel = (brilho: number, pos: [number, number, number], esc: [number, number], giro = 0) => {
    const m = new MeshBasicMaterial({ color: new Color(brilho, brilho, brilho), side: DoubleSide });
    mats.push(m);
    const p = new Mesh(plano, m);
    p.position.set(...pos);
    p.scale.set(esc[0], esc[1], 1);
    p.lookAt(0, 0, 0);
    p.rotateZ(giro);
    cena.add(p);
  };
  painel(2.6, [0, 4.5, 8], [9, 4]);
  painel(6, [-5.5, 0.5, 7], [0.9, 14]);
  painel(4, [5, -0.5, 8], [0.6, 14]);
  painel(3.5, [0, -1, 9], [24, 0.35], Math.PI / 3);
  painel(2.5, [1, 2.5, 9], [24, 0.2], Math.PI / 3);
  painel(1.4, [0, 6, -6], [12, 4]);
  painel(0.5, [0, -7, 1], [16, 6]);
  painel(0.9, [8, 0, -2], [4, 10]);
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(cena, 0.035);
  pm.dispose();
  plano.dispose();
  mats.forEach((m) => m.dispose());
  return rt;
}

export function texturaDeCanvas(c: HTMLCanvasElement, anisotropia: number) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropia;
  return t;
}

/** Normal map de papel (ruido suave). */
export function normalDePapel() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return new CanvasTexture(c);
  const r = aleatorio(7);
  const ruido = Float32Array.from({ length: 16384 }, () => r());
  const media = (x: number, y: number) => {
    let s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += ruido[((y + j + 128) % 128) * 128 + ((x + i + 128) % 128)];
    return (s / 9) * 1.6;
  };
  const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const dx = media((x - 1 + 128) % 128, y) - media((x + 1) % 128, y);
      const dy = media(x, (y - 1 + 128) % 128) - media(x, (y + 1) % 128);
      const l = Math.hypot(dx, dy, 1);
      const k = (y * 128 + x) * 4;
      img.data[k] = ((dx / l) * 0.5 + 0.5) * 255;
      img.data[k + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      img.data[k + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(5, 7);
  return t;
}

/** Normal map de tecido (trama em xadrez) para a fita. */
export function normalDeTecido() {
  const r = aleatorio(19);
  const ruido = Float32Array.from({ length: 16384 }, () => r());
  const fio = (u: number) => Math.sqrt(Math.max(0, 1 - 4 * u * u));
  const altura = (x0: number, y0: number) => {
    const x = ((x0 % 128) + 128) % 128;
    const y = ((y0 % 128) + 128) % 128;
    const fx = (x / 128) * 8;
    const fy = (y / 128) * 8;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const u = fx - ix - 0.5;
    const v = fy - iy - 0.5;
    const par = (ix + iy) % 2 === 0;
    const a = fio(u) * (0.55 + 0.45 * Math.cos(v * Math.PI * (par ? 1 : 0.6)));
    const b = fio(v) * (0.55 + 0.45 * Math.cos(u * Math.PI * (par ? 0.6 : 1)));
    return (par ? Math.max(a, b * 0.7) : Math.max(b, a * 0.7)) + ruido[y * 128 + x] * 0.08;
  };
  const dados = new Uint8Array(16384 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const dx = (altura(x - 1, y) - altura(x + 1, y)) * 1.6;
      const dy = (altura(x, y - 1) - altura(x, y + 1)) * 1.6;
      const l = Math.hypot(dx, dy, 1);
      const k = (y * 128 + x) * 4;
      dados[k] = ((dx / l) * 0.5 + 0.5) * 255;
      dados[k + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      dados[k + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      dados[k + 3] = 255;
    }
  const t = new DataTexture(dados, 128, 128);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Pinta a face do cartao: cor de fundo e a imagem (cobrir ou conter). */
export function pintarFace(c: HTMLCanvasElement, img: HTMLImageElement | null, cor: number[], ajuste: "cover" | "contain") {
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = rgba(cor);
  ctx.fillRect(0, 0, c.width, c.height);
  if (!img) return;
  const e = (ajuste === "contain" ? Math.min : Math.max)(c.width / img.width, c.height / img.height);
  const w = img.width * e;
  const h = img.height * e;
  ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
}

/** Pinta a fita (imagem girada 90 graus ou listras discretas). Devolve a proporcao comprimento/largura. */
export function pintarFita(c: HTMLCanvasElement, img: HTMLImageElement | null, cor: number[]) {
  const comp = img ? Math.max(64, Math.round((img.width / img.height) * 192)) : 384;
  c.width = 192;
  c.height = comp;
  const ctx = c.getContext("2d");
  if (!ctx) return comp / 192;
  ctx.fillStyle = rgba(cor);
  ctx.fillRect(0, 0, 192, comp);
  if (img) {
    ctx.save();
    ctx.translate(192, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, comp, 192);
    ctx.restore();
    return comp / 192;
  }
  const linha = luminancia(cor) > 0.5 ? [0, 0, 0] : [1, 1, 1];
  ctx.fillStyle = rgba(linha, 0.05);
  for (let y = 0; y < comp; y += 4) ctx.fillRect(0, y, 192, 1);
  ctx.fillStyle = rgba(linha, 0.2);
  for (let y = 0; y < comp; y += 14) {
    ctx.fillRect(192 * 0.075, y, 2, 8);
    ctx.fillRect(192 * 0.925 - 2, y, 2, 8);
  }
  return comp / 192;
}
