// Trilho lateral de apps quando um app esta aberto (`see`): botao Inicio, separador e um botao por app,
// com a pilula do atual deslizando entre eles. a lista rola por dentro com o fade do Download Media Tool
// (a borda fica no `nav`, fora da mascara).
import { motion, stagger, useAnimate } from "motion/react";
import { useEffect, useRef } from "react";
import type { Projeto } from "../lib/projetos";
import { mola } from "../lib/movimento";
import { ESTILO_FADE, useFadeDeRolagem } from "../lib/useFadeDeRolagem";
import { Icone, IconeDoApp } from "../ui/Icones";

interface Props {
  projects: Projeto[];
  current: string;
  live: Record<string, boolean>;
  onPick: (id: string) => void;
  onHome: () => void;
}

export function Trilho({ projects, current, live, onPick, onHome }: Props) {
  const rolagem = useFadeDeRolagem<HTMLDivElement>(40, projects.length);
  // Ao trocar de app, uma onda percorre os icones a partir do escolhido (pedido 2026-12-08).
  const [escopo, animar] = useAnimate<HTMLElement>();
  const anterior = useRef(current);
  useEffect(() => {
    if (anterior.current === current) return;
    anterior.current = current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const de = Math.max(0, projects.findIndex((p) => p.id === current));
    animar(".onda", { y: [0, -5, 0] }, { duration: 0.42, ease: "easeInOut", delay: stagger(0.045, { from: de }) });
  }, [current, projects, animar]);
  return (
    <motion.nav
      ref={escopo}
      className="apprail"
      aria-label="Apps"
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0, transition: mola.entrance }}
      exit={{ opacity: 0, x: -16, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1], delay: 0.08 } }}
    >
      <div ref={rolagem} className="apprail-rolagem" style={ESTILO_FADE}>
        <button className="rail-btn" data-tip="Início" data-tip-side="right" aria-label="Início" onClick={onHome}>
          <span className="ico">{Icone.grid}</span>
        </button>
        <hr />
        {projects.map((p, n) => {
          const atual = p.id === current;
          return (
            // Entrada: cada botao surge de cima para baixo, um depois do outro; saida no sentido inverso.
            <motion.button
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0, transition: { type: "spring", duration: 0.5, bounce: 0.3, delay: 0.1 + n * 0.05 } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12, delay: (projects.length - n) * 0.02 } }}
              key={p.id}
              className={`rail-btn${live[p.id] ? " is-live" : ""}`}
              data-tip={p.name}
              data-tip-letras=""
              data-tip-side="right"
              aria-label={`${p.name}${live[p.id] ? " (ativo)" : ""}`}
              aria-current={atual ? "true" : undefined}
              onClick={() => onPick(p.id)}
            >
              {atual && <motion.span layoutId="rail-active" className="rail-active" transition={mola.interactive} />}
              <motion.span className="ico onda" animate={{ scale: atual ? 1.15 : 1 }} transition={mola.snappy}>
                <IconeDoApp glyph={p.glyph} size={24} stroke={1.4} />
              </motion.span>
              {live[p.id] && <motion.i className="live-dot" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={mola.pulse} />}
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
}
