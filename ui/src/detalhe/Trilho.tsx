// Trilho lateral de apps quando um app esta aberto (`see`): botao Inicio, separador e um botao por app,
// com a pilula do atual deslizando entre eles. a lista rola por dentro com o fade do Download Media Tool
// (a borda fica no `nav`, fora da mascara).
import { motion } from "motion/react";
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
  return (
    <motion.nav
      className="apprail"
      aria-label="Apps"
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0, transition: mola.entrance }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.15, ease: "easeOut" } }}
    >
      <div ref={rolagem} className="apprail-rolagem" style={ESTILO_FADE}>
        <button className="rail-btn" data-tip="Início" data-tip-side="right" aria-label="Início" onClick={onHome}>
          <span className="ico">{Icone.grid}</span>
        </button>
        <hr />
        {projects.map((p) => {
          const atual = p.id === current;
          return (
            <button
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
              <motion.span className="ico" animate={{ scale: atual ? 1.15 : 1 }} transition={mola.snappy}>
                <IconeDoApp glyph={p.glyph} size={24} stroke={1.4} />
              </motion.span>
              {live[p.id] && <motion.i className="live-dot" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={mola.pulse} />}
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
}
