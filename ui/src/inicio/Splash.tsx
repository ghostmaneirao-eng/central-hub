// Abertura (`Xne`). Pedido do usuario (2026-11-26): o nome "Central" fica parado, sem entrar letra a letra;
// a unica animacao e a engrenagem girando (CSS .splash-gear-gira; com "reduzir movimento" fica parada).
import { motion, useReducedMotion } from "motion/react";
import { LogoEngrenagem } from "../ui/Icones";

export function Splash() {
  const reduzir = useReducedMotion();
  return (
    <motion.div
      className="splash"
      initial={{ opacity: 1 }}
      exit={reduzir ? { opacity: 0, transition: { duration: 0.15 } } : { scale: 1.02, opacity: 0, transition: { duration: 0.2, ease: "easeOut" } }}
    >
      <div className="splash-logo">
        <LogoEngrenagem className="splash-gear splash-gear-gira" />
      </div>
      <h1>Central</h1>
      <p className="muted">Todos os seus apps em um só lugar</p>
    </motion.div>
  );
}
