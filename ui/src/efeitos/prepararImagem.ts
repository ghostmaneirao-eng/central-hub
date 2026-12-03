// Prepara uma imagem para a pintura metalica:
// 1. carrega e normaliza o tamanho (SVG vai a 2048 px; sem transparencia, o branco vira fundo);
// 2. reduz a uma mascara de ~512 px e resolve uma equacao de Poisson (SOR vermelho-preto, 40 passos)
//    para ter a "profundidade" de cada pixel (0 na borda, 1 no miolo);
// 3. amplia de volta (em faixas, cedendo a vez ao navegador) e grava R = profundidade, G = alfa;
// 4. devolve tambem o retangulo util da forma, para o scissor do WebGL.
// Tudo cede a vez (`ceder`) entre etapas para nao travar a tela; `vivo()` cancela.

const LADO_MASCARA = 512;
const LADO_MAX = 2048;
const PIXELS_POR_FATIA = 1 << 18;
const TRABALHO_POR_PAUSA = 1 << 21;

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Cede a vez ao navegador (mais rapido que setTimeout 0). */
const ceder = () =>
  new Promise<void>((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      ok();
    };
    c.port2.postMessage(0);
  });

const carregar = (src: string) =>
  new Promise<HTMLImageElement>((ok, erro) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error("MetallicPaint: failed to load the image"));
    img.src = src;
  });

const ehSvg = async (src: string) => {
  if (/\.svg($|[?#])/i.test(src) || src.startsWith("data:image/svg+xml")) return true;
  if (!src.startsWith("blob:")) return false;
  try {
    return (await (await fetch(src)).blob()).type === "image/svg+xml";
  } catch {
    return false;
  }
};

/** Carrega a imagem num canvas de tamanho util; imagem sem transparencia ganha alfa pelo branco. */
export async function imagemEmCanvas(src: string): Promise<HTMLCanvasElement> {
  const [img, svg] = await Promise.all([carregar(src), ehSvg(src)]);
  let w = img.naturalWidth || img.width || LADO_MAX;
  let h = img.naturalHeight || img.height || LADO_MAX;
  const maior = Math.max(w, h);
  const f = svg ? LADO_MAX / maior : limitar(1024 / maior, 1, LADO_MAX / maior);
  w = Math.max(1, Math.round(w * f));
  h = Math.max(1, Math.round(h * f));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const dados = ctx.getImageData(0, 0, w, h);
  let opaca = true;
  for (let i = 3; i < dados.data.length; i += 4)
    if (dados.data[i] < 250) {
      opaca = false;
      break;
    }
  if (opaca) {
    for (let i = 0; i < dados.data.length; i += 4) {
      const m = Math.min(dados.data[i], dados.data[i + 1], dados.data[i + 2]);
      dados.data[i + 3] = Math.round(limitar((250 - m) / 30, 0, 1) * 255);
    }
    ctx.putImageData(dados, 0, 0);
  }
  return cv;
}

/** Poisson na mascara: so os pixels internos (com os 8 vizinhos dentro) relaxam; borda fica em 0. */
function poisson(mascara: Uint8Array, w: number, h: number) {
  const internos: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!mascara[k]) continue;
      const borda =
        x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
        !mascara[k - 1] || !mascara[k + 1] || !mascara[k - w] || !mascara[k + w] ||
        !mascara[k - w - 1] || !mascara[k - w + 1] || !mascara[k + w - 1] || !mascara[k + w + 1];
      if (!borda) internos.push(k);
    }
  const campo = new Float32Array(w * h);
  const vermelhos: number[] = [];
  const pretos: number[] = [];
  internos.forEach((k) => ((k % w) + Math.floor(k / w)) % 2 === 0 ? vermelhos.push(k) : pretos.push(k));
  const relaxar = (lista: number[]) => {
    for (const k of lista) {
      const soma = campo[k + 1] + campo[k - 1] + campo[k - w] + campo[k + w];
      campo[k] = 1.9 * ((0.01 + soma) / 4) - 0.9 * campo[k];
    }
  };
  const pico = () => {
    let p = 0;
    for (const k of internos) if (campo[k] > p) p = campo[k];
    return p || 1;
  };
  return { campo, vermelhos, pretos, relaxar, pico };
}

export interface ImagemPreparada {
  image: ImageData;
  /** [x0, y0, x1, y1] em pixels da imagem (x1 < x0 quando a imagem e vazia). */
  bounds: [number, number, number, number];
}

export async function prepararImagem(fonte: HTMLCanvasElement, vivo: () => boolean): Promise<ImagemPreparada | null> {
  await ceder();
  if (!vivo()) return null;
  const W = fonte.width;
  const H = fonte.height;
  const f = LADO_MASCARA / Math.min(W, H);
  const w = Math.max(2, Math.round(W * f));
  const h = Math.max(2, Math.round(H * f));

  // mascara reduzida
  const pequeno = document.createElement("canvas");
  pequeno.width = w;
  pequeno.height = h;
  const pctx = pequeno.getContext("2d", { willReadFrequently: true })!;
  pctx.drawImage(fonte, 0, 0, w, h);
  const px = pctx.getImageData(0, 0, w, h).data;
  const mascara = new Uint8Array(w * h);
  for (let i = 0; i < mascara.length; i++) mascara[i] = px[i * 4 + 3] > 0 ? 1 : 0;
  await ceder();
  if (!vivo()) return null;

  // profundidade
  const p = poisson(mascara, w, h);
  await ceder();
  if (!vivo()) return null;
  const pausaCada = limitar(Math.floor(TRABALHO_POR_PAUSA / Math.max(1, p.vermelhos.length + p.pretos.length)), 1, 8);
  for (let i = 0; i < 40; i++) {
    p.relaxar(p.vermelhos);
    p.relaxar(p.pretos);
    if (i % pausaCada === pausaCada - 1 && i < 39) {
      await ceder();
      if (!vivo()) return null;
    }
  }
  const pico = p.pico();
  await ceder();
  if (!vivo()) return null;

  // profundidade em tons de cinza no tamanho pequeno
  const cinza = pctx.createImageData(w, h);
  for (let i = 0; i < mascara.length; i++) {
    const v = mascara[i] ? 255 * (1 - p.campo[i] / pico) : 255;
    cinza.data[i * 4] = v;
    cinza.data[i * 4 + 1] = v;
    cinza.data[i * 4 + 2] = v;
    cinza.data[i * 4 + 3] = mascara[i] ? 255 : 0;
  }
  pctx.putImageData(cinza, 0, 0);

  // amplia para o tamanho final
  const grande = document.createElement("canvas");
  grande.width = W;
  grande.height = H;
  const gctx = grande.getContext("2d", { willReadFrequently: true })!;
  gctx.imageSmoothingEnabled = true;
  gctx.imageSmoothingQuality = "high";
  let saida: ImageData;
  if (W <= w || H <= h) {
    gctx.drawImage(pequeno, 0, 0, w, h, 0, 0, W, H);
    saida = gctx.getImageData(0, 0, W, H);
  } else {
    saida = gctx.createImageData(W, H);
    const linhas = Math.max(1, Math.floor(PIXELS_POR_FATIA / W));
    for (let y = 0; y < H; y += linhas) {
      const n = Math.min(linhas, H - y);
      gctx.save();
      gctx.beginPath();
      gctx.rect(0, y, W, n);
      gctx.clip();
      gctx.drawImage(pequeno, 0, 0, w, h, 0, 0, W, H);
      gctx.restore();
      saida.data.set(gctx.getImageData(0, y, W, n).data, y * W * 4);
      if (y + n < H) {
        await ceder();
        if (!vivo()) return null;
      }
    }
  }
  await ceder();
  if (!vivo()) return null;

  // R = profundidade, G = alfa original; e o retangulo util
  const alfa = fonte.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const lim: [number, number, number, number] = [W, H, -1, -1];
  const linhas = Math.max(1, Math.floor(PIXELS_POR_FATIA / W));
  for (let y = 0, i = 0; y < H; y++) {
    if (y && y % linhas === 0) {
      await ceder();
      if (!vivo()) return null;
    }
    for (let x = 0; x < W; x++, i += 4) {
      const a = alfa[i + 3];
      if (a === 0) {
        saida.data[i] = 255;
        saida.data[i + 1] = 0;
      } else {
        saida.data[i] = saida.data[i + 3] === 0 ? 0 : saida.data[i];
        saida.data[i + 1] = a;
        if (x < lim[0]) lim[0] = x;
        if (x > lim[2]) lim[2] = x;
        if (y < lim[1]) lim[1] = y;
        lim[3] = y;
      }
      saida.data[i + 2] = 255;
      saida.data[i + 3] = 255;
    }
  }
  return { image: saida, bounds: lim };
}
