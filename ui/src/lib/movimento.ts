// Molas e curvas da Central (`Fn`, `yi`, `uP`). Valores copiados.
import type { Transition } from "motion/react";

export const mola = {
  snappy: { type: "spring", stiffness: 400, damping: 30, mass: 1 },
  interactive: { type: "spring", stiffness: 300, damping: 28, mass: 1 },
  entrance: { type: "spring", stiffness: 200, damping: 26, mass: 1 },
  heavy: { type: "spring", stiffness: 120, damping: 20, mass: 1.5 },
  pulse: { type: "spring", stiffness: 500, damping: 22, mass: 0.8 },
} satisfies Record<string, Transition>;

export const EASE_PAGINA = [0.22, 1, 0.36, 1] as const;
export const progresso: Transition = { duration: 0.26, ease: "easeOut" };

/** Atraso em cascata: 30 ms por item, ate o 8o (`uP`). */
export const atrasoEmCascata = (i: number, passo = 0.03) => Math.min(i, 8) * passo;
