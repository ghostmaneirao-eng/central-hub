// Fundo de particulas 3D do instalador (`gie`) em WebGL2: nuvem de pontos girando devagar, com brilho,
// cintilar, paralaxe com o mouse e onda de choque no clique. Portado no que o instalador usa (circulos,
// sem ligacoes nem deriva, entrada animada); o original tem outras formas e efeitos.
import { useEffect, useRef } from "react";
import { FRAG_PARTICULAS, MAX_EXPLOSOES, VERT_PARTICULAS } from "./particulas.glsl";

const VIDA_EXPLOSAO = 1.5;
const ENTRADA_S = 1.8;
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const saidaCubica = (t: number) => 1 - Math.pow(1 - limitar(t, 0, 1), 3);

/** Gerador pseudoaleatorio com semente (mulberry32): a mesma nuvem a cada abertura. */
function aleatorio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 1831565813) >>> 0;
    let n = s;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function programa(gl: WebGL2RenderingContext, v: string, f: string) {
  const compilar = (tipo: number, fonte: string) => {
    const s = gl.createShader(tipo);
    if (!s) return null;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    gl.deleteShader(s);
    return null;
  };
  const vs = compilar(gl.VERTEX_SHADER, v);
  const fs = compilar(gl.FRAGMENT_SHADER, f);
  const p = gl.createProgram();
  if (!vs || !fs || !p) return null;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    gl.deleteProgram(p);
    return null;
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    if (info) u[info.name.replace("[0]", "")] = gl.getUniformLocation(p, info.name);
  }
  return { programa: p, u };
}

export interface PropsParticulas {
  particleCount?: number;
  particleSpread?: number;
  speed?: number;
  particleColors?: string[];
  particleBaseSize?: number;
  sizeRandomness?: number;
  cameraDistance?: number;
  glow?: number;
  twinkle?: number;
  moveParticlesOnHover?: boolean;
  particleHoverFactor?: number;
  clickBurst?: boolean;
  opacity?: number;
}

export function Particulas({
  particleCount = 200,
  particleSpread = 10,
  speed = 0.1,
  particleColors = ["#ffffff"],
  particleBaseSize = 100,
  sizeRandomness = 1,
  cameraDistance = 20,
  glow = 0.5,
  twinkle = 0.3,
  moveParticlesOnHover = true,
  particleHoverFactor = 1,
  clickBurst = true,
  opacity = 1,
}: PropsParticulas) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const telaRef = useRef<HTMLCanvasElement>(null);
  const cfg = {
    count: limitar(Math.round(particleCount), 1, 20000),
    spread: Math.max(0.1, particleSpread),
    speed,
    colors: particleColors.length ? particleColors : ["#ffffff"],
    size: Math.max(0, particleBaseSize),
    randomness: Math.max(0, sizeRandomness),
    camera: Math.max(1, cameraDistance),
    glow: Math.max(0, glow),
    twinkle: limitar(twinkle, 0, 1),
    mouse: moveParticlesOnHover,
    hoverFactor: Math.max(0, particleHoverFactor),
    clickBurst,
    opacity: limitar(opacity, 0, 1),
  };
  const atual = useRef(cfg);
  atual.current = cfg;

  useEffect(() => {
    const caixa = caixaRef.current;
    const tela = telaRef.current;
    const gl = tela?.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!caixa || !tela || !gl) return;
    const prog = programa(gl, VERT_PARTICULAS, FRAG_PARTICULAS);
    if (!prog) return;

    const cantos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cantos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const bufPos = gl.createBuffer();
    const bufAleat = gl.createBuffer();
    const bufCor = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cantos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const porInstancia = (buf: WebGLBuffer | null, loc: number, n: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(loc, 1);
    };
    porInstancia(bufPos, 1, 3);
    porInstancia(bufAleat, 2, 4);
    porInstancia(bufCor, 3, 3);
    gl.bindVertexArray(null);

    const amostra = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const corRgb = (c: string) => {
      if (!amostra) return [1, 1, 1];
      amostra.clearRect(0, 0, 1, 1);
      amostra.fillStyle = "#ffffff";
      amostra.fillStyle = c;
      amostra.fillRect(0, 0, 1, 1);
      const [r, g, b] = amostra.getImageData(0, 0, 1, 1).data;
      return [r / 255, g / 255, b / 255];
    };
    const vista = { width: 1, height: 1, ratio: 1 };
    const ponteiro = { x: 0, y: 0, sx: 0, sy: 0, nx: 0, ny: 0, inside: false, active: 0 };
    const est = { clock: 0, spin: 0, offsetX: 0, offsetY: 0, reveal: reduzir ? 1 : 0 };
    const explosoes: { x: number; y: number; age: number }[] = [];
    const dadosExplosoes = new Float32Array(MAX_EXPLOSOES * 4);
    let chave = "";
    let total = 0;
    let quadro = 0;
    let antes = 0;
    let visivel = true;

    const montarNuvem = (c: typeof cfg) => {
      const k = `${c.count}|${c.colors.join(",")}`;
      if (k === chave) return;
      chave = k;
      const rnd = aleatorio(1);
      const pos = new Float32Array(c.count * 3);
      const ale = new Float32Array(c.count * 4);
      const cor = new Float32Array(c.count * 3);
      const cores = c.colors.map(corRgb);
      for (let i = 0; i < c.count; i++) {
        let x: number, y: number, z: number, d: number;
        do {
          x = rnd() * 2 - 1;
          y = rnd() * 2 - 1;
          z = rnd() * 2 - 1;
          d = x * x + y * y + z * z;
        } while (d > 1 || d === 0);
        const r = Math.cbrt(rnd());
        pos.set([x * r, y * r, z * r], i * 3);
        ale.set([rnd(), rnd(), rnd(), rnd()], i * 4);
        cor.set(cores[Math.floor(rnd() * cores.length)], i * 3);
      }
      total = c.count;
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPos);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufAleat);
      gl.bufferData(gl.ARRAY_BUFFER, ale, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufCor);
      gl.bufferData(gl.ARRAY_BUFFER, cor, gl.STATIC_DRAW);
    };
    /** Rotacao lenta da nuvem (balanco em dois eixos + giro). */
    const rotacao = () => {
      const t = est.clock * 1000;
      const ax = Math.sin(t * 2e-4) * 0.1;
      const ay = Math.cos(t * 5e-4) * 0.15;
      const az = est.spin;
      const [sx, cx, sy, cy, sz, cz] = [Math.sin(ax), Math.cos(ax), Math.sin(ay), Math.cos(ay), Math.sin(az), Math.cos(az)];
      return [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
    };
    const desenhar = () => {
      const c = atual.current;
      montarNuvem(c);
      gl.viewport(0, 0, tela.width, tela.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let n = 0;
      for (let i = explosoes.length - 1; i >= 0 && n < MAX_EXPLOSOES; i--, n++) dadosExplosoes.set([explosoes[i].x, explosoes[i].y, explosoes[i].age / VIDA_EXPLOSAO, 1], n * 4);
      const u = prog.u;
      gl.useProgram(prog.programa);
      gl.bindVertexArray(vao);
      gl.uniformMatrix3fv(u.uRotation, false, rotacao());
      gl.uniform3f(u.uOffset, est.offsetX, est.offsetY, -(1 - saidaCubica(est.reveal)) * 70);
      gl.uniform1f(u.uSpread, c.spread);
      gl.uniform1f(u.uTime, est.clock);
      gl.uniform1f(u.uCamera, c.camera);
      gl.uniform1f(u.uAspect, vista.width / vista.height);
      gl.uniform2f(u.uView, vista.width, vista.height);
      gl.uniform1f(u.uRatio, vista.ratio);
      gl.uniform1f(u.uSize, c.size);
      gl.uniform1f(u.uRandomness, c.randomness);
      gl.uniform1f(u.uBlur, 0);
      gl.uniform1f(u.uFocus, c.camera + 14);
      gl.uniform1f(u.uGlow, c.glow);
      gl.uniform1f(u.uTwinkle, c.twinkle);
      gl.uniform1i(u.uShape, 0);
      gl.uniform1i(u.uDrift, 0);
      gl.uniform1f(u.uTravel, 0);
      gl.uniform4f(u.uPointer, ponteiro.sx, ponteiro.sy, ponteiro.active, 140);
      gl.uniform1i(u.uEffect, 0);
      gl.uniform1f(u.uStrength, c.hoverFactor);
      gl.uniform4fv(u.uBursts, dadosExplosoes);
      gl.uniform1i(u.uBurstCount, n);
      gl.uniform1f(u.uReveal, est.reveal);
      gl.uniform1f(u.uSoft, 0);
      gl.uniform1f(u.uShimmer, 1);
      gl.uniform1f(u.uOpacity, c.opacity);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total);
      gl.bindVertexArray(null);
    };
    const passo = (t: number) => {
      quadro = 0;
      if (!visivel || document.hidden) return;
      const c = atual.current;
      const dt = antes ? limitar((t - antes) / 1000, 5e-4, 0.05) : 1 / 60;
      antes = t;
      const anda = dt * c.speed * (reduzir ? 0 : 1);
      est.clock += anda;
      est.spin += anda * 0.6;
      // Paralaxe: a nuvem foge do mouse devagar.
      const segue = c.mouse && ponteiro.inside && !reduzir;
      const k = 1 - Math.exp(-dt / 0.35);
      const forca = segue ? c.hoverFactor : 0;
      est.offsetX += (-ponteiro.nx * forca - est.offsetX) * k;
      est.offsetY += (-ponteiro.ny * forca - est.offsetY) * k;
      ponteiro.sx += (ponteiro.x - ponteiro.sx) * (1 - Math.exp(-dt / 0.06));
      ponteiro.sy += (ponteiro.y - ponteiro.sy) * (1 - Math.exp(-dt / 0.06));
      ponteiro.active += ((segue ? 1 : 0) - ponteiro.active) * (1 - Math.exp(-dt / 0.2));
      for (let i = explosoes.length - 1; i >= 0; i--) if ((explosoes[i].age += dt) >= VIDA_EXPLOSAO) explosoes.splice(i, 1);
      est.reveal = reduzir ? 1 : Math.min(1, est.reveal + dt / ENTRADA_S);
      desenhar();
      quadro = requestAnimationFrame(passo);
    };
    const tocar = () => {
      if (!quadro && visivel && !document.hidden) quadro = requestAnimationFrame(passo);
    };
    const redimensionar = () => {
      const w = Math.max(1, caixa.clientWidth);
      const h = Math.max(1, caixa.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      vista.width = w;
      vista.height = h;
      tela.width = Math.max(1, Math.round(w * dpr));
      tela.height = Math.max(1, Math.round(h * dpr));
      vista.ratio = tela.width / w;
      desenhar();
      tocar();
    };
    const ler = (e: PointerEvent) => {
      const r = caixa.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const estava = ponteiro.inside;
      ponteiro.inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      ponteiro.x = x;
      ponteiro.y = r.height - y;
      ponteiro.nx = (x / Math.max(1, r.width)) * 2 - 1;
      ponteiro.ny = -((y / Math.max(1, r.height)) * 2 - 1);
      if (ponteiro.inside && !estava) {
        ponteiro.sx = ponteiro.x;
        ponteiro.sy = ponteiro.y;
      }
    };
    const mover = (e: PointerEvent) => {
      ler(e);
      tocar();
    };
    const apertar = (e: PointerEvent) => {
      ler(e);
      if (!ponteiro.inside || !atual.current.clickBurst || reduzir) return;
      explosoes.push({ x: ponteiro.x, y: ponteiro.y, age: 0 });
      if (explosoes.length > MAX_EXPLOSOES) explosoes.shift();
      tocar();
    };
    const soltar = (e: PointerEvent) => e.pointerType !== "mouse" && (ponteiro.inside = false);
    const sair = () => (ponteiro.inside = false);
    const aoMudarAba = () => {
      antes = 0;
      tocar();
    };
    const ro = new ResizeObserver(redimensionar);
    ro.observe(caixa);
    const io = new IntersectionObserver((es) => {
      visivel = es.some((x) => x.isIntersecting);
      if (visivel) {
        antes = 0;
        tocar();
      }
    });
    io.observe(caixa);
    window.addEventListener("pointermove", mover, { passive: true });
    window.addEventListener("pointerdown", apertar, { passive: true });
    window.addEventListener("pointerup", soltar, { passive: true });
    window.addEventListener("pointercancel", soltar, { passive: true });
    document.documentElement.addEventListener("pointerleave", sair);
    document.addEventListener("visibilitychange", aoMudarAba);
    redimensionar();
    return () => {
      cancelAnimationFrame(quadro);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerdown", apertar);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      document.documentElement.removeEventListener("pointerleave", sair);
      document.removeEventListener("visibilitychange", aoMudarAba);
      gl.deleteProgram(prog.programa);
      [cantos, bufPos, bufAleat, bufCor].forEach((b) => gl.deleteBuffer(b));
      gl.deleteVertexArray(vao);
      if (!tela.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div ref={caixaRef} className="particles-container">
      <canvas ref={telaRef} className="particles-canvas" aria-hidden="true" />
    </div>
  );
}

