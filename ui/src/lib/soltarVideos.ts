// Quem esta mostrando a fila de legendas recebe os videos soltos na janela (etapa 5).
// Sem ninguem registrado, o drop segue para o instalador da Central como antes.
export const EXT_VIDEO = ["mp4", "mov", "mkv", "webm", "m4v", "avi"];
type Receptor = (caminhos: string[]) => void;
let receptor: Receptor | null = null;

export const ehVideo = (p: string) => EXT_VIDEO.includes(p.split(".").pop()?.toLowerCase() ?? "");

/** Registra o receptor; devolve a funcao que desregistra. */
export function receberVideos(fn: Receptor): () => void {
  receptor = fn;
  return () => {
    if (receptor === fn) receptor = null;
  };
}

/** Chamado pelo drop da janela: entrega os videos a fila (se houver quem receba) e devolve o resto
 * (pacotes etc.) para o instalador. Drop misto: os videos vao para a fila e so o resto e instalado. */
export function entregarVideos(caminhos: string[]): string[] {
  const videos = caminhos.filter(ehVideo);
  if (!receptor || !videos.length) return caminhos;
  receptor(videos);
  return caminhos.filter((c) => !ehVideo(c));
}

export const temReceptor = () => receptor !== null;
