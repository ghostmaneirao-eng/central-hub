// Texto que troca rolando letra por letra: as letras do texto atual sobem e somem pelo topo,
// e as do novo sobem de baixo, uma depois da outra. Com `textos`, troca sozinho em loop.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

export function TextoRolando({
  texto,
  textos,
  intervalo = 2800,
  passo = 0.022,
  className = "",
}: {
  /** texto fixo (ignora `textos`) */
  texto?: string;
  /** lista para trocar em loop */
  textos?: string[];
  intervalo?: number;
  /** atraso entre uma letra e a proxima (s) */
  passo?: number;
  className?: string;
}) {
  const reduzir = useReducedMotion();
  const lista = texto !== undefined ? [texto] : (textos ?? []).filter(Boolean);
  const [i, setI] = useState(0);
  const chave = lista.join("|");

  useEffect(() => {
    setI(0);
    if (lista.length < 2) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % lista.length), intervalo);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, intervalo]);

  const atual = lista[i % Math.max(1, lista.length)] ?? "";
  return (
    <span className={`tr ${className}`} aria-live="polite">
      <span className="tr-leitor">{atual}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={`${i}-${atual}`} className="tr-palavra" aria-hidden="true" layout={!reduzir}>
          {[...atual].map((c, k) => (
            <motion.span
              key={k}
              className="tr-letra"
              initial={reduzir ? { opacity: 0 } : { y: "105%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1, transition: { duration: 0.42, ease, delay: k * passo } }}
              exit={reduzir ? { opacity: 0 } : { y: "-105%", opacity: 0, transition: { duration: 0.32, ease, delay: k * passo * 0.6 } }}
            >
              {c === " " ? " " : c}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
