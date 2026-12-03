// Botao com uma "estrela" de luz correndo pela borda (`sie`), usado pelo instalador (`Ba`). Ao passar o
// mouse a estrela da uma volta rapida; o clique solta dois pulsos pela borda a partir do ponto clicado.
// Portado no que o instalador usa: uma estrela, hover "lap", sem faiscas, tema escuro.
import { forwardRef, useEffect, useImperativeHandle, useRef, type ButtonHTMLAttributes, type CSSProperties } from "react";

const MARGEM = 48;
const VOLTA_S = 0.9;
const TAU = Math.PI * 2;
const BRANCO: Rgb = [255, 255, 255];
type Rgb = [number, number, number];

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const modulo = (v: number, m: number) => ((v % m) + m) % m;
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const misturar = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c: Rgb, a: number) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${limitar(a, 0, 1).toFixed(3)})`;

let ctxCor: CanvasRenderingContext2D | null = null;
function lerCor(cor: string): Rgb {
  ctxCor = ctxCor ?? document.createElement("canvas").getContext("2d");
  if (!ctxCor) return BRANCO;
  ctxCor.fillStyle = "#000000";
  ctxCor.fillStyle = cor;
  const s = String(ctxCor.fillStyle);
  if (s.startsWith("#")) {
    const n = parseInt(s.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const v = s.match(/[\d.]+/g)?.map(Number) ?? BRANCO;
  return [v[0], v[1], v[2]];
}

interface Segmento {
  length: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  angle: number | null;
}
interface Contorno {
  r: number;
  segments: Segmento[];
  total: number;
}
/** Contorno de um retangulo arredondado como 4 retas + 4 arcos, percorrido em sentido horario. */
function contorno(w: number, h: number, raio: number): Contorno {
  const r = Math.max(0, Math.min(raio, w / 2, h / 2));
  const arco = (Math.PI * r) / 2;
  const lw = Math.max(0, w - 2 * r);
  const lh = Math.max(0, h - 2 * r);
  const segments: Segmento[] = [
    { length: lw, x: r, y: 0, dx: 1, dy: 0, angle: null },
    { length: arco, x: w - r, y: r, dx: 0, dy: 0, angle: -Math.PI / 2 },
    { length: lh, x: w, y: r, dx: 0, dy: 1, angle: null },
    { length: arco, x: w - r, y: h - r, dx: 0, dy: 0, angle: 0 },
    { length: lw, x: w - r, y: h, dx: -1, dy: 0, angle: null },
    { length: arco, x: r, y: h - r, dx: 0, dy: 0, angle: Math.PI / 2 },
    { length: lh, x: 0, y: h - r, dx: 0, dy: -1, angle: null },
    { length: arco, x: r, y: r, dx: 0, dy: 0, angle: Math.PI },
  ];
  return { r, segments, total: Math.max(1, segments.reduce((s, g) => s + g.length, 0)) };
}
const ponto = { x: 0, y: 0, nx: 0, ny: -1 };
function pontoEm(c: Contorno, d: number) {
  let resto = modulo(d, c.total);
  for (const s of c.segments) {
    if (s.length > 0 && resto <= s.length) {
      if (s.angle === null) {
        ponto.x = s.x + s.dx * resto;
        ponto.y = s.y + s.dy * resto;
        ponto.nx = s.dy;
        ponto.ny = -s.dx;
      } else {
        const a = s.angle + resto / c.r;
        ponto.nx = Math.cos(a);
        ponto.ny = Math.sin(a);
        ponto.x = s.x + ponto.nx * c.r;
        ponto.y = s.y + ponto.ny * c.r;
      }
      return ponto;
    }
    resto -= s.length;
  }
  return ponto;
}
/** Distancia ao longo do contorno do ponto mais perto de (px, py). */
function distanciaNoContorno(c: Contorno, px: number, py: number) {
  let melhor = Infinity;
  let res = 0;
  let acum = 0;
  c.segments.forEach((s) => {
    if (s.length > 0) {
      let t: number;
      let x: number;
      let y: number;
      if (s.angle === null) {
        t = limitar((px - s.x) * s.dx + (py - s.y) * s.dy, 0, s.length);
        x = s.x + s.dx * t;
        y = s.y + s.dy * t;
      } else {
        let a = modulo(Math.atan2(py - s.y, px - s.x) - s.angle, TAU);
        if (a > Math.PI / 2) a = a > Math.PI * 1.25 ? 0 : Math.PI / 2;
        t = a * c.r;
        x = s.x + Math.cos(s.angle + a) * c.r;
        y = s.y + Math.sin(s.angle + a) * c.r;
      }
      const d2 = (px - x) ** 2 + (py - y) ** 2;
      if (d2 < melhor) {
        melhor = d2;
        res = acum + t;
      }
    }
    acum += s.length;
  });
  return res;
}

export interface PropsBotaoEstrela extends ButtonHTMLAttributes<HTMLButtonElement> {
  color: string;
  duration?: number;
  thickness?: number;
  radius?: number;
  trailLength?: number;
  glow?: number;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
}

export const BotaoEstrela = forwardRef<HTMLButtonElement, PropsBotaoEstrela>(function BotaoEstrela(
  { children, className = "", style, color, duration = 4, thickness = 1, radius = 12, trailLength = 0.3, glow = 0.6, backgroundColor = "#0c0c0f", textColor = "#fafafa", borderColor = "rgba(255, 255, 255, 0.1)", type = "button", ...resto },
  ref,
) {
  const botaoRef = useRef<HTMLButtonElement>(null);
  const telaRef = useRef<HTMLCanvasElement>(null);
  const acordar = useRef<(() => void) | null>(null);
  useImperativeHandle(ref, () => botaoRef.current!);
  const cfg = { color, duration: Math.max(0.3, duration), thickness: Math.max(0.5, thickness), radius: Math.max(0, radius), trailLength: limitar(trailLength, 0, 1), glow: limitar(glow, 0, 1) };
  const atual = useRef(cfg);
  atual.current = cfg;

  useEffect(() => {
    const bt = botaoRef.current;
    const tela = telaRef.current;
    const ctx = tela?.getContext("2d");
    if (!bt || !tela || !ctx) return;
    const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const e = { width: 0, height: 0, dpr: 1, phase: 0, velocity: 0, motion: 0, lap: -1, time: 0, reveal: 0, flash: 0, hovered: false, focused: false, visible: true };
    const pulsos: { origin: number; age: number }[] = [];
    const cor = { chave: "", rgb: BRANCO };
    let quadro = 0;
    let antes = performance.now();
    let vivo = true;
    let medir = false;

    const redimensionar = () => {
      e.width = bt.offsetWidth;
      e.height = bt.offsetHeight;
      e.dpr = Math.min(window.devicePixelRatio || 1, 2);
      tela.width = Math.max(1, Math.round((e.width + MARGEM * 2) * e.dpr));
      tela.height = Math.max(1, Math.round((e.height + MARGEM * 2) * e.dpr));
    };
    const posicao = (ev: PointerEvent): [number, number] => {
      const r = bt.getBoundingClientRect();
      return [(ev.clientX - r.left) * (r.width ? e.width / r.width : 1), (ev.clientY - r.top) * (r.height ? e.height / r.height : 1)];
    };
    const forma = (c: typeof cfg) => contorno(Math.max(1, e.width - c.thickness), Math.max(1, e.height - c.thickness), c.radius - c.thickness / 2);
    const linha = (x1: number, y1: number, x2: number, y2: number, w: number, s: string) => {
      ctx.lineWidth = w;
      ctx.strokeStyle = s;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    /** Rastro de `comp` px atras de `d`, sumindo para a cauda. */
    const rastro = (c: typeof cfg, f: Contorno, d: number, comp: number, sentido: number, forca: number, ponta = true) => {
      if (comp < 0.5 || forca <= 0) return;
      const n = limitar(Math.ceil(comp / 2), 2, 90);
      pontoEm(f, d);
      let x = ponto.x;
      let y = ponto.y;
      for (let i = 1; i <= n; i++) {
        pontoEm(f, d - sentido * comp * (i / n));
        const k = 1 - (i - 0.5) / n;
        const a = k * k * forca;
        const tom = misturar(cor.rgb, BRANCO, k ** 6 * 0.65);
        ctx.lineCap = ponta && i === 1 ? "round" : "butt";
        linha(x, y, ponto.x, ponto.y, 2 + 6 * c.glow, rgba(tom, a * 0.2 * c.glow));
        linha(x, y, ponto.x, ponto.y, c.thickness, rgba(tom, a));
        x = ponto.x;
        y = ponto.y;
      }
    };
    const brilho = (c: typeof cfg, x: number, y: number, forca: number) => {
      if (forca <= 0) return;
      const raio = 12 + 40 * c.glow;
      const g = ctx.createRadialGradient(x, y, 0, x, y, raio);
      const a = 0.4 * c.glow * forca;
      g.addColorStop(0, rgba(cor.rgb, a));
      g.addColorStop(0.2, rgba(cor.rgb, a * 0.4));
      g.addColorStop(0.5, rgba(cor.rgb, a * 0.1));
      g.addColorStop(1, rgba(cor.rgb, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - raio, y - raio, raio * 2, raio * 2);
    };
    const pintar = (c: typeof cfg, f: Contorno) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, tela.width, tela.height);
      if (e.width < 2 || e.height < 2) return;
      const o = (MARGEM + c.thickness / 2) * e.dpr;
      ctx.setTransform(e.dpr, 0, 0, e.dpr, o, o);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "butt";
      const total = f.total;
      const vel = Math.abs(e.motion);
      const sentido = e.motion >= 0 ? 1 : -1;
      const comp = Math.min(vel * c.trailLength * c.duration, total * 0.92, total * 0.6);
      const luz = e.reveal * (1 + 0.6 * e.flash);
      const contornoAceso = e.flash * 0.32;
      if (contornoAceso > 0.005) {
        ctx.lineWidth = c.thickness + 2 * c.glow;
        ctx.strokeStyle = rgba(cor.rgb, contornoAceso);
        ctx.beginPath();
        ctx.roundRect(0, 0, Math.max(1, e.width - c.thickness), Math.max(1, e.height - c.thickness), Math.max(0, f.r));
        ctx.stroke();
      }
      // Parada, a estrela vira um risquinho simetrico para os dois lados.
      const parada = limitar(1 - vel / Math.max(1, (total / c.duration) * 0.6), 0, 1) * Math.min(1, luz);
      const meio = (10 + 14 * c.glow + c.thickness * 2) * parada;
      rastro(c, f, e.phase, comp, sentido, Math.min(1, luz));
      if (parada > 0.01) {
        rastro(c, f, e.phase, meio, 1, parada, false);
        rastro(c, f, e.phase, meio, -1, parada, false);
      }
      pulsos.forEach((p) => {
        const a = (1 - p.age / 0.65) ** 2;
        const anda = (total / 2) * (1 - (1 - Math.min(1, p.age / 0.5)) ** 2);
        const cauda = Math.min(anda, total * 0.16);
        [1, -1].forEach((s) => {
          const d = p.origin + s * anda;
          rastro(c, f, d, cauda, s, a);
          pontoEm(f, d);
          brilho(c, ponto.x, ponto.y, a * 0.8);
        });
      });
      pontoEm(f, e.phase);
      brilho(c, ponto.x, ponto.y, Math.min(1.3, luz));
    };
    const passo = (t: number) => {
      quadro = 0;
      if (medir) {
        medir = false;
        redimensionar();
      }
      if (!vivo) return;
      const c = atual.current;
      const dt = Math.min(0.05, Math.max(0.001, (t - antes) / 1000));
      antes = t;
      e.time += dt;
      if (c.color !== cor.chave) {
        cor.chave = c.color;
        cor.rgb = lerCor(c.color);
      }
      const f = forma(c);
      const total = f.total;
      const alvoVel = reduzir ? 0 : total / c.duration;
      e.reveal += (1 - e.reveal) * (1 - Math.exp(-dt / 0.16));
      e.flash *= Math.exp(-dt / 0.22);
      e.velocity += (alvoVel - e.velocity) * (1 - Math.exp(-dt / 0.45));
      let extra = 0;
      if (e.lap >= 0) {
        const a = suave(Math.min(1, e.lap / VOLTA_S));
        e.lap += dt;
        extra = (suave(Math.min(1, e.lap / VOLTA_S)) - a) * total;
        if (e.lap >= VOLTA_S) e.lap = -1;
      }
      e.motion = e.velocity + extra / dt;
      e.phase = modulo(e.phase + e.velocity * dt + extra, total);
      for (let i = pulsos.length - 1; i >= 0; i--) if ((pulsos[i].age += dt) >= 0.65) pulsos.splice(i, 1);
      pintar(c, f);
      const animando = Math.abs(1 - e.reveal) > 0.002 || e.flash > 0.01 || pulsos.length > 0;
      const andando = Math.abs(e.motion) > 0.05 || alvoVel !== 0 || e.lap >= 0;
      if (e.visible && (animando || andando || e.hovered)) quadro = requestAnimationFrame(passo);
    };
    const tocar = () => {
      if (quadro || !vivo || !e.visible) return;
      antes = performance.now();
      quadro = requestAnimationFrame(passo);
    };
    acordar.current = tocar;
    const darVolta = () => {
      if (e.lap < 0 && !reduzir) e.lap = 0;
    };
    const entrar = () => {
      e.hovered = true;
      darVolta();
      tocar();
    };
    const sair = () => {
      e.hovered = false;
      tocar();
    };
    const pulso = (d: number) => {
      pulsos.push({ origin: d, age: 0 });
      if (pulsos.length > 4) pulsos.shift();
      e.flash = 1;
      tocar();
    };
    const apertar = (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      const c = atual.current;
      const [x, y] = posicao(ev);
      pulso(distanciaNoContorno(forma(c), x - c.thickness / 2, y - c.thickness / 2));
    };
    const clicarTeclado = (ev: MouseEvent) => ev.detail === 0 && pulso(e.phase);
    const focar = () => {
      e.focused = bt.matches(":focus-visible");
      if (e.focused) darVolta();
      tocar();
    };
    const desfocar = () => {
      e.focused = false;
      tocar();
    };
    const ro = new ResizeObserver(() => {
      medir = true;
      tocar();
    });
    ro.observe(bt);
    const io = new IntersectionObserver((es) => {
      e.visible = es.some((x) => x.isIntersecting);
      if (e.visible) tocar();
    });
    io.observe(bt);
    bt.addEventListener("pointerenter", entrar);
    bt.addEventListener("pointerleave", sair);
    bt.addEventListener("pointerdown", apertar);
    bt.addEventListener("click", clicarTeclado);
    bt.addEventListener("focus", focar);
    bt.addEventListener("blur", desfocar);
    medir = true;
    tocar();
    return () => {
      vivo = false;
      acordar.current = null;
      cancelAnimationFrame(quadro);
      ro.disconnect();
      io.disconnect();
      bt.removeEventListener("pointerenter", entrar);
      bt.removeEventListener("pointerleave", sair);
      bt.removeEventListener("pointerdown", apertar);
      bt.removeEventListener("click", clicarTeclado);
      bt.removeEventListener("focus", focar);
      bt.removeEventListener("blur", desfocar);
    };
  }, []);

  useEffect(() => {
    acordar.current?.();
  });

  return (
    <button
      ref={botaoRef}
      type={type}
      className={`star-border${className ? ` ${className}` : ""}`}
      style={
        {
          "--star-border-radius": `${cfg.radius}px`,
          "--star-border-thickness": `${cfg.thickness}px`,
          "--star-border-surface": backgroundColor,
          "--star-border-text": textColor,
          "--star-border-track": borderColor,
          ...style,
        } as CSSProperties
      }
      {...resto}
    >
      <canvas ref={telaRef} className="star-border__light" aria-hidden="true" />
      {children}
    </button>
  );
});

/** Botao do instalador (`Ba`): azul quando primario, escuro quando secundario. */
export function BotaoInst({ primario, children, ...p }: { primario?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <BotaoEstrela
      {...p}
      radius={14}
      thickness={1}
      duration={3.2}
      glow={primario ? 0.7 : 0.4}
      color={primario ? "#ffffff" : "#c9d4ff"}
      backgroundColor={primario ? "#1f6feb" : "#141416"}
      textColor="#ffffff"
      borderColor={primario ? "rgba(255,255,255,.28)" : "rgba(255,255,255,.12)"}
      className="inst-botao"
    >
      {children}
    </BotaoEstrela>
  );
}
