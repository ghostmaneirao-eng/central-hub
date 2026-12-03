// Botao com borda especular. Uma linha fina contorna o retangulo arredondado e
// um brilho (com um reflexo menor do lado oposto) desliza pela borda ate o ponto mais perto do mouse;
// a intensidade sobe conforme o mouse chega perto (`proximity` px) e da um pulso ao apertar.
// Parado, o brilho descansa no canto superior esquerdo. Cada botao tem o proprio canvas 2D, com 24 px de
// folga em volta para o brilho vazar. Todos desenham pelo mesmo contexto WebGL: o navegador aceita poucos
// contextos ao mesmo tempo (~16) e descarta os mais antigos, o que quebrava botoes e a engrenagem.
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";

const FOLGA = 24;
const VOLTA = Math.PI * 2;

const VERTICE = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENTO = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uRadius;
uniform float uPx;
uniform float uSpot;
uniform vec2 uEntry;
uniform vec3 uLineColor;
uniform vec3 uBaseColor;
uniform float uIntensity;
uniform vec2 uWindow;
uniform float uThickness;
uniform float uGlow;
out vec4 outColor;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float loopPosition(vec2 p, vec2 b, float r) {
  vec2 inner = b - r;
  float arc = 1.5707963 * r;
  float quarter = inner.x + inner.y + arc;
  vec2 a = abs(p);
  vec2 q = a - inner;
  float s = q.x > 0.0 && q.y > 0.0
    ? inner.y + atan(q.y, q.x) * r
    : (q.x > q.y ? min(a.y, inner.y) : inner.y + arc + inner.x - min(a.x, inner.x));
  if (p.x < 0.0) s = p.y >= 0.0 ? 2.0 * quarter - s : 2.0 * quarter + s;
  else if (p.y < 0.0) s = 4.0 * quarter - s;
  return s / max(4.0 * quarter, 0.0001);
}

float lobe(float position, float center) {
  float gap = abs(fract(position - center + 0.5) - 0.5);
  return 1.0 - smoothstep(uWindow.x, uWindow.x + uWindow.y, gap);
}

void main() {
  vec2 p = gl_FragCoord.xy - uCenter;
  float d = roundedBox(p, uHalf, uRadius);
  float position = loopPosition(p, uHalf, uRadius);
  float key = lobe(position, uSpot);
  float back = lobe(position, uSpot + 0.5);
  float streak = key + back * 0.45;
  float width = max(uThickness * uPx * mix(1.0, max(key, back), 0.6), 0.35);
  float band = smoothstep(-width - 0.6, -width + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float hair = smoothstep(-uPx - 0.6, -uPx + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float inside = 1.0 - smoothstep(-0.6, 0.6, d);
  vec2 pool = (p - uEntry) / (uHalf.y * vec2(1.6, 1.1));
  float glow = streak * 0.2 * exp(-abs(d + width * 0.5) / (5.0 * uPx)) + inside * 0.08 * exp(-dot(pool, pool));
  float light = clamp((band * streak + glow * uGlow) * uIntensity, 0.0, 1.0);
  vec4 base = vec4(uBaseColor, 1.0) * hair * 0.6;
  outColor = vec4(uLineColor, 1.0) * light + base * (1.0 - light);
}`;

const UNIFORMS = ["uCenter", "uHalf", "uRadius", "uPx", "uSpot", "uEntry", "uLineColor", "uBaseColor", "uIntensity", "uWindow", "uThickness", "uGlow"] as const;

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const frac = (v: number) => v - Math.floor(v);

/** Posicao (0..1) de um ponto ao longo do contorno do retangulo arredondado; espelha `loopPosition`. */
export function posicaoNoContorno(x: number, y: number, hw: number, hh: number, r: number) {
  const ix = hw - r;
  const iy = hh - r;
  const arco = (Math.PI / 2) * r;
  const quarto = ix + iy + arco;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const qx = ax - ix;
  const qy = ay - iy;
  let s = qx > 0 && qy > 0 ? iy + Math.atan2(qy, qx) * r : qx > qy ? Math.min(ay, iy) : iy + arco + ix - Math.min(ax, ix);
  if (x < 0) s = y >= 0 ? 2 * quarto - s : 2 * quarto + s;
  else if (y < 0) s = 4 * quarto - s;
  return frac(s / Math.max(4 * quarto, 1e-4));
}

/** Inverso: ponto do contorno na posicao `t` (0..1). */
export function pontoNoContorno(t: number, hw: number, hh: number, r: number): [number, number] {
  const ix = hw - r;
  const iy = hh - r;
  const arco = (Math.PI / 2) * r;
  const quarto = ix + iy + arco;
  let s = frac(t) * 4 * quarto;
  let sx = 1;
  let sy = 1;
  if (s > 3 * quarto) {
    s = 4 * quarto - s;
    sy = -1;
  } else if (s > 2 * quarto) {
    s -= 2 * quarto;
    sx = -1;
    sy = -1;
  } else if (s > quarto) {
    s = 2 * quarto - s;
    sx = -1;
  }
  let x = ix - (s - iy - arco);
  let y = hh;
  if (s <= iy) {
    x = hw;
    y = s;
  } else if (s <= iy + arco) {
    const a = (s - iy) / Math.max(r, 1e-4);
    x = ix + Math.cos(a) * r;
    y = iy + Math.sin(a) * r;
  }
  return [x * sx, y * sy];
}

function programa(gl: WebGL2RenderingContext) {
  const sh = (tipo: number, src: string) => {
    const s = gl.createShader(tipo);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    gl.deleteShader(s);
    return null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERTICE);
  const fs = sh(gl.FRAGMENT_SHADER, FRAGMENTO);
  const p = gl.createProgram();
  if (!vs || !fs || !p) return null;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, "aPosition");
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
  gl.deleteProgram(p);
  return null;
}

interface Motor {
  tela: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  vao: WebGLVertexArrayObject | null;
  u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}

let motorAtual: Motor | null = null;
/** Redesenho de cada botao montado, chamado quando o contexto compartilhado precisa ser refeito. */
const montados = new Set<() => void>();

function criarMotor(): Motor | null {
  const tela = document.createElement("canvas");
  const gl = tela.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const prog = programa(gl);
  if (!prog) return null;
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)])) as Motor["u"];
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  tela.addEventListener("webglcontextlost", () => {
    if (motorAtual?.tela !== tela) return;
    motorAtual = null;
    setTimeout(() => montados.forEach((redesenhar) => redesenhar()), 300);
  });
  return { tela, gl, prog, vao, u };
}

function motor() {
  if (motorAtual && !motorAtual.gl.isContextLost()) return motorAtual;
  motorAtual = criarMotor();
  return motorAtual;
}

export interface PropsBotaoEspecular extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children?: ReactNode;
  size?: "sm" | "md" | "lg";
  radius?: number;
  tint?: string;
  tintOpacity?: number;
  blur?: number;
  textColor?: string;
  lineColor?: string;
  baseColor?: string;
  intensity?: number;
  idleIntensity?: number;
  shineSize?: number;
  shineFade?: number;
  thickness?: number;
  glow?: number;
  speed?: number;
  followMouse?: boolean;
  proximity?: number;
  autoAnimate?: boolean;
  "data-tip"?: string;
  "data-cursor-label"?: string;
}

export function BotaoEspecular({
  children = "Get Started",
  size = "lg",
  radius = 18,
  tint = "#ffffff",
  tintOpacity = 0.04,
  blur = 0,
  textColor = "#f5f5f5",
  lineColor = "#ffffff",
  baseColor = "#525252",
  intensity = 1,
  idleIntensity = 0.35,
  shineSize = 10,
  shineFade = 34,
  thickness = 1.2,
  glow = 1,
  speed = 0.35,
  followMouse = true,
  proximity = 250,
  autoAnimate = false,
  disabled = false,
  onClick,
  className = "",
  type = "button",
  style,
  ...resto
}: PropsBotaoEspecular) {
  const botao = useRef<HTMLButtonElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const acordarRef = useRef<(() => void) | null>(null);
  const cfg = {
    radius: Math.max(0, radius),
    lineColor: String(lineColor),
    baseColor: String(baseColor),
    intensity: Math.max(0, intensity),
    idleIntensity: limitar(idleIntensity, 0, 1),
    shineSize: Math.max(0, shineSize),
    shineFade: Math.max(0, shineFade),
    thickness: Math.max(0, thickness),
    glow: Math.max(0, glow),
    speed,
    followMouse,
    proximity: Math.max(1, proximity),
    autoAnimate,
    disabled,
  };
  const atual = useRef(cfg);
  atual.current = cfg;

  useEffect(() => {
    const b = botao.current;
    const cv = tela.current;
    const saida = cv?.getContext("2d");
    if (!b || !cv || !saida) return;

    const ctxCor = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const poucoMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const cores = new Map<string, [number, number, number]>();
    const tam = { w: 1, h: 1, dpr: 1 };
    const mouse = { x: 0, y: 0, conhecido: false };
    const brilho = { pos: 0, nivel: 0, aperto: 0, pronto: false };
    let raf = 0;
    let ultimo = 0;
    let visivel = true;

    const cor = (c: string) => {
      const ja = cores.get(c);
      if (ja) return ja;
      let rgb: [number, number, number] = [1, 1, 1];
      if (ctxCor) {
        ctxCor.clearRect(0, 0, 1, 1);
        ctxCor.fillStyle = "#000000";
        ctxCor.fillStyle = c;
        ctxCor.fillRect(0, 0, 1, 1);
        const [r, g, bb] = ctxCor.getImageData(0, 0, 1, 1).data;
        rgb = [r / 255, g / 255, bb / 255];
      }
      cores.set(c, rgb);
      return rgb;
    };
    const raioUtil = (c: typeof cfg) => Math.min(c.radius, tam.w / 2, tam.h / 2);
    /** Posicao de descanso: no meio do arco do canto superior esquerdo. */
    const descanso = (c: typeof cfg) => {
      const r = raioUtil(c);
      const k = r * (1 - Math.SQRT1_2);
      return posicaoNoContorno(k - tam.w / 2, tam.h / 2 - k, tam.w / 2, tam.h / 2, r);
    };
    /** Para onde o brilho deve ir e o quanto o mouse esta perto (0..1). */
    const alvo = (c: typeof cfg) => {
      if (!c.followMouse || c.disabled || !mouse.conhecido) return null;
      const r = b.getBoundingClientRect();
      const esc = r.width / tam.w || 1;
      const hw = tam.w / 2;
      const hh = tam.h / 2;
      const x = (mouse.x - r.left - r.width / 2) / esc;
      const y = (r.top + r.height / 2 - mouse.y) / esc;
      const fora = Math.hypot(Math.max(Math.abs(x) - hw, 0), Math.max(Math.abs(y) - hh, 0));
      const t = limitar(1 - fora / c.proximity, 0, 1);
      const perto = t * t * (3 - 2 * t);
      const pos = posicaoNoContorno(x, y, hw, hh, raioUtil(c));
      if (fora > 0) return { pos, perto };
      // mouse dentro: mistura com o descanso conforme a distancia ate a borda
      const dentro = limitar(Math.min(hw - Math.abs(x), hh - Math.abs(y)) / (hh * 0.8), 0, 1);
      const base = descanso(c) - (x / hw) * 0.06 - (y / hh) * 0.02;
      const dif = base - pos - Math.round(base - pos);
      return { pos: frac(pos + dif * dentro * dentro * (3 - 2 * dentro)), perto };
    };

    const desenhar = (c: typeof cfg) => {
      const m = motor();
      if (!m) return;
      const { gl, u } = m;
      const { w, h } = tam;
      const ex = cv.width / (w + FOLGA * 2);
      const ey = cv.height / (h + FOLGA * 2);
      // a tela compartilhada so cresce; cada botao usa o canto de baixo, do tamanho dele
      if (m.tela.width < cv.width) m.tela.width = cv.width;
      if (m.tela.height < cv.height) m.tela.height = cv.height;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(m.prog);
      gl.uniform2f(u.uCenter, (FOLGA + w / 2) * ex, (FOLGA + h / 2) * ey);
      gl.uniform2f(u.uHalf, (w / 2) * ex, (h / 2) * ey);
      gl.uniform1f(u.uRadius, Math.min(c.radius, w / 2, h / 2) * ex);
      gl.uniform1f(u.uPx, tam.dpr);
      const r = Math.min(c.radius, w / 2, h / 2);
      const [px, py] = pontoNoContorno(brilho.pos, w / 2, h / 2, r);
      const len = Math.hypot(px, py);
      const recuo = 1 - Math.min(0.35 * (h / 2), len) / Math.max(len, 1e-4);
      gl.uniform1f(u.uSpot, brilho.pos);
      gl.uniform2f(u.uEntry, px * recuo * ex, py * recuo * ey);
      gl.uniform3fv(u.uLineColor, cor(c.lineColor));
      gl.uniform3fv(u.uBaseColor, cor(c.baseColor));
      gl.uniform1f(u.uIntensity, c.intensity * (brilho.nivel + brilho.aperto * 0.8));
      gl.uniform2f(u.uWindow, c.shineSize / 360 + brilho.aperto * 0.06, c.shineFade / 360 + 1e-4);
      gl.uniform1f(u.uThickness, c.thickness);
      gl.uniform1f(u.uGlow, c.glow);
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      saida.clearRect(0, 0, cv.width, cv.height);
      saida.drawImage(m.tela, 0, m.tela.height - cv.height, cv.width, cv.height, 0, 0, cv.width, cv.height);
    };

    const quadro = (t: number) => {
      raf = 0;
      if (!visivel) return;
      const c = atual.current;
      const dt = ultimo ? Math.min(0.05, (t - ultimo) / 1000) : 1 / 60;
      ultimo = t;
      const a = alvo(c);
      const gira = c.autoAnimate && !poucoMovimento;
      const perto = !!a && a.perto > 0;
      if (!brilho.pronto) {
        brilho.pos = descanso(c);
        brilho.nivel = c.autoAnimate ? 1 : c.idleIntensity;
        brilho.pronto = true;
      }
      let falta = 0;
      if (gira && !perto) brilho.pos = frac(brilho.pos + (c.speed / VOLTA) * dt);
      else {
        falta = (perto ? a!.pos : descanso(c)) - brilho.pos;
        falta -= Math.round(falta);
        brilho.pos = frac(brilho.pos + falta * (1 - Math.exp(-dt * 8)));
      }
      const nivelAlvo = c.autoAnimate ? 1 : c.idleIntensity + (1 - c.idleIntensity) * (a ? a.perto : 0);
      brilho.nivel += (nivelAlvo - brilho.nivel) * (1 - Math.exp(-dt * 7));
      brilho.aperto *= Math.exp(-dt * 5);
      desenhar(c);
      if (Math.abs(falta) > 2e-4 || Math.abs(nivelAlvo - brilho.nivel) > 0.001 || brilho.aperto > 0.002 || (gira && !perto)) raf = requestAnimationFrame(quadro);
      else ultimo = 0;
    };
    const acordar = () => {
      if (!raf && visivel) raf = requestAnimationFrame(quadro);
    };

    const medir = (e?: ResizeObserverEntry) => {
      const box = e?.borderBoxSize?.[0];
      tam.w = Math.max(1, box ? box.inlineSize : b.offsetWidth);
      tam.h = Math.max(1, box ? box.blockSize : b.offsetHeight);
      tam.dpr = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = Math.max(1, Math.round((tam.w + FOLGA * 2) * tam.dpr));
      cv.height = Math.max(1, Math.round((tam.h + FOLGA * 2) * tam.dpr));
      if (brilho.pronto) desenhar(atual.current);
      acordar();
    };
    const mover = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.conhecido = true;
      acordar();
    };
    const apertar = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.conhecido = true;
      if (!atual.current.disabled) brilho.aperto = 1;
      acordar();
    };
    const soltar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        mouse.conhecido = false;
        acordar();
      }
    };
    const sair = () => {
      mouse.conhecido = false;
      acordar();
    };

    const ro = new ResizeObserver((es) => medir(es[es.length - 1]));
    ro.observe(b);
    const io = new IntersectionObserver((es) => {
      visivel = es.some((e) => e.isIntersecting);
      if (visivel) {
        ultimo = 0;
        acordar();
      }
    });
    io.observe(b);
    window.addEventListener("pointermove", mover, { passive: true });
    window.addEventListener("pointerup", soltar, { passive: true });
    window.addEventListener("pointercancel", soltar, { passive: true });
    document.documentElement.addEventListener("pointerleave", sair);
    b.addEventListener("pointerdown", apertar);
    // o conteudo de um canvas 2D tambem se perde se o processo grafico reiniciar
    const refazer = () => {
      if (brilho.pronto) desenhar(atual.current);
      acordar();
    };
    cv.addEventListener("contextrestored", refazer);
    document.addEventListener("visibilitychange", refazer);
    montados.add(refazer);
    medir();
    acordarRef.current = acordar;

    return () => {
      cancelAnimationFrame(raf);
      acordarRef.current = null;
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      document.documentElement.removeEventListener("pointerleave", sair);
      b.removeEventListener("pointerdown", apertar);
      cv.removeEventListener("contextrestored", refazer);
      document.removeEventListener("visibilitychange", refazer);
      montados.delete(refazer);
    };
  }, []);

  // qualquer mudanca de prop redesenha
  useEffect(() => {
    acordarRef.current?.();
  });

  return (
    <button
      ref={botao}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`specular-button specular-button--${size}${className ? ` ${className}` : ""}`}
      style={
        {
          "--sb-radius": `${radius}px`,
          "--sb-tint": tint,
          "--sb-tint-opacity": tintOpacity,
          "--sb-blur": `${blur}px`,
          "--sb-text-color": textColor,
          ...style,
        } as CSSProperties
      }
      {...resto}
    >
      <canvas ref={tela} className="specular-button__light" aria-hidden="true" />
      <span className="specular-button__label">{children}</span>
    </button>
  );
}
