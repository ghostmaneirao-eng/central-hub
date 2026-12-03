// Lixeira que desce do topo enquanto um cartao e arrastado (`RW`). O anel enche ao desinstalar.
import { motion, useReducedMotion } from "motion/react";
import { Icone } from "../ui/Icones";

export type FaseLixeira = "espera" | "apagando" | "ok";

const RAIO = 44;
const VOLTA = 2 * Math.PI * RAIO;

export function Lixeira({ sobre, fase }: { sobre: boolean; fase: FaseLixeira }) {
  const reduzir = useReducedMotion();
  const offset = fase === "ok" ? 0 : fase === "apagando" ? VOLTA * 0.08 : VOLTA;
  return (
    <motion.div
      className="lixeira-flutua"
      role="status"
      aria-live="polite"
      aria-label={fase === "espera" ? "Solte o programa aqui para desinstalar" : fase === "apagando" ? "Desinstalando…" : "Desinstalado"}
      initial={reduzir ? { opacity: 0 } : { y: -260, opacity: 0 }}
      animate={reduzir ? { opacity: 1 } : { y: 0, opacity: 1 }}
      exit={reduzir ? { opacity: 0 } : { y: 260, opacity: 0 }}
      transition={{ duration: 0.4, ease: "easeIn" }}
    >
      <div className={`lixeira-alvo${sobre ? " sobre" : ""}${fase !== "espera" ? " ocupada" : ""}`} data-lixeira>
        <svg className="lixeira-anel" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={RAIO} className="lx-trilho" />
          <circle cx="50" cy="50" r={RAIO} className={`lx-arco${fase === "apagando" ? " carrega" : ""}`} strokeDasharray={VOLTA} strokeDashoffset={offset} />
        </svg>
        <span className="lixeira-miolo">{fase === "ok" ? Icone.check : Icone.trash}</span>
      </div>
      <span className="lixeira-texto">
        {fase === "espera" ? (sobre ? "Solte para desinstalar" : "Arraste até aqui para desinstalar") : fase === "apagando" ? "Desinstalando…" : "Desinstalado"}
      </span>
    </motion.div>
  );
}
