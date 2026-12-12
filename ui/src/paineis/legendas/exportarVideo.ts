// Exportar o video legendado: desenha cada quadro com o mesmo render.ts da previa (o que se ve e o que
// sai), manda os PNGs em lotes para o servidor e espera o ffmpeg montar o MP4 ao lado do original.
// Quadros iguais ao anterior ou sem legenda nao viajam: vao so como "igual"/"vazio".
import { servidor } from "../aewhisper/servidor";
import { assinaturaDoQuadro } from "./logica";
import { carregarFontes, desenhar, type Legendas } from "./render";

export type Formato = "original" | "9:16" | "1:1" | "4:5" | "16:9";
export const FORMATOS: { id: Formato; nome: string; dica: string }[] = [
  { id: "original", nome: "Original", dica: "Como foi gravado" },
  { id: "9:16", nome: "9:16", dica: "Reels, TikTok, Shorts" },
  { id: "1:1", nome: "1:1", dica: "Feed do Instagram" },
  { id: "4:5", nome: "4:5", dica: "Feed vertical" },
  { id: "16:9", nome: "16:9", dica: "YouTube" },
];

interface Inicio {
  id: string;
  largura: number;
  altura: number;
  fps: number;
  quadros: number;
}
export interface StatusExportacao {
  status: "recebendo" | "montando" | "pronto" | "erro" | "cancelado";
  progresso: number;
  erro: string;
  arquivo: string | null;
}

export interface PedidoExportar {
  jobId: string;
  formato: Formato;
  /** Legendas da previa (tamanho do video original). */
  legendas: Legendas;
  /** Para refazer o layout no tamanho do recorte. */
  palavras: { word: string; start: number; end: number; emphasis?: number }[];
  efeito: string;
  cores: { texto: string; destaque: string; contorno: string } | null;
  aoProgredir: (p: number, fase: string) => void;
  sinal: AbortSignal;
}

const LOTE_BYTES = 6 * 1024 * 1024;
const paraBase64 = (b: Blob) =>
  new Promise<string>((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => falha(r.error);
    r.readAsDataURL(b);
  });
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export async function exportarVideo(p: PedidoExportar): Promise<string> {
  await carregarFontes();
  const ini = await servidor<Inicio>("POST", `/legendas/video/${p.jobId}/exportar`, { formato: p.formato });
  const cancelar = () => servidor("DELETE", `/legendas/exportar/${ini.id}`).catch(() => {});
  try {
    // outro formato = outro quadro: o layout (tamanho da fonte, area segura) e refeito para ele
    let leg = p.legendas;
    if (ini.largura !== leg.video.width || ini.altura !== leg.video.height) {
      const limpas = p.palavras.map((w) => ({ ...w, word: w.word.trim() })).filter((w) => w.word);
      leg = await servidor<Legendas>("POST", "/legendas", {
        words: limpas, effect: p.efeito, width: ini.largura, height: ini.altura, video_fps: Math.max(1, Math.round(ini.fps)),
        ...(p.cores ? { colors: p.cores } : {}),
      });
    }
    const tela = document.createElement("canvas");
    tela.width = ini.largura;
    tela.height = ini.altura;
    const ctx = tela.getContext("2d")!;
    let anterior = "\u0000";
    let lote: Record<string, unknown>[] = [];
    let bytes = 0;
    const enviar = async () => {
      if (!lote.length) return;
      await servidor("POST", `/legendas/exportar/${ini.id}/quadros`, { quadros: lote });
      lote = [];
      bytes = 0;
    };
    for (let i = 0; i < ini.quadros; i++) {
      if (p.sinal.aborted) throw new DOMException("Cancelado", "AbortError");
      const t = i / ini.fps;
      const ass = assinaturaDoQuadro(leg, t);
      if (!ass) lote.push({ i, vazio: true });
      else if (ass === anterior) lote.push({ i, igual: true });
      else {
        desenhar(ctx, leg, t);
        const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/png"));
        if (!blob) throw new Error("Não consegui desenhar o quadro.");
        const png = await paraBase64(blob);
        lote.push({ i, png });
        bytes += png.length;
      }
      anterior = ass;
      if (bytes > LOTE_BYTES || lote.length >= 240) await enviar();
      if (i % 15 === 0) p.aoProgredir((0.7 * i) / ini.quadros, "Desenhando a legenda");
    }
    await enviar();
    await servidor("POST", `/legendas/exportar/${ini.id}/concluir`);
    for (;;) {
      if (p.sinal.aborted) throw new DOMException("Cancelado", "AbortError");
      const s = await servidor<StatusExportacao>("GET", `/legendas/exportar/${ini.id}`);
      if (s.status === "pronto" && s.arquivo) {
        p.aoProgredir(1, "Pronto");
        return s.arquivo;
      }
      if (s.status === "erro") throw new Error(s.erro || "A exportação falhou.");
      p.aoProgredir(s.progresso, "Gravando o MP4");
      await espera(500);
    }
  } catch (e) {
    await cancelar();
    throw e;
  }
}

export type FormatoLegenda = "srt" | "vtt" | "ass";
export const salvarLegenda = (jobId: string, formato: FormatoLegenda, leg: Legendas) =>
  servidor<{ arquivo: string }>("POST", `/legendas/video/${jobId}/legenda-arquivo`, {
    formato,
    width: leg.video.width,
    height: leg.video.height,
    words: leg.words.map(({ word, start, end, screen, screen_start, screen_end, x, y }) => ({ word, start, end, screen, screen_start, screen_end, x, y })),
  }).then((r) => r.arquivo);

export const mostrarNaPasta = (arquivo: string) => servidor("POST", "/legendas/revelar", { path: arquivo });
