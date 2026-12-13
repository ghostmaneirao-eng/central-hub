// Entrada da tela de boas-vindas: 1 avatar nitido no centro, 6 entram em sequencia (grandes e desfocados
// -> tamanho final e nitidos), o grupo se acomoda girando de leve e o fundo vai de branco a cinza a escuro.
// Linha do tempo: 0 centro · 0.15-0.85 entrada (stagger 85ms) · 0.85-1.4 acomodacao · 1.3-2.1 fundo.
// So transform, opacity e filter nos circulos; o fundo e duas camadas que somem por opacity.
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Retrato } from "./RodaDePessoas";

export interface FotoIntro {
  nome: string;
  /** imagem; se faltar ou falhar, usa `fallback` ou o retrato ilustrado */
  src?: string;
  fallback?: string;
}

const POS = [
  [0, 0],
  [0, -1],
  [0.87, -0.5],
  [0.87, 0.5],
  [0, 1],
  [-0.87, 0.5],
  [-0.87, -0.5],
] as const;
const ease = [0.22, 1, 0.36, 1] as const;

function Circulo({ f, i }: { f?: FotoIntro; i: number }) {
  const [src, setSrc] = useState(f?.src);
  if (src) return <img src={src} alt={f?.nome ?? ""} draggable={false} onError={() => setSrc(f?.fallback && f.fallback !== src ? f.fallback : undefined)} />;
  return <Retrato i={i} />;
}

export function IntroAvatares({
  fotos = [],
  tamanho = 300,
  pular = false,
  onFim,
}: {
  fotos?: FotoIntro[];
  tamanho?: number;
  /** termina na hora (botao "pular" ou reduced-motion) */
  pular?: boolean;
  onFim?: () => void;
}) {
  const reduzir = useReducedMotion();
  const direto = pular || !!reduzir;
  const raio = tamanho * 0.34;
  const d = tamanho * 0.3;

  useEffect(() => {
    const t = window.setTimeout(() => onFim?.(), direto ? 0 : 2100);
    return () => window.clearTimeout(t);
  }, [direto, onFim]);

  return (
    <>
      <motion.div
        className="ia"
        style={{ width: tamanho, height: tamanho }}
        aria-hidden="true"
        initial={direto ? false : { rotate: -8, scale: 1.04 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ delay: 0.85, duration: 0.55, ease }}
      >
        {POS.map(([x, y], i) => (
          <motion.span
            key={i}
            className={`ia-c${i === 0 ? " ia-centro" : ""}`}
            style={{ width: i === 0 ? d * 1.25 : d, height: i === 0 ? d * 1.25 : d, left: "50%", top: "50%", marginLeft: -(i === 0 ? d * 1.25 : d) / 2, marginTop: -(i === 0 ? d * 1.25 : d) / 2 }}
            initial={direto || i === 0 ? false : { x: x * raio * 1.35, y: y * raio * 1.35, scale: 1.6, opacity: 0, filter: "blur(10px)" }}
            animate={{ x: x * raio, y: y * raio, scale: 1, opacity: 1, filter: "blur(0px)" }}
            transition={{ delay: 0.15 + (i - 1) * 0.085, duration: 0.5, ease }}
          >
            <Circulo f={fotos[i]} i={i} />
          </motion.span>
        ))}
      </motion.div>
    </>
  );
}

/** Fundo da entrada: branco -> cinza -> escuro (1.3s - 2.1s). Ponha como irmao da tela, fora de pais com transform. */
export function FundoIntro({ pular = false }: { pular?: boolean }) {
  const reduzir = useReducedMotion();
  if (pular || reduzir) return null;
  return (
    <div className="ia-fundo" aria-hidden="true">
      <motion.i className="ia-cinza" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 1.7, duration: 0.4, ease: "easeInOut" }} />
      <motion.i className="ia-branco" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 1.3, duration: 0.4, ease: "easeInOut" }} />
    </div>
  );
}
