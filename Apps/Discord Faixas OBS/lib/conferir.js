// Conferencia da gravacao: o backup em WAV so e apagado quando ha PROVA de que o video esta inteiro.
// Na duvida (sem caminho, sem ffprobe, video curto) o backup fica.
import fs from "node:fs";
import path from "node:path";
import { recuperarWav } from "./wav.js";

const FOLGA_S = 5;
const MINIMO = 0.95;

/**
 * @param videos caminhos de todas as partes conhecidas
 * @param esperadoS duracao da gravacao (sem as pausas)
 * @param duracaoDe async (arquivo) -> segundos (0 = nao consegui ler)
 */
export async function conferirVideos({ videos, esperadoS, duracaoDe, existe = fs.existsSync, tamanho = (a) => fs.statSync(a).size }) {
  const lista = [...new Set(videos.filter(Boolean))];
  if (!lista.length) return ["O OBS não informou o arquivo de vídeo: não dá para conferir."];
  const problemas = [];
  let soma = 0;
  for (const v of lista) {
    if (!existe(v) || tamanho(v) === 0) {
      problemas.push(`Vídeo não encontrado ou vazio: ${path.basename(v)}`);
      continue;
    }
    const d = await duracaoDe(v);
    if (!d) problemas.push(`Não consegui ler a duração de ${path.basename(v)} (arquivo incompleto ou ffprobe ausente).`);
    soma += d;
  }
  if (!problemas.length && soma < esperadoS * MINIMO - FOLGA_S) problemas.push(`O vídeo tem ${Math.round(soma)} s e a gravação durou ${Math.round(esperadoS)} s.`);
  return problemas;
}

/** Sessao que ficou aberta: conserta os WAV e devolve a pasta (ou null). Apaga o marcador. */
export function recuperarSessao(arqSessao) {
  let s;
  try {
    s = JSON.parse(fs.readFileSync(arqSessao, "utf8"));
  } catch {
    return null;
  }
  fs.rmSync(arqSessao, { force: true });
  if (!s?.pasta || !fs.existsSync(s.pasta)) return null;
  let arquivos = 0;
  for (const nome of fs.readdirSync(s.pasta)) {
    if (!nome.toLowerCase().endsWith(".wav")) continue;
    try {
      recuperarWav(path.join(s.pasta, nome));
      arquivos++;
    } catch {
      /* arquivo preso: fica como esta */
    }
  }
  return arquivos ? { pasta: s.pasta, arquivos } : null;
}
