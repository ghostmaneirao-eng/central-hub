// Tema visual da Central: fundo, nomes, cartoes, cursor e transicoes. Vem de `ui/src/tema-visual.json`,
// embutido no build (o painel "Personalizar" do modo dev foi removido a pedido do usuario em 2026-11-26).
import { createContext, useContext, type ReactNode } from "react";
import embutido from "../tema-visual.json";

export const EFEITOS = {
  fundo: ["pontos", "fios", "aurora", "nenhum"],
  nomes: ["surgir", "desfoque", "embaralhar", "brilho", "nenhum"],
  cartoes: ["especular", "inclinar", "simples"],
  cursor: ["mira", "faisca", "sistema"],
  transicao: ["suave", "deslizar", "escala", "desfoque", "nenhuma"],
} as const;

type Efeito<K extends keyof typeof EFEITOS> = (typeof EFEITOS)[K][number];

export interface TemaVisual {
  fundo: { efeito: Efeito<"fundo">; cor: string; velocidade: number; intensidade: number };
  nomes: { efeito: Efeito<"nomes">; velocidade: number };
  cartoes: { efeito: Efeito<"cartoes">; intensidade: number };
  cursor: { efeito: Efeito<"cursor">; cor: string };
  transicao: { efeito: Efeito<"transicao">; duracao: number };
}

/** O visual de antes do painel existir (e o "Voltar ao original"). */
export const ORIGINAL: TemaVisual = {
  fundo: { efeito: "pontos", cor: "#7c9cff", velocidade: 1, intensidade: 1 },
  nomes: { efeito: "surgir", velocidade: 1 },
  cartoes: { efeito: "especular", intensidade: 1 },
  cursor: { efeito: "mira", cor: "#ffffff" },
  transicao: { efeito: "suave", duracao: 0.25 },
};

const COR = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, min: number, max: number, padrao: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);
const um = <T extends string>(v: unknown, lista: readonly T[], padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao);

/** Mescla um tema vindo de arquivo com o original: valor fora do catalogo ou da faixa volta ao original. */
export function mesclarTema(t: unknown): TemaVisual {
  const o = (t && typeof t === "object" ? t : {}) as Record<string, Record<string, unknown>>;
  const f = o.fundo ?? {};
  const n = o.nomes ?? {};
  const c = o.cartoes ?? {};
  const u = o.cursor ?? {};
  const x = o.transicao ?? {};
  return {
    fundo: {
      efeito: um(f.efeito, EFEITOS.fundo, ORIGINAL.fundo.efeito),
      cor: typeof f.cor === "string" && COR.test(f.cor) ? f.cor : ORIGINAL.fundo.cor,
      velocidade: num(f.velocidade, 0.1, 3, 1),
      intensidade: num(f.intensidade, 0.1, 2, 1),
    },
    nomes: { efeito: um(n.efeito, EFEITOS.nomes, ORIGINAL.nomes.efeito), velocidade: num(n.velocidade, 0.25, 3, 1) },
    cartoes: { efeito: um(c.efeito, EFEITOS.cartoes, ORIGINAL.cartoes.efeito), intensidade: num(c.intensidade, 0, 2, 1) },
    cursor: { efeito: um(u.efeito, EFEITOS.cursor, ORIGINAL.cursor.efeito), cor: typeof u.cor === "string" && COR.test(u.cor) ? u.cor : ORIGINAL.cursor.cor },
    transicao: { efeito: um(x.efeito, EFEITOS.transicao, ORIGINAL.transicao.efeito), duracao: num(x.duracao, 0.1, 1, 0.25) },
  };
}

const SAIDA = [0.23, 1, 0.32, 1] as [number, number, number, number];

/** Variantes do motion para a entrada/saida de telas, conforme o tema. */
export function transicaoDeTela(t: TemaVisual["transicao"]) {
  const d = t.duracao;
  switch (t.efeito) {
    case "deslizar":
      return { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 }, transition: { duration: d, ease: SAIDA } };
    case "escala":
      return { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 1.02 }, transition: { duration: d, ease: SAIDA } };
    case "desfoque":
      return { initial: { opacity: 0, filter: "blur(8px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(8px)" }, transition: { duration: d } };
    case "nenhuma":
      return { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 1 }, transition: { duration: 0 } };
    default:
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: d } };
  }
}

const TEMA = mesclarTema(embutido);
const Ctx = createContext<{ tema: TemaVisual }>({ tema: TEMA });

export function TemaVisualProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={{ tema: TEMA }}>{children}</Ctx.Provider>;
}

export const useTemaVisual = () => useContext(Ctx);
