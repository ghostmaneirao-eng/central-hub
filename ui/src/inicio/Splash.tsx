// Abertura (`Xne`). Pedido do usuario (2026-11-26): o nome "Central" fica parado, sem entrar letra a letra;
// a unica animacao e a engrenagem girando (CSS .splash-gear-gira; com "reduzir movimento" fica parada).
// 2026-12-08: engrenagem com efeito metalico (a mesma do cabecalho) e "Bem-vindo de volta" para quem ja abriu antes.
import { motion, useReducedMotion } from "motion/react";
import { EngrenagemMetalica } from "../efeitos/EngrenagemMetalica";
import { jaViuBoasVindas } from "./BoasVindas";

export function Splash() {
  const reduzir = useReducedMotion();
  const deVolta = jaViuBoasVindas();
  return (
    <motion.div
      className="splash"
      initial={{ opacity: 1 }}
      exit={reduzir ? { opacity: 0, transition: { duration: 0.15 } } : { scale: 1.02, opacity: 0, transition: { duration: 0.2, ease: "easeOut" } }}
    >
      <div className="splash-logo">
        <EngrenagemMetalica className="splash-gear splash-gear-gira" />
      </div>
      <h1>{deVolta ? "Bem-vindo de volta" : "Central"}</h1>
      <p className="muted">{deVolta ? "Seus apps estão prontos" : "Todos os seus apps em um só lugar"}</p>
    </motion.div>
  );
}
