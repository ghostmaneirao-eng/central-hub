// Painel nativo do Otimizador: uma barra so com Limpeza (abre nela: da resultado na hora), Disco e Programas.
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { EASE_PAGINA } from "../../lib/movimento";
import { Abas } from "../../ui/Abas";
import { AnaliseDoDisco } from "../armazenamento/AnaliseDoDisco";
import { ProgramasInstalados } from "../armazenamento/ProgramasInstalados";
import { LimpezaDoPc } from "./LimpezaDoPc";
import "./otimizador.css";

export function PainelLimpeza({ hue }: { hue: number }) {
  const [aba, setAba] = useState("limpar");
  return (
    <div className="cleaner-wrap otz">
      <Abas
        id="clean-aba"
        value={aba}
        onChange={setAba}
        items={[
          { key: "limpar", label: "Limpeza" },
          { key: "disco", label: "Disco" },
          { key: "programas", label: "Programas" },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={aba}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_PAGINA } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          {aba === "limpar" ? <LimpezaDoPc hue={hue} /> : aba === "disco" ? <AnaliseDoDisco /> : <ProgramasInstalados />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
