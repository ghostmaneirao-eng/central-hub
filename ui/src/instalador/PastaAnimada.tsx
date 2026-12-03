// Pasta com papeis (`Qie`, modo "flap"), usada no instalador para mostrar o que vem no app: os papeis
// ficam espiando para fora da pasta; ao passar o mouse eles sobem um pouco e, ao clicar, a aba da frente
// abaixa e os papeis se abrem em leque.
//
// PORTE SIMPLIFICADO: o original (~1.000 linhas) tem fisica de mola propria por quadro, arrastar papeis
// para fora, zoom no clique, inclinacao com o mouse, modo "livro" e o vidro em WebGL. Aqui ficaram so as
// posicoes de cada fase (mesmas formulas de `Jie`) e a aba (`Uie`), animadas por transicao CSS com mola.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Posicao de repouso de cada papel (deslocamento em x, quanto sobe e giro). */
const REPOUSO = [
  { x: 0.16, rise: 0, r: 3 },
  { x: -0.17, rise: 0.05, r: -3.5 },
  { x: 0, rise: 0.1, r: 0.5 },
  { x: 0.25, rise: 0.08, r: 5 },
  { x: -0.25, rise: 0.09, r: -5.5 },
  { x: 0.08, rise: 0.12, r: 1.5 },
];
const GIRO_ABERTO = [4, -5, 3, -6, 5, -3];
const ALTURA_ABERTO = [0.03, -0.04, 0.05, -0.02, 0.04, -0.05];
/** Angulo da aba da frente por fase. */
const ABA = { open: -64, peek: -15, rest: 0 };
const MAX_PAPEIS = 6;
const MOLA =
  "linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)";
type Fase = keyof typeof ABA;

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Medidas da pasta (`Bie`, modo flap). */
function geometria(escala: number, larguraRotulo: number, temRotulo: boolean) {
  const w = 224 * escala;
  const h = 176 * escala;
  const tabH = 20 * escala;
  const r = 12 * escala;
  const ombro = tabH * 0.75;
  const frontTop = tabH + h * 0.3;
  const maxAba = w - r - r - ombro * 2 - 10 * escala;
  const tabW = limitar(temRotulo ? larguraRotulo + 14 * escala + ombro : w * 0.34, Math.min(w * 0.3, maxAba), maxAba);
  const tabX = w - r - 5 * escala - ombro - tabW;
  const docW = w * 0.54;
  return { escala, w, h, tabH, r, ombro, tabW, tabX, frontTop, frontH: tabH + h - frontTop, docW, docH: docW * 1.22 };
}
type Geo = ReturnType<typeof geometria>;

/** Contorno do fundo da pasta com a orelha da aba (`fO`). */
function contorno(g: Geo) {
  const { w, h, tabX: x, tabW: a, tabH: t, ombro: o, r } = g;
  const b = t + h;
  return [
    `M 0 ${t + r}`,
    `Q 0 ${t} ${r} ${t}`,
    `L ${x - o} ${t}`,
    `C ${x} ${t} ${x} 0 ${x + o} 0`,
    `L ${x + a - o} 0`,
    `C ${x + a} 0 ${x + a} ${t} ${x + a + o} ${t}`,
    `L ${w - r} ${t}`,
    `Q ${w} ${t} ${w} ${t + r}`,
    `L ${w} ${b - r}`,
    `Q ${w} ${b} ${w - r} ${b}`,
    `L ${r} ${b}`,
    `Q 0 ${b} 0 ${b - r}`,
    "Z",
  ].join(" ");
}

/** Onde fica o papel `i` de `n` em cada fase (`Jie`, layout "spread"). */
function alvo(i: number, n: number, fase: Fase, g: Geo) {
  const p = REPOUSO[i] ?? REPOUSO[REPOUSO.length - 1];
  const base = g.tabH + g.h - 5 * g.escala - g.docH / 2;
  if (fase === "open") {
    const vao = 12 * g.escala;
    const s = Math.min(0.94, (g.w * 2.3 - vao * (n - 1)) / (n * g.docW));
    const passo = g.docW * s + vao;
    return { x: g.w / 2 + (i - (n - 1) / 2) * passo, y: g.tabH - g.h * 0.02 + ALTURA_ABERTO[i] * g.h * 0.7, r: GIRO_ABERTO[i] * 0.55, s };
  }
  const k = fase === "peek" ? 1.3 : 1;
  const x = g.w / 2 + p.x * g.w * k;
  if (fase === "rest") return { x, y: base - p.rise * g.h, r: p.r, s: 1 };
  return { x, y: base - (p.rise + 0.1) * g.h, r: p.r * 1.6, s: 1 };
}

const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return Number.isNaN(n) ? [61, 139, 255] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mistura = (c: number[], d: number[], t: number) => c.map((v, i) => Math.round(v + (d[i] - v) * t));
const css = (c: number[]) => `rgb(${c.join(", ")})`;

interface Props {
  label: string;
  items: ReactNode[];
  color?: string;
  size?: number;
  onOpenChange?: (aberta: boolean) => void;
}

export function PastaAnimada({ label, items, color = "#3b9cff", size = 1, onOpenChange }: Props) {
  const [aberta, setAberta] = useState(false);
  const [hover, setHover] = useState(false);
  const [larguraRotulo, setLarguraRotulo] = useState(0);
  const medida = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = medida.current;
    if (!el) return;
    const ler = () => setLarguraRotulo(el.offsetWidth);
    ler();
    void document.fonts?.ready.then(ler);
  }, [label]);

  const g = geometria(Math.max(0.3, size), larguraRotulo, !!label);
  const papeis = items.slice(0, MAX_PAPEIS);
  const fase: Fase = aberta ? "open" : hover ? "peek" : "rest";
  const caminho = contorno(g);
  const cor = rgb(color);
  const reduzir = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const transicao = reduzir ? "none" : `transform 640ms ${MOLA}`;
  const alternar = () => {
    setAberta((a) => {
      onOpenChange?.(!a);
      return !a;
    });
  };
  const estilo = {
    "--folder-rgb": cor.join(", "),
    "--folder-base": css(cor),
    "--folder-front-top": css(mistura(cor, [255, 255, 255], 0.12)),
    "--folder-front-bottom": css(mistura(cor, [0, 0, 0], 0.06)),
    "--folder-inside-top": css(mistura(cor, [0, 0, 0], 0.35)),
    "--folder-inside-bottom": css(mistura(cor, [0, 0, 0], 0.2)),
    "--folder-tab-ink": "rgba(255, 255, 255, 0.92)",
    "--folder-paper": "rgb(255, 255, 255)",
    "--folder-paper-ink": css(mistura([255, 255, 255], [0, 0, 0], 0.11)),
    "--folder-paper-ink-strong": css(mistura([255, 255, 255], [0, 0, 0], 0.28)),
    "--folder-paper-text": css(mistura([255, 255, 255], [0, 0, 0], 0.72)),
    "--folder-w": `${g.w}px`,
    "--folder-h": `${g.h}px`,
    "--folder-tab-h": `${g.tabH}px`,
    "--folder-front-y": `${g.frontTop}px`,
    "--folder-front-h": `${g.frontH}px`,
    "--folder-r": `${g.r}px`,
    "--folder-front-radius": `${g.r}px`,
    "--folder-doc-w": `${g.docW}px`,
    "--folder-doc-h": `${g.docH}px`,
    "--folder-frost": `${4 * g.escala}px`,
    "--folder-depth": "900px",
    "--folder-scale": g.escala,
  } as CSSProperties;
  const levanta = hover && !aberta ? 1.012 : 1;

  return (
    <div className="folder-root" data-mode="flap" data-variant="solid" data-theme="dark" data-open={aberta ? "" : undefined} style={estilo}>
      <div
        className="folder-stage"
        role="button"
        tabIndex={0}
        aria-expanded={aberta}
        aria-label={`${label} folder`}
        onClick={alternar}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            alternar();
          }
        }}
        style={{ transform: `scale(${levanta})`, transition: transicao }}
      >
        <span className="folder-layer folder-ground" aria-hidden="true" style={{ transform: `translateY(${g.tabH + g.h}px)` }} />
        <div className="folder-layer folder-back" aria-hidden="true" style={{ ["--folder-label" as string]: String(1 - limitar((-ABA[fase] - 18) / 26, 0, 1)) }}>
          <div className="folder-back-fill" style={{ clipPath: `path('${caminho}')` }} />
          <svg className="folder-back-rim" width={g.w} height={g.tabH + g.h} viewBox={`0 0 ${g.w} ${g.tabH + g.h}`}>
            <path className="folder-focus" d={caminho} />
          </svg>
          {label && (
            <span className="folder-tab-text" style={{ left: g.tabX, width: g.tabW }}>
              {label}
            </span>
          )}
        </div>
        {papeis.map((p, i) => {
          const a = alvo(i, papeis.length, fase, g);
          return (
            <div
              key={i}
              className="folder-layer folder-item"
              data-folder-item={i}
              style={{
                zIndex: 10 + papeis.length - i,
                transform: `translate3d(${a.x - g.docW / 2}px, ${a.y - g.docH / 2}px, ${3 * g.escala}px) rotate(${a.r}deg) scale(${a.s})`,
                transition: reduzir ? "none" : `transform 640ms ${MOLA} ${aberta ? i * 45 : i * 30}ms`,
              }}
            >
              {p}
            </div>
          );
        })}
        <div
          className="folder-layer folder-front"
          data-face="outer"
          aria-hidden="true"
          style={{
            zIndex: 40,
            transformOrigin: `0 ${g.frontH}px`,
            transform: `translate3d(0, ${g.frontTop}px, ${2 * g.escala}px) rotateX(${ABA[fase]}deg)`,
            transition: transicao,
          }}
        >
          <div className="folder-face folder-face-outer" />
        </div>
      </div>
      {label && (
        <span ref={medida} className="folder-tab-text folder-measure" aria-hidden="true">
          {label}
        </span>
      )}
    </div>
  );
}
