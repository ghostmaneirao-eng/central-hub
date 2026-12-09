// Aviso no rodape (`Vne`): some sozinho em 3,6 s; o mouse em cima pausa a contagem.
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { mola } from "../lib/movimento";

const DURACAO = 3600;

export function Aviso({ text, onDone }: { text: string; onDone: () => void }) {
  const [pausado, setPausado] = useState(false);
  const resta = useRef(DURACAO);
  useEffect(() => {
    if (pausado) return;
    const inicio = performance.now();
    const t = window.setTimeout(onDone, resta.current);
    return () => {
      clearTimeout(t);
      resta.current = Math.max(0, resta.current - (performance.now() - inicio));
    };
  }, [pausado, onDone]);

  return (
    <motion.div
      layout
      className="toast"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: mola.snappy }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      {text}
      <span className="toast-bar" style={{ animation: `toast-bar ${DURACAO}ms linear forwards`, animationPlayState: pausado ? "paused" : "running" }} />
    </motion.div>
  );
}
