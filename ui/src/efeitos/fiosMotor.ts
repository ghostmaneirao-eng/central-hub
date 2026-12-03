// Motor dos Fios (WebGL2) sem React: usado pelo componente <Fios> da Central e, empacotado (fios-vanilla.ts),
// pelas paginas proprias dos apps (Compartilhar Tela, Controle Remoto). Mesmo shader e mesmo comportamento.
import { FRAG_FIOS, FRAG_TELA, VERT_FIOS, VERT_TELA } from "./fios.glsl";

const LADO_MAX = 1920;
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
type Cor = string | number[];

function compilar(gl: WebGL2RenderingContext, tipo: number, fonte: string) {
  const s = gl.createShader(tipo);
  if (!s) return null;
  gl.shaderSource(s, fonte);
  gl.compileShader(s);
  if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
  gl.deleteShader(s);
  return null;
}
function programa(gl: WebGL2RenderingContext, v: string, f: string) {
  const vs = compilar(gl, gl.VERTEX_SHADER, v);
  const fs = compilar(gl, gl.FRAGMENT_SHADER, f);
  const p = gl.createProgram();
  if (!vs || !fs || !p) return null;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
  gl.deleteProgram(p);
  return null;
}
const uniformes = <K extends string>(gl: WebGL2RenderingContext, p: WebGLProgram, nomes: K[]) =>
  Object.fromEntries(nomes.map((n) => [n, gl.getUniformLocation(p, n)])) as Record<K, WebGLUniformLocation | null>;

export interface OpcoesFios {
  color?: Cor;
  accentColor?: Cor;
  amplitude?: number;
  distance?: number;
  enableMouseInteraction?: boolean;
  lineCount?: number;
  thickness?: number;
  softness?: number;
  speed?: number;
  waves?: number;
  split?: number;
  fray?: number;
  angle?: number;
  seed?: number;
  parting?: number;
  taper?: number;
  brightness?: number;
  fade?: number;
  opacity?: number;
  paused?: boolean;
}

/** Opcoes com os padroes e limites aplicados. */
export function normalizarFios(o: OpcoesFios) {
  const { color = [1, 1, 1], accentColor, amplitude = 1.7, distance = 0.4, enableMouseInteraction = false, lineCount = 90, thickness = 0.6, softness = 1.3, speed = 0.6, waves = 1.05, split = 0.04, fray = 0.5, angle = 25, seed = 0, parting = 0, taper = 0.85, brightness = 1.4, fade = 0, opacity = 1, paused = false } = o;
  const chaveCor = `${Array.isArray(color) ? color.join(",") : String(color)}|${Array.isArray(accentColor) ? accentColor.join(",") : String(accentColor ?? "")}`;
  return {
  color,
  accentColor,
  chaveCor,
  amplitude,
  distance,
  enableMouseInteraction,
  lineCount: limitar(Math.round(lineCount), 1, 400),
  thickness: Math.max(0, thickness),
  softness: Math.max(0, softness),
  speed,
  waves: Math.max(0, waves),
  split: limitar(split, 0, 1),
  fray: limitar(fray, 0, 1),
  angle,
  seed,
  parting: limitar(parting, 0, 1),
  taper: limitar(taper, 0, 1),
  brightness: limitar(brightness, 0.25, 2),
  fade: limitar(fade, 0, 1),
  opacity: limitar(opacity, 0, 1),
  paused,
  };
}
export type CfgFios = ReturnType<typeof normalizarFios>;

/** Liga os fios no `tela` (dentro de `caixa`); `ler` devolve a config atual. Null se nao houver WebGL2. */
export function iniciarFios(caixa: HTMLElement, tela: HTMLCanvasElement, ler: () => CfgFios): { redesenhar: () => void; destruir: () => void } | null {
  const gl = tela?.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const pFios = programa(gl, VERT_FIOS, FRAG_FIOS);
  const pTela = programa(gl, VERT_TELA, FRAG_TELA);
  if (!pFios || !pTela) return null;
  const uF = uniformes(gl, pFios, ["uTime", "uResolution", "uFrame", "uAmplitude", "uDistance", "uMouse", "uCount", "uThickness", "uSoftness", "uWaves", "uSplit", "uFray", "uSeed", "uTurn", "uPart", "uTaper", "uColor", "uAccent"]);
  const uT = uniformes(gl, pTela, ["uLines", "uResolution", "uFade", "uOpacity", "uCurve"]);

  const vaoFios = gl.createVertexArray();
  const bufFios = gl.createBuffer();
  gl.bindVertexArray(vaoFios);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufFios);
  const aPoint = gl.getAttribLocation(pFios, "aPoint");
  gl.enableVertexAttribArray(aPoint);
  gl.vertexAttribPointer(aPoint, 2, gl.FLOAT, false, 0, 0);
  const vaoTela = gl.createVertexArray();
  const bufTela = gl.createBuffer();
  gl.bindVertexArray(vaoTela);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufTela);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(pTela, "aPosition");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const tex = gl.createTexture();
  const fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Converte qualquer cor CSS em RGB lendo um pixel de um canvas 1x1.
  const amostra = document.createElement("canvas");
  amostra.width = amostra.height = 1;
  const ctx = amostra.getContext("2d", { willReadFrequently: true });
  const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const est = {
    time: 0,
    width: 1,
    height: 1,
    segments: 0,
    chaveCor: "",
    color: [1, 1, 1],
    accent: [1, 1, 1],
    mouse: [0.5, 0.5],
    targetMouse: [0.5, 0.5],
    pointer: [0, 0],
    targetPointer: [0, 0],
    presence: 0,
    inside: false,
  };
  let quadro = 0;
  let ultimoT = 0;
  let visivel = true;
  let vivo = true;

  const rgb = (c: Cor): number[] => {
    if (Array.isArray(c)) return [0, 1, 2].map((i) => limitar(Number(c[i] ?? 1), 0, 1));
    if (!ctx) return [1, 1, 1];
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#ffffff";
    ctx.fillStyle = String(c);
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  };
  const cores = (c: CfgFios) => {
    if (c.chaveCor === est.chaveCor) return;
    est.chaveCor = c.chaveCor;
    est.color = rgb(c.color);
    est.accent = c.accentColor == null ? est.color : rgb(c.accentColor);
  };
  const segmentos = (n: number) => {
    if (n === est.segments) return;
    est.segments = n;
    const v = new Float32Array((n + 1) * 4);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      v.set([t, -1, t, 1], i * 4);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bufFios);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
  };
  const desenhar = () => {
    const c = ler();
    cores(c);
    const W = tela.width;
    const H = tela.height;
    const ang = (c.angle * Math.PI) / 180;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const fw = Math.abs(W * cos) + Math.abs(H * sin);
    const fh = Math.abs(W * sin) + Math.abs(H * cos);
    const k = W / est.width;
    const mouse = c.enableMouseInteraction ? est.mouse : [0.5, 0.5];
    const forca = c.parting * est.presence * 2;
    const px = est.pointer[0] * k;
    const py = est.pointer[1] * k;
    const pv = [px * cos + py * sin, -px * sin + py * cos];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pFios);
    gl.uniform1f(uF.uTime, est.time);
    gl.uniform2f(uF.uResolution, W, H);
    gl.uniform2f(uF.uFrame, fw, fh);
    gl.uniform1f(uF.uAmplitude, c.amplitude);
    gl.uniform1f(uF.uDistance, c.distance);
    gl.uniform2f(uF.uMouse, mouse[0], mouse[1]);
    gl.uniform1f(uF.uCount, c.lineCount);
    gl.uniform1f(uF.uThickness, c.thickness);
    gl.uniform1f(uF.uSoftness, c.softness);
    gl.uniform1f(uF.uWaves, c.waves);
    gl.uniform1f(uF.uSplit, c.split);
    gl.uniform1f(uF.uFray, c.fray);
    gl.uniform1f(uF.uSeed, c.seed * 13.37);
    gl.uniform2f(uF.uTurn, cos, sin);
    gl.uniform4f(uF.uPart, pv[0], pv[1], forca, Math.min(W, H) * 0.16);
    gl.uniform1f(uF.uTaper, c.taper);
    gl.uniform3f(uF.uColor, est.color[0], est.color[1], est.color[2]);
    gl.uniform3f(uF.uAccent, est.accent[0], est.accent[1], est.accent[2]);
    gl.bindVertexArray(vaoFios);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (est.segments + 1) * 2, c.lineCount);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pTela);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uT.uLines, 0);
    gl.uniform2f(uT.uResolution, W, H);
    gl.uniform1f(uT.uFade, c.fade);
    gl.uniform1f(uT.uOpacity, c.opacity);
    gl.uniform1f(uT.uCurve, 2 / c.brightness);
    gl.bindVertexArray(vaoTela);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
  const redimensionar = () => {
    const w = Math.max(1, caixa.clientWidth);
    const h = Math.max(1, caixa.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const maior = Math.max(w, h) * dpr;
    const escala = maior > LADO_MAX ? (dpr * LADO_MAX) / maior : dpr;
    tela.width = Math.max(1, Math.round(w * escala));
    tela.height = Math.max(1, Math.round(h * escala));
    est.width = w;
    est.height = h;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tela.width, tela.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    segmentos(limitar(Math.round(w / 3), 96, 640));
    desenhar();
  };
  const passo = (t: number) => {
    quadro = 0;
    if (!vivo || !visivel || document.hidden) return;
    const c = ler();
    const dt = ultimoT ? Math.min(0.05, (t - ultimoT) / 1000) : 1 / 60;
    ultimoT = t;
    const anima = !c.paused && !reduzir;
    if (anima) est.time += dt * c.speed;
    const km = 1 - Math.exp(-dt * 3);
    est.mouse[0] += (est.targetMouse[0] - est.mouse[0]) * km;
    est.mouse[1] += (est.targetMouse[1] - est.mouse[1]) * km;
    const kp = 1 - Math.exp(-dt * 10);
    est.pointer[0] += (est.targetPointer[0] - est.pointer[0]) * kp;
    est.pointer[1] += (est.targetPointer[1] - est.pointer[1]) * kp;
    const alvoPresenca = est.inside && c.parting > 0 ? 1 : 0;
    est.presence += (alvoPresenca - est.presence) * (1 - Math.exp(-dt * 4));
    desenhar();
    const mexendo =
      Math.abs(est.targetMouse[0] - est.mouse[0]) > 5e-4 ||
      Math.abs(est.targetMouse[1] - est.mouse[1]) > 5e-4 ||
      Math.abs(est.targetPointer[0] - est.pointer[0]) > 0.05 ||
      Math.abs(est.targetPointer[1] - est.pointer[1]) > 0.05 ||
      Math.abs(alvoPresenca - est.presence) > 0.002;
    if (anima || mexendo) quadro = requestAnimationFrame(passo);
    else ultimoT = 0;
  };
  const tocar = () => {
    if (!quadro && vivo && visivel && !document.hidden) quadro = requestAnimationFrame(passo);
  };
  const aoMover = (e: PointerEvent) => {
    const r = caixa.getBoundingClientRect();
    const u = (e.clientX - r.left) / Math.max(1, r.width);
    const v = (e.clientY - r.top) / Math.max(1, r.height);
    const dentro = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    if (dentro) {
      est.targetMouse = [u, 1 - v];
      est.targetPointer = [e.clientX - r.left - r.width / 2, r.height / 2 - (e.clientY - r.top)];
      if (!est.inside && est.presence < 0.01) est.pointer = [...est.targetPointer];
    } else if (est.inside) est.targetMouse = [0.5, 0.5];
    est.inside = dentro;
    tocar();
  };
  const aoSair = () => {
    est.inside = false;
    est.targetMouse = [0.5, 0.5];
    tocar();
  };
  const aoMudarAba = () => {
    ultimoT = 0;
    tocar();
  };
  const ro = new ResizeObserver(redimensionar);
  ro.observe(caixa);
  const io = new IntersectionObserver((es) => {
    visivel = es.some((e) => e.isIntersecting);
    if (visivel) {
      ultimoT = 0;
      tocar();
    }
  });
  io.observe(caixa);
  window.addEventListener("pointermove", aoMover, { passive: true });
  document.documentElement.addEventListener("pointerleave", aoSair);
  document.addEventListener("visibilitychange", aoMudarAba);
  redimensionar();
  const redesenhar = () => {
    if (!quadro) desenhar();
    tocar();
  };
  const destruir = () => {
    vivo = false;
    cancelAnimationFrame(quadro);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("pointermove", aoMover);
    document.documentElement.removeEventListener("pointerleave", aoSair);
    document.removeEventListener("visibilitychange", aoMudarAba);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    gl.deleteBuffer(bufFios);
    gl.deleteBuffer(bufTela);
    gl.deleteVertexArray(vaoFios);
    gl.deleteVertexArray(vaoTela);
    gl.deleteProgram(pFios);
    gl.deleteProgram(pTela);
  };
  return { redesenhar, destruir };
}
