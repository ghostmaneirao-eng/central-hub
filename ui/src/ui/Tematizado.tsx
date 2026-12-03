// Pecas da Central que seguem o tema visual (lib/temaVisual): cada uma escolhe o efeito conforme o que foi
// definido em tema-visual.json. Os componentes de efeito em si ficam em efeitos/.
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Aurora } from "../efeitos/Aurora";
import { BotaoEspecular } from "../efeitos/BotaoEspecular";
import { montarCursorCentral, montarFaisca } from "../efeitos/miraMotor";
import { Fios } from "../efeitos/Fios";
import { FundoDaCentral } from "../efeitos/FundoDaCentral";
import { TextoBrilho } from "../efeitos/TextoBrilho";
import { TextoDesfoque } from "../efeitos/TextoDesfoque";
import { TextoEmbaralhado } from "../efeitos/TextoEmbaralhado";
import { useTemaVisual } from "../lib/temaVisual";
import { NomeSurgindo } from "./NomeSurgindo";

const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Nome de programa com a animacao escolhida. */
export function NomeAnimado({ texto }: { texto: string }) {
  const { efeito, velocidade } = useTemaVisual().tema.nomes;
  switch (efeito) {
    case "desfoque":
      return <TextoDesfoque key={texto} text={texto} animateBy="letters" direction="bottom" delay={Math.round(60 / velocidade)} blur={6} distance={14} stepDuration={0.3 / velocidade} />;
    case "embaralhar":
      return <TextoEmbaralhado texto={texto} velocidade={velocidade} />;
    case "brilho":
      return <TextoBrilho text={texto} color="currentColor" shineColor="#ffffff" speed={2.4 / velocidade} />;
    case "nenhum":
      return <>{texto}</>;
    default:
      return <NomeSurgindo key={texto} texto={texto} velocidade={velocidade} />;
  }
}

/** Fundo da tela inicial. */
export function FundoEscolhido() {
  const { efeito, cor, velocidade, intensidade } = useTemaVisual().tema.fundo;
  if (efeito === "nenhum") return null;
  if (efeito === "pontos")
    return (
      <div style={{ opacity: Math.min(1, intensidade) }}>
        <FundoDaCentral />
      </div>
    );
  return (
    <div className="bg-waves fundo-tema" aria-hidden="true">
      {efeito === "fios" ? (
        <Fios color={hexRgb(cor)} lineCount={70} thickness={0.5} speed={0.35 * velocidade} amplitude={1.3} angle={25} opacity={Math.min(1, 0.42 * intensidade)} enableMouseInteraction={false} />
      ) : (
        <Aurora cor={cor} velocidade={velocidade} intensidade={intensidade} />
      )}
    </div>
  );
}

/** Cursor da Central: mira + faiscas no clique (o mesmo motor das paginas dos apps, miraMotor.ts). */
export function CursorEscolhido({ alvos }: { alvos: string }) {
  const { efeito, cor } = useTemaVisual().tema.cursor;
  useEffect(() => {
    if (efeito === "sistema") return;
    if (efeito === "faisca") return montarFaisca({ cor });
    return montarCursorCentral({ mira: { targetSelector: alvos }, cor });
  }, [efeito, cor, alvos]);
  return null;
}

type PropsCartao = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  live?: boolean;
  [k: `data-${string}`]: string | undefined;
};

/** Botao do cartao de programa na tela inicial: especular (borda de luz), inclinar 3D ou simples. */
export function BotaoDoCartao({ children, live, className = "", style, ...resto }: PropsCartao) {
  const { efeito, intensidade } = useTemaVisual().tema.cartoes;
  const ref = useRef<HTMLButtonElement>(null);
  if (efeito === "especular")
    return (
      <BotaoEspecular
        className={className}
        radius={24}
        size="sm"
        tintOpacity={0}
        lineColor={live ? "#30d158" : "#ffffff"}
        baseColor="#525252"
        idleIntensity={0.3 * intensidade}
        thickness={1.4}
        proximity={200}
        style={style}
        {...resto}
      >
        {children}
      </BotaoEspecular>
    );
  const inclinar = efeito === "inclinar";
  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el || !inclinar) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const max = 14 * intensidade;
    el.style.transform = `perspective(600px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) scale(1.04)`;
  };
  const sair = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <button
      ref={ref}
      className={`specular-button specular-button--sm cartao-tema${inclinar ? " cartao-inclinar" : ""} ${className}`}
      style={{ "--sb-radius": "24px", "--sb-tint-opacity": 0, ...style } as CSSProperties}
      onPointerMove={mover}
      onPointerLeave={sair}
      {...resto}
    >
      <span className="specular-button__label">{children}</span>
    </button>
  );
}

export type { CSSProperties };
