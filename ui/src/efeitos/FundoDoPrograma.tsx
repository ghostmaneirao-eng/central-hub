// Fundo padrao de todos os programas (pedido do usuario, 2026-11-26): o mesmo dos Fios do Download Media Tool,
// sutil e sem reagir ao mouse. Fica atras do palco de cada app (DetalheDoApp) e da janela de painel.
// E os Pontos da tela inicial ("o fundo do hub") vao para as telas de configuracao (FundoDasConfigs).
import { useEffect, useState } from "react";
import { useTema } from "../lib/tema";
import { FundoDaCentral } from "./FundoDaCentral";
import { Fios } from "./Fios";

export function FundoDoPrograma({ className = "" }: { className?: string }) {
  const claro = useTema() === "light";
  // liga o WebGL so depois da transicao de abrir o programa: compilar o shader no meio dela travava ~150 ms
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setPronto(true), 420);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className={`fundo-programa ${className}${pronto ? " pronto" : ""}`} aria-hidden="true">
      {pronto && <Fios
        color={claro ? "#2b2b36" : "#ffffff"}
        lineCount={56}
        thickness={0.5}
        softness={1.3}
        amplitude={1.3}
        distance={0.4}
        waves={1.05}
        speed={0.35}
        split={0.04}
        fray={0.5}
        angle={25}
        taper={0.85}
        brightness={claro ? 1.1 : 1.3}
        fade={0.4}
        opacity={claro ? 0.28 : 0.42}
        enableMouseInteraction={false}
      />}
    </div>
  );
}

/** Pontos da tela inicial, presos dentro da area (nao na janela inteira). */
export function FundoDasConfigs() {
  return (
    <div className="fundo-configs" aria-hidden="true">
      <FundoDaCentral />
    </div>
  );
}
