// So no navegador (npm run dev fora do Tauri): responde o IPC com dados de exemplo, para comparar a
// tela no navegador, sem a Central. Nunca entra no build do Tauri (main.tsx so importa em DEV).
import { emit } from "@tauri-apps/api/event";
const armSim = { estado: "parado" as string }; // Otimizador: estado da analise do disco simulada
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
  { ...app("aewhisper", "Transcritor", "🎙️", "servidor", 22, 5000), native: "aewhisper" },
  { ...app("baixador", "Baixar Mídia", "⬇️", "ferramenta", 200), native: "baixador" },
  { ...app("faixas", "Gravador de Chamadas", "🎧", "ferramenta", 235, 47835), native: "gravacao" },
  { ...app("limpeza", "Otimizador", "🧹", "ferramenta", 140), native: "limpeza" },
  app("remote", "Controle pelo Celular", "📱", "ferramenta", 280),
  app("analisador-pc", "Monitor do PC", "🩺", "ferramenta", 160),
  app("buscador-vagas", "Radar de Vagas", "💼", "ferramenta", 45),
  app("screenshare", "Transmitir Tela", "🖥️", "ferramenta", 190),
  app("gerenciador-steam", "Biblioteca Steam", "🎮", "ferramenta", 260),
];
const TIPOS_SIM: Record<string, string> = {
  aewhisper: "Legendas animadas para Reels", baixador: "Download Tool", faixas: "Vozes do Discord em faixas do OBS",
  limpeza: "Manutenção do Windows", remote: "PC pelo celular", "analisador-pc": "Peças, gargalo e upgrades",
  "buscador-vagas": "Vagas de design e vídeo", screenshare: "Tela pela internet", "gerenciador-steam": "Roleta da biblioteca",
};
for (const p of projetos) p.kind = TIPOS_SIM[p.id] ?? "";

/** Servidores locais dos apps (`local_http`): AeWhisper na 5000. */
import exemploLegendas from "./exemploLegendas.json";

function servidorSimulado({ port, method, path, body }: { port: number; method: string; path: string; body?: string | null }) {
  const ok = (o: unknown) => ({ status: 200, body: JSON.stringify(o) });
  // Transcritor: legenda de video (fase 4). O video nao existe aqui: a previa usa o relogio proprio.
  if (port === 5000 && path === "/legendas/efeitos")
    return ok(Object.entries(exemploLegendas).map(([id]) => ({ id, nome: id, fabrica: true })));
  if (port === 5000 && method === "POST" && path === "/legendas/video") return ok({ job_id: "lv1", status: "queued" });
  if (port === 5000 && path === "/legendas/fila" && method === "GET")
    return ok({
      itens: [
        { id: "lv1", nome: "entrevista corte 01", status: "done", efeito: "pop", criado: 1, duracao: 42, editado: true },
        { id: "lv2", nome: "bastidores gravação", status: "running", etapa: "transcrevendo", efeito: "pop", criado: 2 },
        { id: "lv3", nome: "dica rápida 03", status: "queued", efeito: "pop", criado: 3 },
        { id: "lv4", nome: "arquivo corrompido", status: "error", error: "ffprobe: Invalid data found when processing input", criado: 4 },
      ],
    });
  if (port === 5000 && path === "/legendas/fila" && method === "POST") return ok({ criados: ["lv5"], recusados: [] });
  if (port === 5000 && path.startsWith("/legendas/video/") && path.endsWith("/edicao")) return ok(method === "GET" ? {} : { ok: true });
  if (port === 5000 && path.startsWith("/legendas/video/") && method === "DELETE") return ok({ ok: true });
  if (port === 5000 && path === "/jobs/lv1")
    return ok({ status: "done", result: { video: { width: 1080, height: 1920, fps: 30, duration: 6 }, legendas: exemploLegendas.pop, colors: { texto: "#FFFFFF", destaque: "#64D2FF", contorno: "#000000", alternativas: ["#FF375F", "#32D74B", "#FFD60A"], fundo: "#2A2F36", paleta: ["#2A2F36"] }, transcription: { segments: [{ words: exemploLegendas.pop.words.map((w) => ({ word: w.word, start: w.start, end: w.end, emphasis: w.emphasized ? 1 : 0 })) }] } } });
  if (port === 5000 && method === "POST" && path === "/legendas") {
    const pedido = JSON.parse(body || "{}") as { effect?: string; words?: { word: string; emphasis?: number }[]; colors?: { destaque: string } };
    const base = exemploLegendas[(pedido.effect ?? "pop") as keyof typeof exemploLegendas] ?? exemploLegendas.pop;
    // simula a correcao: troca o texto e o destaque das palavras na mesma posicao
    const ws = pedido.words;
    const comCor = pedido.colors ? { ...base, words: base.words.map((w) => ({ ...w, highlight_color: w.highlight_color && pedido.colors!.destaque })) } : base;
    return ok(ws ? { ...comCor, words: comCor.words.slice(0, ws.length).map((w, i) => ({ ...w, word: ws[i].word, emphasized: (ws[i].emphasis ?? 0) >= 0.6 })) } : comCor);
  }
  if (port === 5000 && method === "GET") {
    if (path === "/health")
      return ok({ model_loaded: true, server_version: "2.4.0", model_size: "large-v3", compute_type: "float16", device: "cuda", gpu_name: "RTX 3060", vram_total_gb: 12, vram_free_gb: 7.4, jobs_running: 1, jobs_queued: 1, queue_paused: false, requests_served: 128, requests_failed: 2, uptime_seconds: 5400 });
    if (path === "/jobs")
      return ok({
        jobs: [
          { job_id: "a1", status: "done", comp_name: "Entrevista 01", delivered: true, duration_seconds: 38 },
          { job_id: "b2", status: "review", comp_name: "Entrevista 02" },
          { job_id: "c3", status: "running", filename: "clipe.wav", transcription_level: "palavra", etapa: "alinhando" },
        ],
      });
    if (path === "/claude/status") return ok({ has_key: true, model: "claude-sonnet-5-5" });
    if (path === "/learn") return ok({ enabled: true, rules: [{ de: "cloud", para: "Claude", antes: "o", depois: "ajuda", ativa: true, vezes: 4 }] });
    if (path === "/bridge/status") return ok({ after_online: false });
    if (path === "/jobs/b2")
      return ok({ status: "review", comp_name: "Entrevista 02", result: { segments: [{ start: 1.2, end: 2.4, text: "o cloud ajuda" }, { start: 4.8, end: 5.6, text: "bom dia" }] } });
  }
  if (port === 47835 && method === "GET") {
    if (path === "/api/estado")
      return ok({
        obs: true,
        gravacao: { ativa: true, pausada: false, duracaoMs: 754_000 },
        partesAgora: 2,
        discord: true,
        ultimaGravacao: { fim: 1, duracaoS: 3720, partes: 4, videos: ["v.mkv"], pasta: "b" },
        verificacao: { estado: "ok", backup: "apagado" },
        alertas: [{ chave: "extra:9", msg: "Rafa entrou sem faixa livre: grava só em arquivo WAV (extra)." }],
        fatiar: { ativo: true, rodando: true, partes: 2, proximoEmMs: 312_000, cadaMinutos: 15, esperarSilencioSeg: 10, porTamanhoGB: 0, modo: "gravacao", cortarExtras: true, gravando: true },
        sessao: { ativa: true, extras: [], graves: 0 },
        pessoas: [
          { id: "1", nome: "Leo", db: 0, faixa: 2, estado: "ouvido" },
          { id: "2", nome: "Ana Souza", db: -3.5, faixa: 3, estado: "falando" },
        ],
        faixas: { livres: ["4", "5"], total: 4, mapa: [{ faixa: 2, canal: "M", pessoa: { id: "1", nome: "Leo", presente: true } }, { faixa: 3, canal: "M", pessoa: { id: "2", nome: "Ana", presente: true } }, { faixa: 4, canal: "M", pessoa: null }, { faixa: 5, canal: "M", pessoa: null }] },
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
  (window as { __CENTRAL_SIMULADA__?: boolean }).__CENTRAL_SIMULADA__ = true;
  // ?perfil=demo: entra com um perfil ficticio (prints da documentacao)
  if (new URLSearchParams(location.search).get("perfil") === "demo")
    localStorage.setItem("central.perfil", JSON.stringify({ nome: "Ana Souza", usuario: "ana.souza", cor: "#2F6FEB", moldura: "aurora", recado: "Fazendo vídeos e jogando à noite", presenca: "online", redes: { instagram: "", facebook: "", tiktok: "" }, criadoEm: 1 }));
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
          if (a[0] === "loja") return { code: 0, out: "", resultado: { ok: true, repo: "simulado", central: null, apps: projetos.map((p, i) => ({ id: p.id, nome: p.name, versao: "1.1.0", instalada: i % 2 ? "1.0.0" : "", estado: i % 2 ? "atualizar" : "instalar" })) } };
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
          return { estado: armSim.estado, raiz: armSim.estado === "parado" ? "" : "C:\\", arquivos: 0, bytes: 0, erro: "" };
        case "arm_analisar": {
          // Otimizador: progresso por 3 s e depois a analise pronta (pastas com tipos para o mapa de blocos)
          armSim.estado = "analisando";
          let n = 0;
          const t = setInterval(() => {
            n++;
            void emit("arm-progresso", { arquivos: n * 41_000, bytes: n * 64_000_000_000, pasta: "C:\\Users\\voce\\AppData" });
            if (n >= 6) {
              clearInterval(t);
              armSim.estado = "pronto";
              void emit("arm-fim", null);
            }
          }, 500);
          return null;
        }
        case "arm_cancelar":
          armSim.estado = "parado";
          return null;
        case "arm_pasta": {
          const G = 1_000_000_000;
          const p = (nome: string, t: number, dom: number) => ({ nome, caminho: "C:\\" + nome, tamanho: t * G, tem_filhos: true, categorias: Array.from({ length: 8 }, (_, i) => (i === dom ? t * 0.7 * G : i === 7 ? t * 0.3 * G : 0)) });
          const pastas = [p("Jogos", 180, 5), p("Users", 96, 2), p("Windows", 38, 6), p("Program Files", 31, 5), p("Fotos", 22, 1), p("Músicas", 9, 3), p("Projetos", 7, 0), p("Backup", 5, 4)];
          return { caminho: "C:\\", tamanho: 392 * G, arquivos: 812_000, pastas, pequenos: 4 * G, categorias: [7, 22, 70, 9, 5, 212, 38, 29].map((x) => x * G * 0.98) };
        }
        case "arm_sugestoes":
          return [{ titulo: "Pasta de Downloads", tamanho: 14_000_000_000, dica: "Abra e apague o que você já não usa.", caminho: "C:\\Users\\voce\\Downloads" }];
        case "arm_maiores":
          return [{ caminho: "C:\\Jogos\\jogo.pak", tamanho: 48_000_000_000 }, { caminho: "C:\\Users\\voce\\video.mp4", tamanho: 9_000_000_000 }];
        case "arm_lixeira":
        case "arm_restaurar":
        case "arm_abrir":
        case "arm_desinstalar_programa":
          return null;
        case "arm_programas":
          return [
            { id: "x", nome: "7-Zip", editora: "Igor Pavlov", tamanho: 5_000_000 },
            { id: "y", nome: "Steam", editora: "Valve", tamanho: 640_000_000 },
            { id: "z", nome: "Visual Studio Code", editora: "Microsoft", tamanho: 410_000_000 },
            { id: "w", nome: "Driver de áudio", editora: "", tamanho: 0 },
          ];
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
            nome: new URLSearchParams(location.search).has("app") ? "Baixar Mídia" : "Central",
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
        case "plugin:dialog|open":
          return "C:\Videos\exemplo vertical.mp4";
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
