// Limpeza automatica (opcional): itens seguros escolhidos pelo usuario, sem Lixeira e sem os de
// administrador, limpos sozinhos a cada N dias enquanto a Central esta aberta. Guarda um historico curto.
import { useEffect } from "react";
import { chamar } from "../../api";

export interface Automatica {
  ativo: boolean;
  dias: number;
  itens: string[];
  ultima: number;
  historico: { quando: number; liberado: number }[];
}
const CHAVE = "otimizador-auto";
export const NUNCA_AUTOMATICO = new Set(["recycle"]); // a Lixeira nao volta: so com o usuario olhando
export const PADRAO: Automatica = { ativo: false, dias: 7, itens: [], ultima: 0, historico: [] };
export const EVENTO = "otimizador-auto";

export function lerAuto(): Automatica {
  try {
    return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || "{}") };
  } catch {
    return { ...PADRAO };
  }
}
export function gravarAuto(a: Automatica) {
  localStorage.setItem(CHAVE, JSON.stringify(a));
  window.dispatchEvent(new Event(EVENTO));
}

/** Roda `fn` em lotes de `n` ao mesmo tempo (nao martela o disco com tudo de uma vez). */
export async function emLotes<T>(itens: T[], n: number, fn: (i: T) => Promise<void>) {
  let k = 0;
  const trabalhador = async () => {
    while (k < itens.length) await fn(itens[k++]);
  };
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, trabalhador));
}

export const vencida = (a: Automatica, agora = Date.now()) => a.ativo && a.itens.length > 0 && agora - a.ultima >= a.dias * 86_400_000;

let rodando = false;
export async function rodarSeVencida(agora = Date.now()) {
  const a = lerAuto();
  if (rodando || !vencida(a, agora)) return null;
  rodando = true;
  try {
    let liberado = 0;
    await emLotes(
      a.itens.filter((id) => !NUNCA_AUTOMATICO.has(id)),
      3,
      async (id) => {
        const l = await chamar<{ freed: number }>("clean_run_one", { id }).catch(() => ({ freed: 0 }));
        liberado += l.freed || 0;
      },
    );
    gravarAuto({ ...a, ultima: agora, historico: [{ quando: agora, liberado }, ...a.historico].slice(0, 12) });
    return liberado;
  } finally {
    rodando = false;
  }
}

/** Montado uma vez na Central: confere 30 s depois de abrir e de hora em hora. */
export function useLimpezaAutomatica() {
  useEffect(() => {
    const t = setTimeout(() => void rodarSeVencida(), 30_000);
    const i = setInterval(() => void rodarSeVencida(), 3_600_000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, []);
}
