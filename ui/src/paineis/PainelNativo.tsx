// Escolhe o painel nativo de um app (`native` no central.json): limpeza, baixador, gravacao, aewhisper.
import type { Projeto } from "../lib/projetos";
import { PainelAeWhisper } from "./aewhisper/PainelAeWhisper";
import { PainelBaixador } from "./baixador/PainelBaixador";
import { PainelGravacao } from "./gravacao/PainelGravacao";
import { PainelLimpeza } from "./limpeza/PainelLimpeza";

export interface PropsPainelNativo {
  projeto: Projeto;
  rodando: boolean;
  /** Inicia a primeira acao de comando do app (com argumentos extras opcionais). */
  iniciar: (args?: string) => void;
  /** Para o que a Central iniciou (e derruba a porta, se houver). */
  parar: () => Promise<void>;
}

export function PainelNativo({ projeto, rodando, iniciar, parar }: PropsPainelNativo) {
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
