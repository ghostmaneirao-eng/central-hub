// Contrato com o Rust: 8 comandos de grupo `invoke(grupo, {req: {action, ...args}})` e 6 diretos.
// Os nomes dos argumentos sao os mesmos que `src-tauri/src/rotas.rs` le. Tipos de retorno detalhados
// ficam `unknown` onde a tela nao usa o retorno.
import { invoke } from "@tauri-apps/api/core";

type Sem = Record<string, never>;

export interface Acoes {
  proc: {
    start_process: { id: string; path: string; command: string };
    stop_process: { id: string; port?: number | null; parar?: string | null };
    start_bridge: { id: string; dir: string; args: string[] };
    stop_port: { port: number };
    port_open: { port: number };
    set_keep_alive: { on: boolean };
    status_now: Sem;
  };
  project: {
    project_size: { path: string };
    scan_cleanable: { path: string; targets?: string[] };
    clean_items: { project: string; items: string[]; targets?: string[] };
    discover_installs: { path: string };
    uninstall_preview: { path: string; spec?: unknown; optional?: unknown; others?: string[] };
    uninstall_project: { path: string; sel?: unknown[] };
    detect_project: { path: string };
    config_listar: { path: string };
    config_ler: { path: string; arquivo: string };
    config_gravar: { path: string; arquivo: string; texto: string };
  };
  open_target: {
    run_action: { path: string; command: string };
    open_folder: { path: string };
    open_app_window: { url: string; title?: string };
    open_steam: { appId: string | number };
    open_panel: { id: string };
    open_notch: Sem;
    close_notch: Sem;
  };
  central: {
    app_root: Sem;
    read_log_tail: { max?: number };
    scan_inbox: Sem;
    inbox_done: { path: string; ok: boolean };
    take_pending_open: Sem;
    update_pending: Sem;
    preparar_pacote: { path: string };
    apply_update: Sem;
  };
  cleaner: {
    clean_catalog: Sem;
    clean_scan_one: { id: string };
    clean_run_one: { id: string };
    is_admin: Sem;
    disk_free: Sem;
    relaunch_admin: Sem;
    preparar_admin: Sem;
    limpar_admin: { ids: string[] };
    escanear_admin: { ids: string[] };
    admin_disponivel: Sem;
  };
  installer: {
    inst_info: Sem;
    inst_conteudo: Sem;
    inst_arvore: { dest: string; sub?: string };
    inst_abrir_pasta: { dest: string };
    inst_fechar_tudo: Sem;
    inst_validar: { texto: string };
    inst_livre_gb: { texto: string };
    inst_executar: { dest: string };
    inst_abrir: Sem;
    inst_ver_registro: Sem;
    inst_atalhos: { mesa: boolean; barra: boolean };
    inst_sair: { codigo?: number };
  };
  uninstaller: {
    des_info: Sem;
    des_executar: { apagarDados?: boolean };
    central_desinstalar: Sem;
    central_pode_desinstalar: Sem;
  };
  storage: {
    arm_discos: Sem;
    arm_analisar: { raiz: string };
    arm_cancelar: Sem;
    arm_status: Sem;
    arm_pasta: { caminho: string };
    arm_maiores: { categoria?: number | null };
    arm_categorias: Sem;
    arm_abrir: { caminho: string };
    arm_lixeira: { caminho: string };
    arm_restaurar: { caminho: string };
    arm_sugestoes: Sem;
    arm_programas: Sem;
    arm_desinstalar_programa: { id: string };
  };
}

export type Grupo = keyof Acoes;

/** Chama uma acao de grupo. Ex.: `acao("proc", "port_open", { port: 8000 })`. */
export function acao<G extends Grupo, A extends keyof Acoes[G] & string, R = unknown>(
  grupo: G,
  action: A,
  ...args: Acoes[G][A] extends Sem ? [] : [Acoes[G][A]]
): Promise<R> {
  return invoke<R>(grupo, { req: { action, ...(args[0] ?? {}) } });
}

const GRUPOS: Record<Grupo, readonly string[]> = {
  proc: ["start_process", "stop_process", "start_bridge", "stop_port", "port_open", "set_keep_alive", "status_now"],
  project: ["project_size", "scan_cleanable", "clean_items", "discover_installs", "uninstall_preview", "uninstall_project", "detect_project", "config_listar", "config_ler", "config_gravar"],
  open_target: ["run_action", "open_folder", "open_app_window", "open_steam", "open_panel", "open_notch", "close_notch"],
  central: ["app_root", "read_log_tail", "scan_inbox", "inbox_done", "take_pending_open", "update_pending", "apply_update", "preparar_pacote"],
  cleaner: ["clean_catalog", "clean_scan_one", "clean_run_one", "is_admin", "disk_free", "relaunch_admin", "preparar_admin", "limpar_admin", "escanear_admin", "admin_disponivel"],
  installer: ["inst_info", "inst_conteudo", "inst_arvore", "inst_abrir_pasta", "inst_fechar_tudo", "inst_validar", "inst_livre_gb", "inst_executar", "inst_abrir", "inst_ver_registro", "inst_atalhos", "inst_sair"],
  uninstaller: ["des_info", "des_executar", "central_desinstalar", "central_pode_desinstalar"],
  storage: ["arm_discos", "arm_analisar", "arm_cancelar", "arm_status", "arm_pasta", "arm_maiores", "arm_categorias", "arm_abrir", "arm_lixeira", "arm_restaurar", "arm_sugestoes", "arm_programas", "arm_desinstalar_programa"],
};

/** Grupo de cada acao. */
export const GRUPO_DA_ACAO: Record<string, Grupo> = Object.fromEntries(
  (Object.entries(GRUPOS) as [Grupo, readonly string[]][]).flatMap(([g, acoes]) => acoes.map((a) => [a, g])),
);

/** Acha o grupo da acao sozinho; sem grupo, e comando direto. */
export function chamar<R = unknown>(action: string, args: Record<string, unknown> = {}): Promise<R> {
  const grupo = GRUPO_DA_ACAO[action];
  return grupo ? invoke<R>(grupo, { req: { action, ...args } }) : invoke<R>(action, args);
}

export interface RespostaHttp {
  status: number;
  body: string;
}

/** Os 6 comandos diretos (argumentos nomeados, sem `req`). */
export const direto = {
  loadProjects: () => invoke<string | null>("load_projects"),
  saveProjects: (json: string) => invoke<void>("save_projects", { json }),
  scanApps: (root: string) => invoke<unknown[]>("scan_apps", { root }),
  engineRun: (args: string[]) => invoke<unknown>("engine_run", { args }),
  localHttp: (port: number, method: string, path: string, body?: string) =>
    invoke<RespostaHttp>("local_http", { port, method, path, body: body ?? null }),
  bridgeCall: (dir: string, args: string[]) => invoke<string>("bridge_call", { dir, args }),
};

/** Eventos que o Rust emite. */
export const EVENTOS = [
  "proc-log",
  "proc-exit",
  "central-status",
  "central-changed",
  "update-ready",
  "app-changed",
  "open-capp",
  "inst-passo",
  "inst-fim",
  "arm-progresso",
  "arm-fim",
] as const;
