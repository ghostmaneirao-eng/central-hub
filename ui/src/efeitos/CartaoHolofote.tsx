// Cartao com holofote (`mne`): uma luz circular segue o mouse (e o foco do teclado), mais forte de perto
// (`proximity`), com brilho na borda e um "flare" ao apertar. Gradientes com 15 paradas misturados por
// color-mix. Portado o caminho usado pela Central: forma "circle", sem luz ambiente.
import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

const TEMAS = {
  dark: { surface: "#111111", border: "rgba(255, 255, 255, 0.08)", shadow: "0 24px 48px -24px rgba(0, 0, 0, 0.6)", light: "#ffffff", fill: 1, edge: 1 },
  light: {
    surface: "#ffffff",
    border: "rgba(24, 24, 27, 0.1)",
    shadow: "0 1px 2px rgba(24, 24, 27, 0.04), 0 18px 40px -20px rgba(24, 24, 27, 0.16)",
    light: "#18181b",
    fill: 0.28,
    edge: 0.7,
  },
};
const RUIDO = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Paradas do gradiente: queda suave (softness 0) ate gaussiana (1). */
const paradas = (cor: string, softness: number) => {
  const s = limitar(softness, 0, 1);
  const inicio = (1 - s) ** 1.5 * 0.85;
  const p = (a: number, pos: number) => `color-mix(in srgb, ${cor} ${(a * 100).toFixed(2)}%, transparent) ${(pos * 100).toFixed(2)}%`;
  const lista = [p(1, 0)];
  for (let i = 0; i <= 14; i++) {
    const pos = inicio + ((1 - inicio) * i) / 14;
    const h = (pos - inicio) / (1 - inicio);
    const liso = 1 - h * h * (3 - 2 * h);
    const gauss = Math.exp(-4.6 * h * h) * (1 - h ** 6);
    lista.push(p(liso + (gauss - liso) * s, pos));
  }
  return lista.join(", ");
};

interface Props extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  spotlightColor?: string;
  intensity?: number;
  spotlightSize?: number;
  softness?: number;
  borderGlow?: number;
  proximity?: number;
  smoothing?: number;
  flare?: boolean;
  grain?: number;
  theme?: keyof typeof TEMAS;
}

export function CartaoHolofote({
  children,
  className = "",
  style,
  spotlightColor,
  intensity = 0.15,
  spotlightSize = 240,
  softness = 0.7,
  borderGlow = 0.6,
  proximity = 80,
  smoothing = 0.3,
  flare = true,
  grain = 0,
  theme = "dark",
  ...resto
}: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const luz = useRef<HTMLSpanElement>(null);
  const grao = useRef<HTMLSpanElement>(null);
  const borda = useRef<HTMLSpanElement>(null);
  const acordarRef = useRef<(() => void) | null>(null);
  const t = TEMAS[theme] ?? TEMAS.dark;
  const cor = spotlightColor ?? t.light;
  const cfg = {
    fill: paradas(cor, softness),
    edge: paradas(cor, 1),
    size: Math.max(20, spotlightSize),
    intensity: limitar(intensity, 0, 1) * t.fill,
    borderGlow: limitar(borderGlow, 0, 1) * t.edge,
    proximity: Math.max(0, proximity),
    smoothing: limitar(smoothing, 0, 1),
    flare,
    grain: limitar(grain, 0, 1),
  };
  const atual = useRef(cfg);
  atual.current = cfg;
  useEffect(() => {
    acordarRef.current?.();
  });

  useEffect(() => {
    const el = caixa.current;
    const L = luz.current;
    const G = grao.current;
    const B = borda.current;
    if (!el || !L || !G || !B) return;
    const pouco = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const s = { x: 0, y: 0, presenca: 0, flare: 0, apertado: false, visivel: true };
    const mouse = { x: 0, y: 0, ativo: false };
    const ultimo = { luz: "", borda: "", grao: "" };
    let foco: Element | null = null;
    let raf = 0;
    let antes = 0;
    let vivo = true;
    const gradiente = (r: number, x: number, y: number, stops: string) => `radial-gradient(circle ${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px, ${stops})`;

    const pintar = (c: typeof cfg) => {
      const r = c.size * (1 + 0.2 * s.flare);
      const ganho = 1 + 0.7 * s.flare;
      const gl = gradiente(r, s.x, s.y, c.fill);
      const gb = gradiente(r * 0.6, s.x, s.y, c.edge);
      if (gl !== ultimo.luz) L.style.background = ultimo.luz = gl;
      if (gb !== ultimo.borda) B.style.background = ultimo.borda = gb;
      L.style.opacity = String(Math.min(1, s.presenca * c.intensity * ganho));
      B.style.opacity = String(Math.min(1, s.presenca * c.borderGlow * ganho));
      const mg = c.grain > 0 ? gradiente(r, s.x, s.y, "#000 0%, transparent 100%") : "none";
      if (mg !== ultimo.grao) {
        ultimo.grao = mg;
        G.style.webkitMaskImage = mg;
        G.style.maskImage = mg;
      }
      G.style.opacity = String(s.presenca * c.grain);
    };

    const quadro = (agora: number) => {
      raf = 0;
      if (!vivo) return;
      const c = atual.current;
      const dt = Math.min(0.05, Math.max(0.001, (agora - antes) / 1000));
      antes = agora;
      const r = el.getBoundingClientRect();
      let x = s.x;
      let y = s.y;
      let alvo = 0;
      if (foco && el.contains(foco)) {
        const f = foco.getBoundingClientRect();
        x = f.left + f.width / 2 - r.left;
        y = f.top + f.height / 2 - r.top;
        alvo = 1;
      } else if (mouse.ativo) {
        x = mouse.x - r.left;
        y = mouse.y - r.top;
        const fora = Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height));
        if (fora === 0) alvo = 1;
        else if (c.proximity > 0) alvo = Math.max(0, 1 - fora / c.proximity) ** 2;
      }
      if (s.presenca < 0.02 && alvo > 0) {
        s.x = x;
        s.y = y;
      }
      const k = pouco || c.smoothing === 0 ? 1 : 1 - Math.exp(-dt / (0.015 + c.smoothing * 0.22));
      s.x += (x - s.x) * k;
      s.y += (y - s.y) * k;
      const kp = pouco ? 1 : 1 - Math.exp(-dt / (alvo > s.presenca ? 0.1 : 0.32));
      s.presenca += (alvo - s.presenca) * kp;
      if (Math.abs(alvo - s.presenca) < 0.002) s.presenca = alvo;
      const fl = s.apertado && c.flare && !pouco ? 1 : 0;
      s.flare += (fl - s.flare) * (1 - Math.exp(-dt / (fl ? 0.05 : 0.28)));
      if (Math.abs(fl - s.flare) < 0.002) s.flare = fl;
      pintar(c);
      const parado = Math.abs(x - s.x) <= 0.1 && Math.abs(y - s.y) <= 0.1 && s.presenca === alvo && s.flare === fl;
      if (!parado) raf = requestAnimationFrame(quadro);
    };
    const acordar = () => {
      if (!raf && vivo) {
        antes = performance.now();
        raf = requestAnimationFrame(quadro);
      }
    };
    acordarRef.current = acordar;

    const mover = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.ativo = true;
      if (s.presenca > 0 || atual.current.proximity > 0 || el.contains(e.target as Node)) acordar();
    };
    const saiuDaJanela = (e: PointerEvent) => {
      if (!e.relatedTarget) {
        mouse.ativo = false;
        acordar();
      }
    };
    const apertar = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.ativo = true;
      s.apertado = true;
      acordar();
    };
    const soltar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") mouse.ativo = false;
      if (!(!s.apertado && e.pointerType === "mouse")) {
        s.apertado = false;
        acordar();
      }
    };
    const focoEntra = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(":focus-visible")) {
        foco = e.target;
        acordar();
      }
    };
    const focoSai = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node)) {
        foco = null;
        acordar();
      }
    };
    const rolar = () => {
      if (mouse.ativo || s.presenca > 0) acordar();
    };
    const io = new IntersectionObserver((es) => {
      s.visivel = es.some((x) => x.isIntersecting);
      if (s.visivel) acordar();
    });
    io.observe(el);
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    window.addEventListener("scroll", rolar, { capture: true, passive: true });
    document.addEventListener("pointerout", saiuDaJanela);
    el.addEventListener("pointerdown", apertar);
    el.addEventListener("focusin", focoEntra);
    el.addEventListener("focusout", focoSai);
    acordar();
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      window.removeEventListener("scroll", rolar, { capture: true });
      document.removeEventListener("pointerout", saiuDaJanela);
      el.removeEventListener("pointerdown", apertar);
      el.removeEventListener("focusin", focoEntra);
      el.removeEventListener("focusout", focoSai);
      acordarRef.current = null;
    };
  }, []);

  return (
    <div
      ref={caixa}
      className={`spotlight-card${className ? ` ${className}` : ""}`}
      style={{ "--spotlight-card-surface": t.surface, "--spotlight-card-border": t.border, "--spotlight-card-shadow": t.shadow, ...style } as CSSProperties}
      {...resto}
    >
      <span ref={luz} className="spotlight-card__light" aria-hidden="true" />
      <span ref={grao} className="spotlight-card__grain" style={{ backgroundImage: RUIDO }} aria-hidden="true" />
      {children}
      <span className="spotlight-card__border" aria-hidden="true" />
      <span ref={borda} className="spotlight-card__edge" aria-hidden="true" />
    </div>
  );
}
