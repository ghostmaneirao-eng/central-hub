// Fundo da tela de Inicio (`Q$`): pontos em cinza, mais claros sob o mouse, nas cores do tema.
import { useEffect, useState } from "react";
import { useTema } from "../lib/tema";
import { FundoPontos } from "./FundoPontos";

/** Cor computada "rgb(r, g, b)" -> "#rrggbb" (`J$`). */
const paraHex = (css: string, padrao: string) => {
  const n = css.match(/\d+(\.\d+)?/g);
  return !n || n.length < 3 ? padrao : "#" + n.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("");
};

export function FundoDaCentral() {
  const tema = useTema();
  const claro = tema === "light";
  const padrao = claro ? "#f2f2f5" : "#0d0d0f";
  const [fundo, setFundo] = useState(padrao);
  useEffect(() => {
    const r = requestAnimationFrame(() => setFundo(paraHex(getComputedStyle(document.body).backgroundColor, padrao)));
    return () => cancelAnimationFrame(r);
  }, [tema, padrao]);

  return (
    <div className="bg-waves" aria-hidden="true">
      <FundoPontos
        shapes="mixed"
        cellSize={16}
        dotSize={0.42}
        color={claro ? "#b4b4bd" : "#3a3a43"}
        hoverColor={claro ? "#6b6b73" : "#9a9aa6"}
        backgroundColor={fundo}
        speed={0.5}
        scale={1.4}
        contrast={0.8}
        brightness={0.4}
        fade={0.45}
        interactive
        splashRadius={64}
        splashStrength={0.35}
      />
    </div>
  );
}
