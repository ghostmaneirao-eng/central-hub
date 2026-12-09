// Janela propria de um painel nativo (`Kne`), aberta pela acao `panel` (janela `panel-<id>`).
// So a Limpeza e o AeWhisper tem painel em janela separada.
import { motion } from "motion/react";
import { FundoDoPrograma } from "../efeitos/FundoDoPrograma";
import { Suspense, useEffect, useState } from "react";
import { chamar } from "../api";
import { EASE_PAGINA } from "../lib/movimento";
import { carregarProjetos, type Projeto } from "../lib/projetos";
import { PainelAeWhisper, PainelLimpeza } from "./carregarSobDemanda";

export function JanelaDePainel({ id }: { id: string }) {
  const [projeto, setProjeto] = useState<Projeto | null | undefined>(undefined);

  useEffect(() => {
    carregarProjetos()
      .then((ps) => setProjeto(ps.find((p) => p.id === id) ?? null))
      .catch(() => setProjeto(null));
  }, [id]);

  if (projeto === undefined) return null;
  if (!projeto) return <p className="err">Painel desconhecido.</p>;
  const comando = projeto.actions.find((a) => a.command && !a.window && !a.panel)?.command;

  return (
    <div className="panelwin">
      <FundoDoPrograma className="fixo" />
      <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE_PAGINA }}>
        <span className="tile mini" style={{ background: "var(--surface2)" }}>
          <span className="glyph">{projeto.glyph}</span>
        </span>
        <h1>{projeto.name}</h1>
      </motion.header>
      <main>
        <Suspense fallback={null}>
          {id === "limpeza" && <PainelLimpeza hue={projeto.hue} />}
          {id === "aewhisper" && <PainelAeWhisper hue={projeto.hue} onStart={() => comando && void chamar("start_process", { id: projeto.id, path: projeto.path, command: comando })} />}
        </Suspense>
      </main>
    </div>
  );
}
