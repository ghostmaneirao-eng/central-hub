// Painel nativo do app Limpeza PC (`V4`): abas "Analise do disco" (Disco | Programas) e "Limpeza".
import { useState } from "react";
import { Abas } from "../../ui/Abas";
import { AnaliseDoDisco } from "../armazenamento/AnaliseDoDisco";
import { ProgramasInstalados } from "../armazenamento/ProgramasInstalados";
import { LimpezaDoPc } from "./LimpezaDoPc";

/** Armazenamento (`bee`): Disco ou Programas. */
function Armazenamento() {
  const [vista, setVista] = useState("disco");
  return (
    <div className="arm-wrap">
      <Abas
        id="arm-vista"
        value={vista}
        onChange={setVista}
        items={[
          { key: "disco", label: "Disco" },
          { key: "programas", label: "Programas" },
        ]}
      />
      {vista === "disco" ? <AnaliseDoDisco /> : <ProgramasInstalados />}
    </div>
  );
}

export function PainelLimpeza({ hue }: { hue: number }) {
  const [aba, setAba] = useState("armazenamento");
  return (
    <div className="cleaner-wrap">
      <Abas
        id="clean-aba"
        value={aba}
        onChange={setAba}
        items={[
          { key: "armazenamento", label: "Análise do disco" },
          { key: "limpar", label: "Limpeza" },
        ]}
      />
      {aba === "limpar" ? <LimpezaDoPc hue={hue} /> : <Armazenamento />}
    </div>
  );
}
