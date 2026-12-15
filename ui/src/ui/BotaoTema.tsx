// Botao de tema (`dP`): olho aberto = claro, fechado = escuro; gira 360 graus a cada troca.
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { mola } from "../lib/movimento";
import { alternarTema, useTema } from "../lib/tema";
import { Botao } from "./Botao";
import { Icone } from "./Icones";

const escondido = { opacity: 0, scale: 0.8, filter: "blur(2px)" };

export function BotaoTema() {
  const tema = useTema();
  const [giro, setGiro] = useState(0);
  return (
    <Botao
      variant="ghost"
      size="sm"
      icon
      className="eye-btn"
      aria-label={tema === "light" ? "Modo claro. Mudar para escuro" : "Modo escuro. Mudar para claro"}
      data-tip={tema === "light" ? "Modo claro" : "Modo escuro"}
      onClick={(e) => {
        setGiro((g) => g + 360);
        const r = e.currentTarget.getBoundingClientRect();
        alternarTema({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
    >
      <span className="eye eye-rot">
        <motion.span className="eye-turn" animate={{ rotate: giro }} transition={mola.snappy}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={tema}
              initial={escondido}
              exit={{ ...escondido, transition: { duration: 0.25, ease: "easeInOut" } }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.25, ease: "easeInOut" } }}
            >
              {tema === "light" ? Icone.eyeOpen : Icone.eyeShut}
            </motion.span>
          </AnimatePresence>
        </motion.span>
      </span>
    </Botao>
  );
}
