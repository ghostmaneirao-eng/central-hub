// Partes do Transcritor sem React (testaveis): aprender com a correcao, assinatura de quadro para a
// exportacao, progresso das etapas e preferencias guardadas.
import type { PalavraEditavel } from "./Correcao";
import { efeitosDaFala, estadoDaPalavra, letrasVisiveis, type Legendas } from "./render";

const limpar = (p: string) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
const chave = (p: string) => limpar(p).toLocaleLowerCase("pt-BR");

export interface Correcao {
  de: string;
  para: string;
  antes: string;
  depois: string;
}

/** Trocas de palavra entre a transcricao e a versao corrigida (alinhamento LCS: palavras inseridas ou
 * apagadas nao viram correcao; um trecho trocado com o mesmo numero de palavras vira pares de->para). */
export function trocasDaCorrecao(original: string[], final: string[]): Correcao[] {
  const a = original.map(chave);
  const b = final.map(chave);
  const n = a.length, m = b.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: Correcao[] = [];
  let i = 0, j = 0;
  const lacuna = (i0: number, i1: number, j0: number, j1: number) => {
    if (i1 - i0 !== j1 - j0) return;
    for (let k = 0; k < i1 - i0; k++) {
      const de = limpar(original[i0 + k]), para = limpar(final[j0 + k]);
      if (de && para && de.toLocaleLowerCase("pt-BR") !== para.toLocaleLowerCase("pt-BR")) out.push({ de, para, antes: limpar(final[j0 + k - 1] ?? ""), depois: limpar(final[j0 + k + 1] ?? "") });
    }
  };
  let gi = 0, gj = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lacuna(gi, i, gj, j); // so maiuscula nao ensina: depende de onde a frase comeca
      i++; j++;
      gi = i; gj = j;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  lacuna(gi, n, gj, m);
  return out;
}

/** O que muda o desenho de um quadro. Igual a do quadro anterior = o PNG pode ser repetido. "" = nada visivel. */
export function assinaturaDoQuadro(leg: Legendas, t: number): string {
  const partes: string[] = [];
  const r = (n: number) => Math.round(n * 1000) / 1000;
  leg.words.forEach((w, k) => {
    const e = estadoDaPalavra(w, t);
    if (!e || e.opacidade <= 0.001) return;
    const falando = t >= w.start && t < w.end;
    const fx = efeitosDaFala(w, t, falando);
    const pilula = w.pill && falando ? Math.min(1, (t - w.start) / 0.12) : -1;
    const emoji = w.emoji && t >= w.start ? Math.min(1, (t - w.start) / 0.3) : -1;
    const cursor = w.cursor ? Math.floor(t * 2) % 2 : 0;
    partes.push(
      [k, r(e.escala), r(e.x), r(e.y), r(e.rotacao), r(e.opacidade), r(e.fill), r(e.glow), r(e.split), r(e.blur), falando ? 1 : 0,
        letrasVisiveis(w, t), r(fx.escala), r(fx.dx), r(fx.dy), r(pilula), r(emoji), cursor].join(","),
    );
  });
  return partes.join("|");
}

/** Nome de cada etapa do servidor, igual na fila e no editor. */
export const NOME_ETAPA: Record<string, string> = {
  "medindo o video": "Lendo o vídeo",
  "lendo as cores": "Lendo as cores",
  convertendo: "Extraindo o áudio",
  transcrevendo: "Transcrevendo",
  alinhando: "Acertando os tempos",
  finalizando: "Medindo a ênfase",
  "montando legendas": "Montando as legendas",
};
export const ETAPAS_ORDEM = ["medindo o video", "lendo as cores", "convertendo", "transcrevendo", "alinhando", "finalizando", "montando legendas"];
/** 0..1 para o anel da miniatura (na fila = 0). */
export function progressoDaEtapa(status: string, etapa?: string | null): number {
  if (status === "done") return 1;
  if (status !== "running") return 0;
  const k = ETAPAS_ORDEM.indexOf(etapa ?? "");
  return k < 0 ? 0.04 : (k + 0.5) / ETAPAS_ORDEM.length;
}

/** Texto das palavras para o aprendizado (o que o Whisper ouviu x o que ficou). */
export const textoDas = (ws: PalavraEditavel[]) => ws.map((w) => w.word.trim()).filter(Boolean);

// ── preferencias (ficam neste PC) ───────────────────────────────────────────
const ler = <T,>(k: string, padrao: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
};
const gravar = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sem armazenamento: so nao lembra */
  }
};
export const preferencias = {
  favoritos: () => ler<string[]>("transcritor.favoritos", []),
  setFavoritos: (v: string[]) => gravar("transcritor.favoritos", v),
  efeitoPadrao: () => ler<string>("transcritor.efeitoPadrao", "pop"),
  setEfeitoPadrao: (v: string) => gravar("transcritor.efeitoPadrao", v),
  formato: () => ler<string>("transcritor.formato", "original"),
  setFormato: (v: string) => gravar("transcritor.formato", v),
};

/** Favoritos primeiro, na ordem em que foram marcados; o resto na ordem do servidor. */
export function ordenarEfeitos<T extends { id: string }>(efeitos: T[], favoritos: string[]): T[] {
  const pos = new Map(favoritos.map((f, i) => [f, i]));
  return [...efeitos].sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
}
