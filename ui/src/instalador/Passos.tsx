// Passos do instalador (`tie` + `eie`): troca de pagina com deslize e mola, altura animada e pontinhos
// de andamento. Portado so no que o instalador usa (pontos, sem moldura, sem rodape, indicadores
// desligados, passo controlado por fora); o original tem tambem numeros, barras e modo vertical.
import { Children, isValidElement, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";

const MOLA =
  "linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)";
const SAIDA = "cubic-bezier(0.22, 1, 0.36, 1)";
const mola = () => (typeof CSS !== "undefined" && CSS.supports?.("transition-timing-function", "linear(0, 1)") ? MOLA : "cubic-bezier(0.34, 1.4, 0.64, 1)");

const TEMA_ESCURO: Record<string, string> = {
  "--stepper-frame": "rgba(38, 35, 46, 0.66)",
  "--stepper-frame-edge": "rgba(255, 255, 255, 0.08)",
  "--stepper-frame-highlight": "rgba(255, 255, 255, 0.07)",
  "--stepper-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
  "--stepper-tile": "linear-gradient(180deg, #3a3644 0%, #27242f 100%)",
  "--stepper-tile-edge": "rgba(255, 255, 255, 0.07)",
  "--stepper-tile-highlight": "rgba(255, 255, 255, 0.12)",
  "--stepper-tile-shadow": "0 4px 10px -4px rgba(0, 0, 0, 0.7)",
  "--stepper-well": "rgba(255, 255, 255, 0.07)",
  "--stepper-track": "rgba(255, 255, 255, 0.1)",
  "--stepper-ink": "#f4f4f5",
  "--stepper-muted": "rgba(244, 244, 245, 0.55)",
  "--stepper-faint": "rgba(255, 255, 255, 0.22)",
  "--stepper-ring": "rgba(244, 244, 245, 0.3)",
  "--stepper-solid": "#f4f4f5",
  "--stepper-solid-ink": "#18181b",
  "--stepper-hover": "brightness(1.12)",
  "--stepper-hover-fill": "rgba(255, 255, 255, 0.04)",
  "--stepper-solid-hover": "brightness(0.9)",
  "--stepper-press": "brightness(0.85)",
};

/** Tinta legivel sobre a cor de destaque (luminancia relativa). */
function tintaSobre(cor: string) {
  let h = String(cor || "").trim().replace("#", "");
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#18181b" : "#ffffff";
}

export function Passo({ children }: { children: ReactNode }) {
  return <div className="stepper__step">{children}</div>;
}

interface Props {
  children: ReactNode;
  /** Passo atual, a partir de 1. */
  step: number;
  transition?: "slide" | "fade" | "none";
  accentColor?: string;
  width?: number | string;
  className?: string;
}

export function Passos({ children, step, transition = "slide", accentColor, width = 440, className = "" }: Props) {
  const passos = Children.toArray(children).filter(isValidElement) as ReactElement[];
  const total = passos.length;
  const atual = Math.min(total + 1, Math.max(1, Math.round(step)));
  const concluido = atual > total;
  const [troca, setTroca] = useState({ step: atual, previous: null as number | null, direction: 1, id: 0 });
  if (troca.step !== atual) setTroca({ step: atual, previous: troca.step, direction: atual > troca.step ? 1 : -1, id: troca.id + 1 });

  const vistaRef = useRef<HTMLDivElement>(null);
  const entraRef = useRef<HTMLDivElement>(null);
  const saiRef = useRef<HTMLDivElement>(null);
  const alturaAntes = useRef(0);

  useLayoutEffect(() => {
    const v = vistaRef.current;
    if (!v) return;
    alturaAntes.current = v.offsetHeight;
    const ro = new ResizeObserver(() => (alturaAntes.current = v.offsetHeight));
    ro.observe(v);
    return () => ro.disconnect();
  }, []);

  // Anima a troca: altura da vista, pagina nova entrando e a antiga saindo.
  useLayoutEffect(() => {
    if (troca.id === 0) return;
    const vista = vistaRef.current;
    const entra = entraRef.current;
    const sai = saiRef.current;
    const id = troca.id;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const modo = transition === "none" ? "none" : reduzir ? "fade" : transition;
    const limpar = () => setTroca((t) => (t.id === id ? { ...t, previous: null } : t));
    if (sai && entra && sai.contains(document.activeElement)) entra.focus({ preventScroll: true });
    if (!vista || typeof vista.animate !== "function" || modo === "none") {
      limpar();
      return;
    }
    for (const el of [vista, entra, sai]) el?.getAnimations().forEach((a) => a.cancel());
    const de = alturaAntes.current;
    const para = vista.offsetHeight;
    const curva = mola();
    if (Math.abs(de - para) > 0.5) vista.animate([{ height: `${de}px` }, { height: `${para}px` }], { duration: reduzir ? 200 : 560, easing: reduzir ? SAIDA : curva });
    const dist = modo === "slide" ? 36 : 0;
    if (entra) {
      if (dist) entra.animate([{ transform: `translateX(${troca.direction * dist}px)` }, { transform: "none" }], { duration: 560, easing: curva });
      entra.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    }
    if (sai) {
      sai.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "cubic-bezier(0.2, 0, 0.4, 1)", fill: "forwards" });
      sai.animate([{ transform: "none" }, { transform: `translateX(${-troca.direction * dist}px)` }], { duration: 200, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }).onfinish = limpar;
    } else limpar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [troca.id]);

  const pagina = (n: number) => (n > total ? null : passos[n - 1]);
  const estilo = {
    ...TEMA_ESCURO,
    "--stepper-radius": "24px",
    "--stepper-spring": MOLA,
    "--stepper-width": typeof width === "number" ? `${width}px` : width,
    ...(accentColor ? { "--stepper-solid": accentColor, "--stepper-solid-ink": tintaSobre(accentColor) } : {}),
  } as CSSProperties;

  return (
    <div className={`stepper stepper--horizontal ${className}`.trim()} data-completed={concluido ? "" : undefined} style={estilo}>
      <div className="stepper__header stepper__header--dots">
        <div className="stepper__dots">
          {passos.map((_, i) => {
            const n = i + 1;
            const st = concluido || n < atual ? "complete" : n === atual ? "active" : "upcoming";
            return (
              <button key={n} type="button" className="stepper__dot" data-status={st} aria-label={`Step ${n}`} aria-current={n === atual ? "step" : undefined} disabled>
                <span className="stepper__dot-mark" data-status={st} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="stepper__body">
        <div ref={vistaRef} className="stepper__viewport" aria-live="polite">
          {troca.previous !== null && (
            <div key={troca.id - 1} ref={saiRef} className="stepper__pane stepper__pane--leaving" aria-hidden="true">
              {pagina(troca.previous)}
            </div>
          )}
          <div key={troca.id} ref={entraRef} className="stepper__pane" tabIndex={-1}>
            {pagina(troca.step)}
          </div>
        </div>
      </div>
    </div>
  );
}
