// Fios ondulantes em WebGL2 (`mte`): N linhas instanciadas com ruido de Perlin desenhadas numa textura
// e compostas com fade nas bordas. Para sozinho quando sai da tela, a aba some ou nada se mexe.
// O motor (WebGL puro) fica em fiosMotor.ts, para as paginas dos apps usarem o mesmo efeito sem React.
import { useEffect, useRef, type HTMLAttributes } from "react";
import { iniciarFios, normalizarFios, type CfgFios, type OpcoesFios } from "./fiosMotor";

export type PropsFios = OpcoesFios & Omit<HTMLAttributes<HTMLDivElement>, "color">;

export function Fios({ color, accentColor, amplitude, distance, enableMouseInteraction, lineCount, thickness, softness, speed, waves, split, fray, angle, seed, parting, taper, brightness, fade, opacity, paused, className = "", ...resto }: PropsFios) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const telaRef = useRef<HTMLCanvasElement>(null);
  const redesenhar = useRef<(() => void) | null>(null);
  const atual = useRef<CfgFios>(normalizarFios({ color, accentColor, amplitude, distance, enableMouseInteraction, lineCount, thickness, softness, speed, waves, split, fray, angle, seed, parting, taper, brightness, fade, opacity, paused }));
  atual.current = normalizarFios({ color, accentColor, amplitude, distance, enableMouseInteraction, lineCount, thickness, softness, speed, waves, split, fray, angle, seed, parting, taper, brightness, fade, opacity, paused });

  useEffect(() => {
    const caixa = caixaRef.current;
    const tela = telaRef.current;
    if (!caixa || !tela) return;
    const m = iniciarFios(caixa, tela, () => atual.current);
    redesenhar.current = m?.redesenhar ?? null;
    return () => {
      redesenhar.current = null;
      m?.destruir();
    };
  }, []);

  // Props mudaram: redesenha com os valores novos.
  useEffect(() => {
    redesenhar.current?.();
  });

  return (
    <div ref={caixaRef} className={`threads-container${className ? ` ${className}` : ""}`} {...resto}>
      <canvas ref={telaRef} className="threads-canvas" aria-hidden="true" />
    </div>
  );
}
