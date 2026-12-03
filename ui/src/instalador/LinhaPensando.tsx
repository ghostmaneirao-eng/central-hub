// "Pensando…" do instalador (`Aie`): rotulo que respira com brilho correndo, cronometro e a lista de
// passos (o ultimo pulsa enquanto trabalha). Ao terminar, troca para o rotulo de feito com o tempo.
// Portado no que o instalador usa: sem recolher, glifo de brilho, sempre aberto.
import { animate } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { HUGE, IconeHuge } from "../ui/IconesHuge";

const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];
const EASE_RESPIRA: [number, number, number, number] = [0.77, 0, 0.175, 1];
const GLIFO_PARADO = 0.55;
const tempoCurto = (d: number) => (d < 600 ? `${(d / 10).toFixed(1)}s` : `${Math.floor(d / 600)}m ${((d % 600) / 10).toFixed(1)}s`);
const tempoFalado = (d: number) => (d < 600 ? `${(d / 10).toFixed(1)} seconds` : `${Math.floor(d / 600)} minutes ${((d % 600) / 10).toFixed(1)} seconds`);

interface Props {
  label: string;
  doneLabel: string;
  steps: string[];
  working: boolean;
  color?: string;
  fontSize?: number;
  className?: string;
}

export function LinhaPensando({ label, doneLabel, steps, working, color = "currentColor", fontSize = 16, className = "" }: Props) {
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const profundidade = reduzir ? 0.2 : 0.45;
  const periodo = reduzir ? 2.4 : 1.6;
  const piso = 1 - profundidade;
  const brilha = !reduzir;
  const glifo = useRef<HTMLSpanElement>(null);
  const respiro = useRef<HTMLSpanElement>(null);
  const cronometro = useRef<HTMLSpanElement>(null);
  const rotulo = useRef<HTMLSpanElement>(null);
  const textoAtivo = useRef<HTMLSpanElement>(null);
  const textoFeito = useRef<HTMLSpanElement>(null);
  const decimos = useRef(0);
  const trabalhavaAntes = useRef(working);
  const [anuncio, setAnuncio] = useState(label);

  // Respiracao do glifo e do texto enquanto trabalha; ao terminar, assenta.
  useEffect(() => {
    const g = glifo.current;
    const t = respiro.current;
    if (!t) return;
    const anims: { stop: () => void }[] = [];
    let parou = false;
    const respirar = (el: HTMLElement, atraso: number) => animate(el, { opacity: [piso, 1, piso] }, { duration: periodo, ease: EASE_RESPIRA, repeat: Infinity, delay: atraso });
    if (working) {
      if (brilha) anims.push(animate(t, { opacity: 1 }, { duration: 0.2, ease: EASE }));
      if (g) {
        const a = animate(g, { opacity: piso }, { duration: 0.2, ease: EASE });
        anims.push(a);
        a.then(() => {
          if (parou) return;
          anims.push(respirar(g, 0));
          if (!brilha) anims.push(respirar(t, 0.14));
        });
      } else if (!brilha) anims.push(respirar(t, 0.14));
    } else {
      if (g) anims.push(animate(g, { opacity: GLIFO_PARADO }, { duration: 0.35, ease: EASE }));
      anims.push(animate(t, { opacity: 1 }, { duration: 0.35, ease: EASE }));
    }
    return () => {
      parou = true;
      anims.forEach((a) => a.stop());
    };
  }, [working, periodo, piso, brilha]);

  // Cronometro (decimos de segundo) enquanto trabalha.
  useLayoutEffect(() => {
    if (!working) return;
    const t0 = performance.now();
    const marcar = (d: number) => {
      decimos.current = d;
      if (cronometro.current) cronometro.current.textContent = tempoCurto(d);
    };
    marcar(0);
    const id = setInterval(() => marcar(Math.floor((performance.now() - t0) / 100)), 100);
    return () => clearInterval(id);
  }, [working]);

  // O cronometro fica encostado no fim do texto visivel (desliza quando o texto troca).
  useLayoutEffect(() => {
    const c = cronometro.current;
    const r = rotulo.current;
    if (!c || !r) return;
    const encostar = (suave: boolean) => {
      const alvo = working ? textoAtivo.current : textoFeito.current;
      if (!alvo) return;
      if (!suave) c.style.transition = "none";
      c.style.transform = `translateX(${alvo.offsetWidth - r.offsetWidth}px)`;
      if (!suave) {
        void c.offsetWidth;
        c.style.transition = "";
      }
    };
    encostar(trabalhavaAntes.current !== working);
    trabalhavaAntes.current = working;
    const ro = new ResizeObserver(() => encostar(false));
    if (textoAtivo.current) ro.observe(textoAtivo.current);
    if (textoFeito.current) ro.observe(textoFeito.current);
    return () => ro.disconnect();
  }, [working, label, doneLabel, fontSize]);

  useEffect(() => {
    setAnuncio(working ? label : `${doneLabel} ${tempoFalado(decimos.current)}`);
  }, [working, label, doneLabel]);

  return (
    <div
      className={`thought-line${className ? ` ${className}` : ""}`}
      data-working={working ? "" : undefined}
      data-open={steps.length ? "" : undefined}
      style={{ "--tl-font": `${fontSize}px`, "--tl-color": color, "--tl-glyph": color, "--tl-settle": "350ms", "--tl-blur": "2px", "--tl-shimmer": "1.8s" } as CSSProperties}
    >
      <div className="thought-line__head">
        <span ref={glifo} className="thought-line__glyph" aria-hidden="true">
          <IconeHuge icon={HUGE.brilho} size="100%" strokeWidth={2} />
        </span>
        <span ref={rotulo} className="thought-line__label" aria-hidden="true">
          <span ref={textoAtivo} className="thought-line__text" data-active={working ? "" : undefined}>
            <span ref={respiro} className="thought-line__breath" data-shimmer={brilha ? "" : undefined}>
              {label}
            </span>
          </span>
          <span ref={textoFeito} className="thought-line__text thought-line__text--done" data-active={working ? undefined : ""}>
            {doneLabel}
          </span>
        </span>
        <span ref={cronometro} className="thought-line__timer" data-done={working ? undefined : ""} aria-hidden="true">
          0.0s
        </span>
        <span className="thought-line__sr" role="status">
          {anuncio}
        </span>
      </div>
      {steps.length > 0 && (
        <div className="thought-line__trace" data-open="">
          <div className="thought-line__fold">
            <div className="thought-line__steps">
              {steps.map((p, i) => {
                const feito = !working || i < steps.length - 1;
                return (
                  <div key={`${i}-${p}`} className="thought-line__step" data-done={feito ? "" : undefined}>
                    <span className="thought-line__mark" aria-hidden="true">
                      {feito ? <IconeHuge icon={HUGE.check} size="1em" strokeWidth={2.5} /> : <i className="thought-line__pulse" />}
                    </span>
                    <span className="thought-line__step-text">{p}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
