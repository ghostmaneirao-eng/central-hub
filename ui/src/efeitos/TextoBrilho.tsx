// Texto com uma faixa de brilho que passa por ele.
// Portado so o que a Central usa: uma passada quando aparece na tela (trigger "view"), uma faixa, sem
// brilho extra, seguir o mouse ou loop. A faixa e um gradiente com 12 paradas misturadas em espaco
// linear (gama 2,2) e desliza com curva "smooth" em `speed` segundos.
import { useEffect, useRef, type CSSProperties } from "react";

const PARADAS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const suave = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

let ctx: CanvasRenderingContext2D | null = null;
/** Cor CSS -> [r, g, b, a] (0..255, a 0..1). */
const rgba = (cor: string): [number, number, number, number] | null => {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#000000";
  ctx.fillStyle = cor;
  const s = String(ctx.fillStyle);
  if (s.startsWith("#")) return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
  const n = s.match(/[\d.]+/g);
  return !n || n.length < 3 ? null : [Number(n[0]), Number(n[1]), Number(n[2]), n.length > 3 ? Number(n[3]) : 1];
};

/** Mistura duas cores em espaco linear (gama 2,2), como o original. */
const misturar = (a: number[], b: number[], t: number) => {
  const lin = (x: number, y: number) => Math.round(Math.pow(Math.pow(x / 255, 2.2) * (1 - t) + Math.pow(y / 255, 2.2) * t, 1 / 2.2) * 255);
  const alfa = a[3] * (1 - t) + b[3] * t;
  if (alfa <= 0) return "rgba(0, 0, 0, 0)";
  const pond = (x: number, y: number) => (x * a[3] * (1 - t) + y * b[3] * t) / alfa;
  const c = (i: number) => (a[3] === b[3] ? lin(a[i], b[i]) : Math.round(pond(a[i], b[i])));
  return `rgba(${c(0)}, ${c(1)}, ${c(2)}, ${Math.round(alfa * 1000) / 1000})`;
};

interface Props {
  text: string;
  color?: string;
  shineColor?: string;
  speed?: number;
  angle?: number;
  shineWidth?: number;
  softness?: number;
  direction?: "left" | "right";
  className?: string;
  style?: CSSProperties;
}

export function TextoBrilho({ text, color = "#b5b5b5", shineColor = "#ffffff", speed = 2, angle = 120, shineWidth = 40, softness = 0.8, direction = "left", className = "", style }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base = rgba(color);
    const brilho = rgba(shineColor);
    const plano = `linear-gradient(${color}, ${color})`;
    if (!base || !brilho || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.backgroundImage = plano;
      return;
    }
    const largura = limitar(shineWidth, 2, 200);
    const suavidade = limitar(softness, 0, 1);
    const sinal = direction === "right" ? 1 : -1;
    const margem = largura / 2 + 2;
    const inicio = sinal > 0 ? -margem : 100 + margem;
    const fim = sinal > 0 ? 100 + margem : -margem;

    const gradiente = (pos: number) => {
      const meia = largura / 2;
      const miolo = meia * (1 - suavidade);
      const borda = meia - miolo;
      const pontos: [number, number][] = [];
      for (const lado of [-1, 1])
        for (const p of PARADAS) pontos.push([pos + lado * (miolo + borda * (1 - p)), p * p * (3 - 2 * p)]);
      pontos.sort((x, y) => x[0] - y[0]);
      const meio = pontos.map(([x, t]) => `${misturar(base, brilho, t)} ${x.toFixed(2)}%`).join(", ");
      return `linear-gradient(${angle}deg, ${misturar(base, brilho, 0)} 0%, ${meio}, ${misturar(base, brilho, 0)} 100%)`;
    };

    let raf = 0;
    let comeco = 0;
    const quadro = (t: number) => {
      comeco ||= t;
      const p = limitar((t - comeco) / (Math.max(0.1, speed) * 1000), 0, 1);
      el.style.backgroundImage = gradiente(inicio + (fim - inicio) * suave(p));
      if (p < 1) raf = requestAnimationFrame(quadro);
      else el.style.backgroundImage = plano;
    };
    el.style.backgroundImage = plano;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        io.disconnect();
        raf = requestAnimationFrame(quadro);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [color, shineColor, speed, angle, shineWidth, softness, direction]);

  return (
    <span ref={ref} className={`shiny-text${className ? ` ${className}` : ""}`} style={{ backgroundImage: `linear-gradient(${color}, ${color})`, ...style }}>
      {text}
    </span>
  );
}
