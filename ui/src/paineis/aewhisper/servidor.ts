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
export interface Palavra {
  word: string;
  start: number;
  end: number;
}
/** Segmento como o servidor devolve em `result.segments`. */
export interface Segmento {
  start: number;
  end: number;
  text?: string;
  words?: Palavra[];
}

const separar = (t: string) => t.trim().split(/\s+/).filter(Boolean);
export const textoDoSegmento = (s: Segmento) => separar(s.words?.length ? s.words.map((w) => w.word).join(" ") : (s.text ?? "")).join(" ");

/** Poe o texto revisado no segmento. Mesmo numero de palavras mantem os tempos; se mudar, o tempo
 * e redistribuido dentro do segmento pelo tamanho de cada palavra. Texto vazio nao apaga nada. */
export function aplicarTexto(seg: Segmento, texto: string): Segmento {
  const novas = separar(texto);
  const frase = novas.join(" ");
  if (!novas.length || frase === textoDoSegmento(seg)) return seg;
  const ws = seg.words ?? [];
  if (!ws.length) return { ...seg, text: frase };
  if (novas.length === ws.length) return { ...seg, text: frase, words: ws.map((w, i) => ({ ...w, word: novas[i] })) };
  const inicio = ws[0].start;
  const duracao = ws[ws.length - 1].end - inicio;
  const total = novas.reduce((n, p) => n + p.length, 0);
  let letras = 0;
  const em = (n: number) => Math.round((inicio + (duracao * n) / total) * 1000) / 1000;
  const words = novas.map((word) => ({ word, start: em(letras), end: em((letras += word.length)), estimated: true }));
  return { ...seg, text: frase, words };
}

/** Palavras trocadas na revisao, no formato do `POST /learn`. So compara quando o numero de palavras e igual. */
export function correcoes(original: string, final: string) {
  const limpar = (p: string) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const de = separar(original).map(limpar);
  const para = separar(final).map(limpar);
  if (de.length !== para.length) return [];
  return de.flatMap((p, i) => (p && para[i] && p !== para[i] ? [{ de: p, para: para[i], antes: para[i - 1] ?? "", depois: para[i + 1] ?? "" }] : []));
}

/** 1:05.3 */
export const tempoCurto = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
/** 1:05.30 */
export const tempoLongo = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
/** Le "1:05,3" ou "65.3" em segundos (NaN se invalido). */
export function lerTempo(t: string) {
  const m = t.trim().match(/^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/);
  return m ? (m[1] ? +m[1] * 60 : 0) + parseFloat(m[2].replace(",", ".")) : NaN;
}
