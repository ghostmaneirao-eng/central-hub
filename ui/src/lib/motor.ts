// Motor central.ps1 (`Lo`, `Ej`, `Gx`, `nO`, `eS`). O resultado vem da ultima linha RESULTADO:{json}.
import { useEffect, useState } from "react";
import { chamar } from "../api";

export interface SaidaMotor<R = Record<string, unknown>> {
  code: number;
  out: string;
  resultado: R | null;
}

export const rodarMotor = <R = Record<string, any>>(args: string[]) => chamar<SaidaMotor<R>>("engine_run", { args });
/** Ultimas linhas do engine.log. */
export const lerLogDoMotor = (max = 30) => chamar<string[]>("read_log_tail", { max });
/** Marca um pacote da Entrada como instalado ou com erro (move de pasta, nunca apaga). */
export const concluirEntrada = (path: string, ok: boolean) => chamar<void>("inbox_done", { path, ok });

/** Erro de uma execucao do motor: o `erro` do resultado ou as ultimas linhas da saida. */
export const erroDoMotor = (s: SaidaMotor<any>, linhas: number, padrao = "") =>
  s.resultado?.erro || s.out.split("\n").slice(-linhas).join(linhas === 4 ? "\n" : " ") || padrao;

/** Enquanto `ativo`, le as 8 ultimas linhas do log do motor a cada 700 ms, sem data e nivel. */
export function useAndamentoDoMotor(ativo: boolean) {
  const [linhas, setLinhas] = useState<string[]>([]);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const ler = async () => {
      const l = await lerLogDoMotor(8).catch(() => []);
      if (vivo) setLinhas(l.map((x) => x.replace(/^\S+ \[\w+\] /, "")));
    };
    ler();
    const t = setInterval(ler, 700);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [ativo]);
  return linhas;
}

const NOMES_REQUISITO: Record<string, string> = {
  node: "Node.js",
  python: "Python",
  ffmpeg: "FFmpeg",
  ollama: "Ollama",
  webview2: "WebView2",
  git: "Git",
  vcredist: "Componentes do Windows (Visual C++)",
  cloudflared: "Cloudflare (link público)",
};
/** "python==3.12" -> "Python". */
export const nomeDoRequisito = (r: string) => {
  const base = r.replace(/[>=<?].*$/, "");
  return NOMES_REQUISITO[base] ?? base;
};
