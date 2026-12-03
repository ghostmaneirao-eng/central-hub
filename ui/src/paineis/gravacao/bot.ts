// Conversa com o bot do Discord Faixas OBS (porta 47835) pelo `local_http`.
import { direto } from "../../api";

const PORTA = 47835;

export async function bot<T = Record<string, unknown>>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await direto.localHttp(PORTA, metodo, caminho, corpo ? JSON.stringify(corpo) : undefined);
  const js = JSON.parse(r.body || "{}");
  if (r.status >= 400) throw new Error(js.erro ?? `HTTP ${r.status}`);
  return js as T;
}

export const postar = (caminho: string, corpo: unknown) => bot("POST", caminho, corpo);

/** 1:05 ou 1:02:05 a partir de milissegundos. */
export function relogio(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? h + ":" : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
}
