// Escolhe o painel nativo de um app (`native` no central.json): limpeza, baixador, gravacao, aewhisper.
import { Suspense } from "react";
import type { Projeto } from "../lib/projetos";
import { PainelAeWhisper, PainelBaixador, PainelGravacao, PainelLimpeza } from "./carregarSobDemanda";

export interface PropsPainelNativo {
  projeto: Projeto;
  rodando: boolean;
  /** Inicia a primeira acao de comando do app (com argumentos extras opcionais). */
  iniciar: (args?: string) => void;
  /** Para o que a Central iniciou (e derruba a porta, se houver). */
  parar: () => Promise<void>;
}

export function PainelNativo(props: PropsPainelNativo) {
  return (
    <Suspense fallback={null}>
      <Escolher {...props} />
    </Suspense>
  );
}

function Escolher({ projeto, rodando, iniciar, parar }: PropsPainelNativo) {
  switch (projeto.native) {
    case "gravacao":
      return <PainelGravacao running={rodando} onStart={iniciar} onStop={() => void parar()} />;
    case "aewhisper":
      return <PainelAeWhisper hue={projeto.hue} onStart={() => iniciar()} />;
    case "limpeza":
      return <PainelLimpeza hue={projeto.hue} />;
    case "baixador":
      return <PainelBaixador dir={projeto.path} hue={projeto.hue} />;
    default:
      // Igual ao original: `native` desconhecido nao mostra nada.
      return null;
  }
}
