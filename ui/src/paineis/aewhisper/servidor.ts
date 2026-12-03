// Conversa com o servidor do AeWhisper (Flask na porta 5000) pelo `local_http` da Central
// e com o After Effects pela ponte do servidor (`lm`).
import { direto } from "../../api";

const PORTA = 5000;

/** Chama o servidor; em erro HTTP usa a mensagem `error` do corpo quando houver. */
export async function servidor<T = Record<string, unknown>>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await direto.localHttp(PORTA, metodo, caminho, corpo ? JSON.stringify(corpo) : undefined);
  const js = JSON.parse(r.body || "{}");
  if (r.status >= 400) throw new Error(js.error ?? `HTTP ${r.status}`);
  return js as T;
}

/** Pede algo ao painel do After (CEP) pela fila da ponte e espera ate 25 s pela resposta. */
export async function pedirAoAfter<T extends { erro?: string }>(tipo: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { id } = await servidor<{ id: string }>("POST", "/bridge/request", { type: tipo, payload });
  const fim = Date.now() + 25_000;
  while (Date.now() < fim) {
    await new Promise((ok) => setTimeout(ok, 450));
    const r = await servidor<{ status: string; result?: T }>("GET", `/bridge/request/${id}`);
    if (r.status === "done") return r.result ?? ({ erro: "O After não respondeu." } as T);
  }
  throw new Error("O After não respondeu. Ele está aberto com o painel AeWhisper?");
}

export const palavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
/** 1:05.3 */
export const tempoCurto = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
/** 1:05.30 */
export const tempoLongo = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
/** Le "1:05,3" ou "65.3" em segundos (NaN se invalido). */
export function lerTempo(t: string) {
  const m = t.trim().match(/^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/);
  return m ? (m[1] ? +m[1] * 60 : 0) + parseFloat(m[2].replace(",", ".")) : NaN;
}
