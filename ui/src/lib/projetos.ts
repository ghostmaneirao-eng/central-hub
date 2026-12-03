// Registro de apps (projects.v8.json) e chamadas ligadas a ele. Original: bundle.fmt.js 19913-19999.
import { open } from "@tauri-apps/plugin-dialog";
import { chamar } from "../api";

export type Categoria = "ferramenta" | "jogo" | "servidor";

export interface Acao {
  label: string;
  command?: string;
  /** abre numa janela propria (CREATE_NEW_CONSOLE) */
  window?: boolean;
  /** pagina local do app, mostrada dentro da Central */
  url?: string;
  /** painel nativo da Central */
  panel?: string;
  /** id do jogo na Steam */
  steam?: string | number;
}

export interface Spec {
  dirs: string[];
  files: string[];
  run_values: string[];
  pip: string[];
  ollama: string[];
  winget: string[];
  npm: string[];
  tasks: string[];
}

export interface Projeto {
  id: string;
  name: string;
  path: string;
  kind: string;
  glyph: string;
  description: string;
  category: Categoria | string;
  hue: number;
  actions: Acao[];
  targets: string[];
  spec: Spec;
  optional: Spec;
  keep: string[];
  tips: string[];
  port?: number;
  /** rota de parada educada (ADR-007), ex.: /api/admin/shutdown */
  parar?: string;
  native?: string;
  [extra: string]: unknown;
}

/** Alvos de limpeza padrao de um app novo (`ij`). */
export const ALVOS_PADRAO = ["node_modules", "__pycache__", ".venv", "*.bak", "*.old", "*.log"];

export const specVazio = (): Spec => ({ dirs: [], files: [], run_values: [], pip: [], ollama: [], winget: [], npm: [], tasks: [] });

export async function carregarProjetos(): Promise<Projeto[]> {
  const t = await chamar<string | null>("load_projects");
  return t ? JSON.parse(t) : [];
}

export const salvarProjetos = (p: Projeto[]) => chamar<void>("save_projects", { json: JSON.stringify(p, null, 2) });
export const tamanhoDoProjeto = (path: string) => chamar<number>("project_size", { path });
export const detectarProjeto = (path: string) => chamar<{ name: string; kind: string; actions: Acao[] }>("detect_project", { path });
export const varrerApps = (root: string) => chamar<{ path: string; manifest?: string | null }[]>("scan_apps", { root });
export const statusAgora = () => chamar<Record<string, boolean>>("status_now");
export const manterViva = (on: boolean) => chamar<void>("set_keep_alive", { on });
export const atualizacaoPendente = () => chamar<boolean>("update_pending");
export const aplicarAtualizacao = () => chamar<void>("apply_update");
export const varrerEntrada = () => chamar<string[]>("scan_inbox");
/** So pacote entra: pasta e recusada; .zip de pacote vira .mrl; o resto e recusado (erro com o motivo). */
export const prepararPacote = (path: string) => chamar<string>("preparar_pacote", { path });
export const previaDesinstalar = (p: Projeto, outros: string[]) =>
  chamar<{ kind: string; value: string; exists: boolean; checked: boolean }[]>("uninstall_preview", {
    path: p.path,
    spec: p.spec,
    optional: p.optional,
    others: outros,
  });
export const desinstalarProjeto = (path: string, sel: { kind: string; value: string }[]) =>
  chamar<{ trashed: boolean }>("uninstall_project", { path, sel });

export const abrirPasta = (path: string) => chamar<void>("open_folder", { path });
export const rodarAcao = (path: string, command: string) => chamar<void>("run_action", { path, command });
export const abrirSteam = (appId: string | number) => chamar<void>("open_steam", { appId });
export const portaAberta = (port: number) => chamar<boolean>("port_open", { port });
export const derrubarPorta = (port: number) => chamar<unknown>("stop_port", { port });
export const descobrirInstalacoes = (path: string) => chamar<{ kind: string; value: string }[]>("discover_installs", { path });
/** Porta de uma URL local (`dj`). */
export const portaDaUrl = (url: string) => Number(new URL(url).port) || 80;
export const esperar = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

let raiz: Promise<string> | null = null;
/** Pasta da Central (`e0`); guardada depois da primeira chamada. */
export const raizDaCentral = () => (raiz ??= chamar<string>("app_root"));
export const pastaDosApps = async () => `${await raizDaCentral()}\\Apps`;

/**
 * Acha no registro o app de uma pasta varrida: pelo caminho; senao pelo `id` do manifesto, desde que o
 * caminho registrado nao esteja entre as pastas achadas (a Central ou o app mudou de lugar).
 */
export function acharRegistrado(lista: Projeto[], path: string, id: string | undefined, achados: string[]): Projeto | undefined {
  const igual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return (
    lista.find((p) => igual(p.path, path)) ??
    lista.find((p) => !!id && p.id === id && !achados.some((a) => igual(a, p.path)))
  );
}

/** Junta o manifesto `central.json` de uma pasta com o app ja registrado (`_j`). */
export function mesclarManifesto(atual: Projeto | undefined, path: string, m: Partial<Projeto>): Projeto {
  const base: Projeto = atual ?? {
    id: m.id ?? crypto.randomUUID(),
    name: m.name ?? "App",
    path,
    kind: "",
    glyph: "📦",
    description: "",
    category: "ferramenta",
    hue: 210,
    actions: [],
    targets: ALVOS_PADRAO,
    spec: specVazio(),
    optional: specVazio(),
    keep: [],
    tips: [],
  };
  const { id: _id, path: _path, ...resto } = m;
  return { ...base, ...resto, path, id: base.id } as Projeto;
}

/** App novo a partir da deteccao de uma pasta sem manifesto. */
export function novoProjeto(path: string, d: { name: string; kind: string; actions: Acao[] }): Projeto {
  return {
    id: crypto.randomUUID(),
    name: d.name,
    path,
    kind: d.kind,
    glyph: "📦",
    description: "",
    category: "ferramenta",
    hue: Math.floor(Math.random() * 360),
    actions: d.actions,
    targets: ALVOS_PADRAO,
    spec: specVazio(),
    optional: specVazio(),
    keep: [],
    tips: [],
  };
}

/** Remove repetidos por id ou caminho (`$ne`); devolve o mesmo array se nao houver. */
export function semRepetidos(t: Projeto[]): Projeto[] {
  const e = t.filter((n, i) => t.findIndex((a) => a.id === n.id || a.path.toLowerCase() === n.path.toLowerCase()) === i);
  return e.length === t.length ? t : e;
}

/** Bytes legiveis (`Un`). */
export function formatarBytes(t: number): string {
  if (t < 1024) return `${t} B`;
  const u = ["KB", "MB", "GB", "TB"];
  let n = t / 1024;
  let i = 0;
  for (; n >= 1024 && i < u.length - 1; ) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`;
}

export async function escolherPasta(): Promise<string | null> {
  const t = await open({ directory: true, multiple: false });
  return typeof t === "string" ? t : null;
}

export async function escolherPacotes(): Promise<string[]> {
  const t = await open({
    multiple: true,
    directory: false,
    filters: [{ name: "Pacote da Central (.mrl)", extensions: ["mrl", "capp", "zip"] }],
  });
  return Array.isArray(t) ? t : typeof t === "string" ? [t] : [];
}
