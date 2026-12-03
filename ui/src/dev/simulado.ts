// So no navegador (npm run dev fora do Tauri): responde o IPC com dados de exemplo, para comparar a
// tela no navegador, sem a Central. Nunca entra no build do Tauri (main.tsx so importa em DEV).
import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";

const RAIZ = "C:\\Users\\voce\\Documents\\Central";
const CONFIG_EXEMPLO = JSON.stringify(
  {
    token: "COLE_AQUI_O_TOKEN_DO_BOT",
    guildId: "ID_DO_SERVIDOR",
    porta: 47835,
    obs: { url: "ws://127.0.0.1:4455", senha: "", cena: "Gravação" },
    faixas: [2, 3, 4, 5, 6],
    ignorarBots: true,
    duck: { ativo: true, fontes: ["Áudio da janela"], threshold: -40 },
  },
  null,
  2,
);
let configSim: string | null = null;

const app = (id: string, name: string, glyph: string, category: string, hue: number, port?: number) => ({
  id,
  name,
  path: `${RAIZ}\\Apps\\${name}`,
  kind: "",
  glyph,
  description: "",
  category,
  hue,
  actions: [{ label: "Abrir", command: "Iniciar.bat" }],
  targets: [],
  spec: { dirs: [], files: [], run_values: [], pip: [], ollama: [], winget: [], npm: [], tasks: [] },
  optional: { dirs: [], files: [], run_values: [], pip: [], ollama: [], winget: [], npm: [], tasks: [] },
  keep: [],
  tips: [],
  ...(port ? { port } : {}),
});

const projetos = [
  { ...app("aewhisper", "AeWhisper", "🎙️", "servidor", 22, 5000), native: "aewhisper" },
  { ...app("baixador", "Download Media Tool", "⬇️", "ferramenta", 200), native: "baixador" },
  { ...app("faixas", "Discord Faixas OBS", "🎧", "ferramenta", 235, 47835), native: "gravacao" },
  { ...app("limpeza", "Limpeza PC", "🧹", "ferramenta", 140), native: "limpeza" },
  app("remote", "Controle Remoto", "📱", "ferramenta", 280),
];

/** Servidores locais dos apps (`local_http`): AeWhisper na 5000. */
function servidorSimulado({ port, method, path }: { port: number; method: string; path: string }) {
  const ok = (o: unknown) => ({ status: 200, body: JSON.stringify(o) });
  if (port === 5000 && method === "GET") {
    if (path === "/health")
      return ok({ model_loaded: true, server_version: "2.4.0", model_size: "large-v3", compute_type: "float16", device: "cuda", gpu_name: "RTX 3060", vram_total_gb: 12, vram_free_gb: 7.4, jobs_running: 1, jobs_queued: 1, queue_paused: false, requests_served: 128, requests_failed: 2, uptime_seconds: 5400 });
    if (path === "/jobs")
      return ok({
        jobs: [
          { job_id: "a1", status: "done", comp_name: "Entrevista 01", review_status: "delivered", review: { total: 42, claude_changed: 5 }, duration_seconds: 38 },
          { job_id: "b2", status: "review", comp_name: "Entrevista 02", review: { total: 30, claude_changed: 3 } },
          { job_id: "c3", status: "running", filename: "clipe.wav", transcription_level: "palavra", etapa: "alinhando" },
        ],
      });
    if (path === "/claude/status") return ok({ has_key: true, model: "claude-sonnet-5-5" });
    if (path === "/learn") return ok({ enabled: true, rules: [{ de: "cloud", para: "Claude", antes: "o", depois: "ajuda", ativa: true, vezes: 4 }] });
    if (path === "/bridge/status") return ok({ after_online: false });
    if (path.endsWith("/review"))
      return ok({ comp_name: "Entrevista 02", total: 2, claude: { ok: true }, claude_changed: 1, captions: [{ id: "1", start: 1.2, original: "o cloud ajuda", claude: "o Claude ajuda", final: "o Claude ajuda" }, { id: "2", start: 4.8, original: "bom dia", claude: "bom dia", final: "bom dia" }] });
  }
  if (port === 47835 && method === "GET") {
    if (path === "/api/estado")
      return ok({
        obs: true,
        gravacao: { ativa: true, pausada: false, duracaoMs: 754_000 },
        partesAgora: 2,
        alertas: [],
        captura: { titulo: "Minecraft", exe: "javaw.exe" },
        atalhos: [{ nome: "gravar", atalho: "Ctrl+Alt+R" }],
        fatiar: { ativo: true, rodando: true, partes: 2, proximoEmMs: 312_000, cadaMinutos: 15, esperarSilencioSeg: 10, porTamanhoGB: 0, modo: "gravacao", cortarExtras: true, gravando: true },
        sessao: { ativa: true, extras: [], graves: 0 },
        pessoas: [
          { id: "1", nome: "Ana", db: 0, faixa: 2, estado: "ouvido" },
          { id: "2", nome: "Ana", db: -3.5, faixa: 3, canal: "L", estado: "falando" },
        ],
        faixas: { livres: [4, 5], total: 4 },
        duck: { ativo: true, fontes: [], threshold: -40, ratio: 6 },
      });
    if (path === "/api/sons")
      return ok({
        sons: [
          { id: "a", nome: "Aplausos", emoji: "👏", inicio: 0, fim: null, volumeDb: 0, duracao: 3.2, favorito: true, usos: 9 },
          { id: "b", nome: "Buzina", emoji: "📯", inicio: 0, fim: null, volumeDb: 0, duracao: 1.4, usos: 3 },
          { id: "c", nome: "Risada", emoji: "😂", inicio: 0.4, fim: 2.1, volumeDb: -2, duracao: 4 },
        ],
        tocando: "c",
        progresso: { desde: 1, duracaoMs: 4000, decorridoMs: 1000 },
        destino: { discord: true, obs: true },
        discordPronto: true,
        obsPronto: true,
      });
    if (path === "/api/niveis") return ok({ "1": Math.random(), "2": Math.random() * 0.6 });
    if (path.startsWith("/api/som/onda")) return ok({ picos: Array.from({ length: 80 }, (_, i) => Math.abs(Math.sin(i / 5)) * 0.9) });
  }
  return { status: 404, body: "{}" };
}

/** `?vazio` na URL simula a Central sem apps. */
const vazio = new URLSearchParams(location.search).has("vazio");
let salvo = JSON.stringify(vazio ? [] : projetos, null, 2);

const atualizacaoSimulada = new URLSearchParams(location.search).has("atualizacao");

export function ligarSimulado() {
  if (atualizacaoSimulada) setTimeout(() => void emit("update-ready", null), 2500);
  // `?janela=panel-limpeza` (ou instalador/desinstalador) simula as outras janelas da Central.
  mockWindows(new URLSearchParams(location.search).get("janela") ?? "main");
  mockIPC(
    (cmd, args) => {
      const req = (args as { req?: { action: string } } | undefined)?.req;
      const acao = req?.action ?? cmd;
      switch (acao) {
        case "load_projects":
          return salvo;
        case "save_projects":
          salvo = (args as { json: string }).json;
          return null;
        case "app_root":
          return RAIZ;
        case "status_now":
          return { aewhisper: true };
        case "project_size":
          return 123_456_789;
        // aba Configuracoes (so o app Discord Faixas OBS tem config no simulador)
        case "config_listar":
          return String((req as { path?: string }).path).includes("Discord") ? [{ arquivo: "config.json", modelo: "config.example.json", existe: !!configSim, formato: "json" }] : [];
        case "config_ler":
          return { texto: configSim ?? CONFIG_EXEMPLO, do_modelo: !configSim };
        case "config_gravar": {
          const t = (req as { texto?: string }).texto ?? "";
          JSON.parse(t);
          configSim = t;
          return null;
        }
        case "preparar_pacote": {
          const f = String((req as { path?: string }).path || "");
          if (!/\.(mrl|capp|zip)$/i.test(f)) throw "Pastas não entram na Central: use o pacote .mrl do programa.";
          return f.replace(/(\.(mrl|capp))?\.zip$/i, (_m, e) => e || ".mrl");
        }
        case "scan_apps":
        case "scan_inbox":
        case "take_pending_open":
          return [];
        case "discover_installs":
          return [
            { kind: "pip", value: "whisperx" },
            { kind: "winget", value: "Gyan.FFmpeg" },
          ];
        case "port_open":
          return false;
        case "scan_cleanable":
          return [
            { path: `${RAIZ}\\Apps\\X\\__pycache__`, name: "__pycache__", size: 2_400_000 },
            { path: `${RAIZ}\\Apps\\X\\node_modules`, name: "node_modules", size: 180_000_000 },
          ];
        case "uninstall_preview":
          return [
            { kind: "folder", value: "pasta", label: "Pasta do app", detail: `${RAIZ}\\Apps\\X`, size: 123_456_789, exists: true, checked: true, shared_by: [] },
            { kind: "pip", value: "whisperx", label: "whisperx", detail: "pacote Python", source: "install.ps1", size: 0, exists: true, checked: false, shared_by: ["PulseCut"] },
          ];
        case "engine_run": {
          const a = (args as { args: string[] }).args;
          if (a[0] === "list") return { code: 0, out: "", resultado: { apps: projetos.map((p) => ({ id: p.id, nome: p.name, estado: { versao: "1.0.0" } })), compartilhaveis: projetos.map((p) => ({ id: p.id, tamanho: 50_000_000 })) } };
          if (a[0] === "doctor") return { code: 0, out: "", resultado: { itens: [{ nome: "Windows", estado: "ok", detalhe: "Windows 11 Pro" }, { nome: "Node.js", estado: "aviso", detalhe: "não encontrado", como: "winget install OpenJS.NodeJS" }] } };
          return { code: 1, out: "simulado", resultado: null };
        }
        case "read_log_tail":
          return [];
        case "plugin:app|version":
          return "1.8.11";
        case "clean_catalog":
          return [
            { id: "temp_user", label: "Temporários do usuário", group: "Windows", default: true },
            { id: "temp_win", label: "Temporários do Windows", group: "Windows", admin: true, default: true },
            { id: "chrome", label: "Cache do Chrome", group: "Navegadores", default: true },
            { id: "recycle", label: "Lixeira", group: "Lixeira" },
          ];
        case "clean_scan_one": {
          const id = (args as { req: { id: string } }).req.id;
          return { id, size: id === "chrome" ? 820_000_000 : 64_000_000, files: 120, found: true };
        }
        case "clean_run_one": {
          const id = (args as { req: { id: string } }).req.id;
          return { id, freed: id === "chrome" ? 810_000_000 : 60_000_000, files: 118, kept: 2 };
        }
        case "is_admin":
        case "admin_disponivel":
          return false;
        case "disk_free":
          return { drive: "C:", total: 512_000_000_000, free: 120_000_000_000 };
        case "arm_discos":
          return [{ raiz: "C:\\", letra: "C", total: 512_000_000_000, livre: 120_000_000_000 }];
        case "arm_status":
          return { estado: "parado", raiz: "", arquivos: 0, bytes: 0, erro: "" };
        case "arm_programas":
          return [{ id: "x", nome: "7-Zip", editora: "Igor Pavlov", tamanho: 5_000_000 }];
        case "update_pending":
          // `?atualizacao`: a Central nova "chega" 2 s depois de abrir
          return atualizacaoSimulada && performance.now() > 2000;
        case "bridge_call": {
          const a = (args as { args: string[] }).args;
          const js = (o: unknown) => `log qualquer\n${JSON.stringify(o)}`;
          if (a[0] === "config") return js({ ev: "config", out_dir: "C:\\Users\\voce\\Downloads\\Baixador", parallel: 2, ffmpeg: true });
          if (a[0] === "history")
            return js({ items: [{ url: "https://youtu.be/abc", title: "Aula de violão - parte 1", kind: "video", when: "1", exists: true, size: 48_000_000, path: "C:\\Users\\voce\\Downloads\\Baixador\\aula.mp4" }] });
          if (a[0] === "analyze") return js({ ev: "meta", title: "Vídeo achado na aba", duration: 214, kind: "video" });
          return js({ ev: "erro", msg: "simulado" });
        }
        case "start_bridge": {
          const id = (req as unknown as { id: string }).id;
          // O vigia anuncia o navegador e um link achado, como o motor real faz.
          if (id === "bxw")
            setTimeout(() => {
              void emit("proc-log", { id, line: JSON.stringify({ ev: "watch", state: "navegador", app: "Chrome", title: "YouTube" }), err: false });
              void emit("proc-log", { id, line: JSON.stringify({ ev: "found", url: "https://www.youtube.com/watch?v=xyz", title: "Vídeo achado", origem: "aba", platform: "youtube" }), err: false });
            }, 400);
          // um download de mentira: progresso e fim
          if (id.startsWith("bx-")) {
            const linha = (o: object) => void emit("proc-log", { id, line: JSON.stringify(o), err: false });
            [20, 55, 90].forEach((pct, i) => setTimeout(() => linha({ ev: "status", msg: `Baixando ${pct}%` }), 300 * (i + 1)));
            setTimeout(() => linha({ ev: "done", files: ["C:\\Users\\voce\\Downloads\\Baixador\\video.mp4"], size: 12_000_000 }), 1500);
          }
          return null;
        }
        case "stop_process": {
          // como o Rust: parar manda proc-exit com code null
          const id = (req as unknown as { id: string }).id;
          setTimeout(() => void emit("proc-exit", { id, code: null }), 200);
          return null;
        }
        case "inst_info":
          return {
            ehCentral: !new URLSearchParams(location.search).has("app"),
            nome: new URLSearchParams(location.search).has("app") ? "Download Media Tool" : "Central",
            versao: "1.8.11",
            existente: (new URLSearchParams(location.search).get("existente") as string) || null,
            versaoInstalada: "1.8.6",
            pastaInstalada: `${RAIZ}`,
            destPadrao: "C:\\Users\\voce\\AppData\\Local\\Central",
            tamanhoMb: 38,
            win11: false,
            pacotes: 0,
            auto: null,
          };
        case "inst_conteudo":
          return ["server.js", "central.json", "package.json", "README.md", "public\\", "lib\\"];
        case "inst_livre_gb":
          return 120;
        case "inst_validar":
          return (args as { req: { texto: string } }).req.texto;
        case "inst_executar":
          return null;
        case "des_info":
          return { versao: "1.8.11", raiz: RAIZ, tamanhoMb: 812, apps: projetos.map((p) => p.name), auto: null };
        case "local_http":
          return servidorSimulado(args as { port: number; method: string; path: string });
        default:
          console.info("[simulado]", acao, args);
          return null;
      }
    },
    { shouldMockEvents: true },
  );
}
