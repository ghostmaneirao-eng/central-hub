// logica da aba Configuracoes (sem React). Le/grava os arquivos de config de um app pelo Rust
// (`config_*`) e converte JSON e .env em campos de formulario e de volta.
import { chamar } from "../api";

export interface ArquivoConfig {
  arquivo: string;
  modelo: string | null;
  existe: boolean;
  formato: "json" | "env";
}

export const listarConfigs = (path: string) => chamar<ArquivoConfig[]>("config_listar", { path });
export const lerConfig = (path: string, arquivo: string) => chamar<{ texto: string; do_modelo: boolean }>("config_ler", { path, arquivo });
export const gravarConfig = (path: string, arquivo: string, texto: string) => chamar<null>("config_gravar", { path, arquivo, texto });

/** Chaves que guardam segredo: o campo vem escondido. */
export const ehSegredo = (chave: string) => /token|senha|password|passwd|secret|segredo|api[_-]?key|chave/i.test(chave);

/** "canalVozId" / "pasta_backup" -> "Canal voz id" / "Pasta backup". */
export function rotulo(chave: string) {
  const t = chave
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Valor ainda do modelo (ex.: "COLE_AQUI_O_TOKEN", "ID_DO_SERVIDOR"). */
export const ehMarcador = (v: unknown) => typeof v === "string" && /^[A-Z0-9]+(_[A-Z0-9]+){1,}$/.test(v) && /COLE|ID_|SEU|SUA|AQUI|YOUR|TOKEN/.test(v);

// ---- JSON ----

/** Lista de valores simples vira texto "a, b, c" e volta. */
export const listaSimples = (v: unknown): v is (string | number | boolean)[] => Array.isArray(v) && v.every((x) => x === null || ["string", "number", "boolean"].includes(typeof x));

export function listaParaTexto(v: (string | number | boolean)[]) {
  return v.map(String).join(", ");
}

export function textoParaLista(t: string, antes: unknown[]): (string | number)[] {
  const partes = t
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const numeros = (antes.length === 0 || typeof antes[0] === "number") && partes.every((s) => s !== "" && !isNaN(Number(s)));
  return numeros ? partes.map(Number) : partes;
}

/** Troca o valor no caminho `["obs","senha"]` sem mexer no resto (imutavel, mantem a ordem das chaves). */
export function comValor(obj: unknown, caminho: (string | number)[], valor: unknown): unknown {
  if (caminho.length === 0) return valor;
  const [k, ...resto] = caminho;
  if (Array.isArray(obj)) return obj.map((x, i) => (i === k ? comValor(x, resto, valor) : x));
  const o = (obj ?? {}) as Record<string, unknown>;
  return { ...o, [k]: comValor(o[k as string], resto, valor) };
}

/** Recuo do arquivo original (2 espacos, 4 ou tab). */
export function recuo(texto: string): string | number {
  const m = texto.match(/\n([ \t]+)\S/);
  if (!m) return 2;
  return m[1].startsWith("\t") ? "\t" : m[1].length;
}

export const jsonParaTexto = (v: unknown, original: string) => JSON.stringify(v, null, recuo(original)) + (original.endsWith("\n") || !original ? "\n" : "");

// ---- .env / chave=valor ----

export type LinhaEnv = { tipo: "par"; chave: string; valor: string; aspas: string } | { tipo: "outra"; texto: string };

export function lerEnv(texto: string): LinhaEnv[] {
  return texto.split(/\r?\n/).map((l) => {
    const m = l.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)$/);
    if (!m || l.trimStart().startsWith("#")) return { tipo: "outra", texto: l };
    let valor = m[2].trim();
    let aspas = "";
    if (valor.length >= 2 && (valor[0] === '"' || valor[0] === "'") && valor.endsWith(valor[0])) {
      aspas = valor[0];
      valor = valor.slice(1, -1);
    }
    return { tipo: "par", chave: m[1], valor, aspas };
  });
}

export function envParaTexto(linhas: LinhaEnv[], original: string) {
  const fim = /\r\n/.test(original) ? "\r\n" : "\n";
  return linhas.map((l) => (l.tipo === "par" ? `${l.chave}=${l.aspas}${l.valor}${l.aspas}` : l.texto)).join(fim);
}
