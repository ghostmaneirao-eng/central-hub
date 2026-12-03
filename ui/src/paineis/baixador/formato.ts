// Textos, formatos e biblioteca de arquivados do Baixador (`ate`, `rte`, `ote`, `cte`, `Yc`, `Ky`,
// `yte`, `lN`, `vte`, `xte`, `Yy`, `H4`/`bte`).

export type Tipo = "video" | "audio" | "image" | "gif" | "playlist" | "profile";

/** Desenho do placeholder da miniatura por tipo. */
export const DESENHO_DO_TIPO: Record<string, string> = { video: "monitor", audio: "music", image: "image", gif: "image", playlist: "folder", profile: "users" };
const NOME_DO_TIPO: Record<string, string> = { video: "Vídeo", audio: "Áudio", image: "Imagem", gif: "GIF", playlist: "Coleção", profile: "Perfil" };
/** Rotulo do filtro por tipo. */
export const FILTRO_DO_TIPO: Record<string, string> = { video: "Vídeos", audio: "Áudios", image: "Imagens", gif: "GIFs" };
export const NOME_DA_PLATAFORMA: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", pinterest: "Pinterest", twitter: "X", facebook: "Facebook" };
/** De onde o vigia pegou o link. */
export const ORIGEM: Record<string, string> = { aba: "aba aberta", pagina: "na página", copiado: "link copiado" };

export const duracao = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

export function tamanho(b?: number) {
  if (!b) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = b;
  for (; v >= 1024 && i < u.length - 1; i++) v /= 1024;
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1).replace(".", ",")} ${u[i]}`;
}

/** "Baixado · Vídeo · 12,3 MB" (o tamanho vence a duracao). */
export const linhaDoItem = (tipo?: string, bytes?: number, seg?: number, prefixo?: string) =>
  [prefixo, NOME_DO_TIPO[tipo ?? "video"] ?? "Vídeo", tamanho(bytes) || duracao(seg)].filter(Boolean).join(" · ");

export const plataforma = (url: string) =>
  /youtu\.?be/i.test(url)
    ? "youtube"
    : /instagram\./i.test(url)
      ? "instagram"
      : /tiktok\./i.test(url)
        ? "tiktok"
        : /pinterest\.|pin\.it/i.test(url)
          ? "pinterest"
          : /(twitter|x)\.com/i.test(url)
            ? "twitter"
            : /facebook\.|fb\.watch/i.test(url)
              ? "facebook"
              : "";

/** O motor do Baixador imprime logs e, por ultimo, uma linha JSON com o resultado. */
export function ultimoJson<T>(saida: string): T | null {
  const js = saida.split(/\r?\n/).filter((l) => l.startsWith("{"));
  return js.length ? (JSON.parse(js[js.length - 1]) as T) : null;
}

export const pastaDe = (arquivo: string) => arquivo.replace(/[\\/][^\\/]*$/, "");

export const tipoDoMeta = (k?: string): Tipo => (k === "audio" ? "audio" : k === "image" ? "image" : k === "gif" ? "gif" : "video");

// ---- Biblioteca de arquivados (localStorage) ----
export interface ItemArquivado {
  url: string;
  title?: string;
  thumb?: string;
  platform?: string;
  kind?: string;
  duration?: number;
  col: string | null;
}
export interface Biblioteca {
  cols: { id: string; nome: string }[];
  items: ItemArquivado[];
}

export const CHAVE_BIBLIOTECA = "bx.biblioteca.v1";

export function lerBiblioteca(): Biblioteca {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE_BIBLIOTECA) ?? "");
    if (b && Array.isArray(b.cols) && Array.isArray(b.items)) return b;
  } catch {
    /* vazia */
  }
  return { cols: [], items: [] };
}
