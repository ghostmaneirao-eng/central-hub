// Estado do Baixar Midia fora do painel: a fila de downloads, os links achados e o historico sobrevivem a
// trocar de tela (o painel so le daqui). Os eventos dos processos sao ouvidos uma vez so, para sempre.
// O vigia ("watch") liga e desliga com o painel e, ao ligar, abre um servidor local: config, historico e
// leitura de link vao por ele (rapido) e, enquanto ele nao responde, pela ponte de sempre (abre um Python).
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useSyncExternalStore } from "react";
import { chamar, direto } from "../../api";
import { tipoDoMeta, ultimoJson, type Tipo } from "./formato";

export interface Config {
  out_dir: string;
  parallel?: number;
  ffmpeg?: boolean;
}
export interface Meta {
  ev: "meta";
  title?: string;
  thumb?: string;
  duration?: number;
  kind?: string;
}
export interface Achado {
  url: string;
  title: string;
  origem: string;
  platform?: string;
  baixado?: boolean;
  fase: "novo" | "analisando" | "pronto" | "erro";
  meta?: Meta;
  jobId?: string;
  /** Hora em que chegou (para o brilho de "acabou de chegar"). */
  chegou: number;
}
/** O que o usuario escolheu na arvore de opcoes do Baixar. */
export type Formato = Tipo | "video-max";
export interface Job {
  id: string;
  foundUrl?: string;
  url: string;
  title: string;
  thumb?: string;
  duration?: number;
  kind: Tipo;
  formato: Formato;
  status: "fila" | "baixando" | "pronto" | "erro";
  pct: number;
  msg: string;
  /** "3,2 MB/s · faltam 0:35" quando o motor informa. */
  ritmo?: string;
  files: string[];
  size?: number;
  tentativas: number;
}
export interface Historico {
  url: string;
  title: string;
  kind: string;
  when: number | string;
  exists: boolean;
  size?: number;
  path: string;
}
export interface Vigia {
  state: string;
  app: string;
  title: string;
}

interface Estado {
  dir: string;
  jobs: Job[];
  achados: Achado[];
  /** Links mais antigos que sairam da lista (passou do limite). */
  descartados: number;
  config: Config | null;
  historico: Historico[];
  vigia: Vigia | null;
  porta: number | null;
  /** Downloads terminados que o usuario ainda nao viu (selo +N na pasta). */
  novos: number;
  erro: string;
}

export const LIMITE_ACHADOS = 50;
const MAX_LENDO = 3;
const MAX_TENTATIVAS = 2;
const ESPERA_RETENTATIVA = 5000;
/** Erros que valem tentar de novo sozinho (rede caiu, servidor ocupado). */
const ERRO_DE_REDE = /timed? ?out|tempo esgotado|conex|connection|network|rede|10054|10060|reset|temporar|HTTP Error 5\d\d|429|unreachable/i;

let st: Estado = { dir: "", jobs: [], achados: [], descartados: 0, config: null, historico: [], vigia: null, porta: null, novos: 0, erro: "" };
const ouvintes = new Set<() => void>();
const mudar = (f: (e: Estado) => Partial<Estado>) => {
  st = { ...st, ...f(st) };
  ouvintes.forEach((o) => o());
  bombear();
};
export const useBaixador = () =>
  useSyncExternalStore(
    (o) => (ouvintes.add(o), () => ouvintes.delete(o)),
    () => st,
  );
export const estadoAtual = () => st;

let seq = 0;
let painelAberto = false;
const esperando: Record<string, { ok: () => void; falha: (e: Error) => void }> = {};
const timers = new Set<ReturnType<typeof setTimeout>>();

// ---------- ponte: servidor do vigia, ou um Python novo ----------
async function ponte<T>(args: string[]): Promise<T | null> {
  const [cmd, arg] = args;
  if (st.porta && ["config", "history", "analyze", "setdir"].includes(cmd)) {
    const q = cmd === "analyze" ? `?url=${encodeURIComponent(arg)}` : cmd === "setdir" ? `?path=${encodeURIComponent(arg)}` : "";
    try {
      const r = await direto.localHttp(st.porta, "GET", `/${cmd}${q}`);
      if (r.status === 200) return JSON.parse(r.body) as T;
    } catch {
      /* vigia fechou: cai para a ponte */
    }
  }
  return ultimoJson<T>(await chamar<string>("bridge_call", { dir: st.dir, args }));
}

export function lerHistorico() {
  ponte<{ items: Historico[] }>(["history"])
    .then((r) => mudar(() => ({ historico: r?.items ?? [] })))
    .catch(() => mudar(() => ({ historico: [] })));
}

// ---------- notificacao do Windows ----------
function avisarFim(titulo: string, ok: boolean) {
  if (painelAberto && !(typeof document !== "undefined" && document.hidden)) return; // ele esta vendo a linha mudar
  invoke("plugin:notification|notify", { options: { title: ok ? "Download pronto" : "Download falhou", body: titulo } }).catch(() => {});
}

// ---------- eventos dos processos (uma vez, para sempre) ----------
let ouvindo = false;
function ouvir() {
  if (ouvindo) return;
  ouvindo = true;
  listen<{ id: string; line: string }>("proc-log", ({ payload: p }) => {
    if (!p.line.startsWith("{")) return;
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(p.line);
    } catch {
      return;
    }
    if (p.id === "bxw") return eventoDoVigia(ev);
    if (p.id.startsWith("bx-")) eventoDoDownload(p.id, ev);
  });
  listen<{ id: string }>("proc-exit", ({ payload: p }) => {
    if (p.id === "bxw") return mudar(() => ({ porta: null }));
    if (!p.id.startsWith("bx-")) return;
    const j = st.jobs.find((x) => x.id === p.id);
    if (j && j.status !== "pronto" && j.status !== "erro") falhou(p.id, j.msg && !/^Baixando|Conectando/.test(j.msg) ? j.msg : "o download parou");
  });
}

function eventoDoVigia(ev: Record<string, unknown>) {
  const s = (k: string) => (typeof ev[k] === "string" ? (ev[k] as string) : "");
  if (ev.ev === "porta" && typeof ev.port === "number") return mudar(() => ({ porta: ev.port as number }));
  if (ev.ev === "watch") return mudar(() => ({ vigia: { state: s("state"), app: s("app"), title: s("title") } }));
  if (ev.ev === "found" && s("url")) {
    const novo: Achado = { url: s("url"), title: s("title"), origem: s("origem") || "aba", platform: s("platform") || undefined, baixado: !!ev.baixado, fase: "novo", chegou: Date.now() };
    mudar((e) => {
      if (e.achados.some((x) => x.url === novo.url)) return {};
      const lista = [novo, ...e.achados];
      // so sai quem nao esta baixando; quem sai conta em "descartados"
      let fora = 0;
      while (lista.length > LIMITE_ACHADOS) {
        const k = lista.map((x) => !x.jobId).lastIndexOf(true);
        if (k < 0) break;
        lista.splice(k, 1);
        fora++;
      }
      return { achados: lista, descartados: e.descartados + fora };
    });
  }
}

function eventoDoDownload(id: string, ev: Record<string, unknown>) {
  const msg = typeof ev.msg === "string" ? ev.msg : "";
  if (ev.ev === "status") {
    const pct = /(\d+)%/.exec(msg);
    const ritmo = msg.split(" · ").slice(1).join(" · ");
    return mudar((e) => ({ jobs: e.jobs.map((j) => (j.id === id ? { ...j, status: "baixando", msg, pct: pct ? +pct[1] : j.pct, ritmo: ritmo || undefined } : j)) }));
  }
  if (ev.ev === "done") {
    const j = st.jobs.find((x) => x.id === id);
    esperando[id]?.ok();
    delete esperando[id];
    mudar((e) => ({
      novos: e.novos + 1,
      jobs: e.jobs.map((x) => (x.id === id ? { ...x, status: "pronto", pct: 100, msg: "Pronto", ritmo: undefined, files: (ev.files as string[]) ?? [], size: ev.size as number } : x)),
    }));
    setTimeout(lerHistorico, 400);
    if (j) avisarFim(j.title, true);
    return;
  }
  if (ev.ev === "error") falhou(id, msg || "falhou");
}

/** Erro: tenta de novo sozinho se parece rede caindo; senao, marca erro e avisa. */
function falhou(id: string, msg: string) {
  const j = st.jobs.find((x) => x.id === id);
  if (!j) return;
  if (j.tentativas < MAX_TENTATIVAS && ERRO_DE_REDE.test(msg)) {
    mudar((e) => ({ jobs: e.jobs.map((x) => (x.id === id ? { ...x, status: "erro", msg: `Conexão caiu, tentando de novo em ${ESPERA_RETENTATIVA / 1000} s…`, ritmo: undefined } : x)) }));
    const t: ReturnType<typeof setTimeout> = setTimeout(() => {
      timers.delete(t);
      mudar((e) => ({ jobs: e.jobs.map((x) => (x.id === id && x.status === "erro" ? { ...x, status: "fila", pct: 0, msg: "Na fila", tentativas: x.tentativas + 1 } : x)) }));
    }, ESPERA_RETENTATIVA);
    timers.add(t);
    return;
  }
  esperando[id]?.falha(new Error(msg));
  delete esperando[id];
  mudar((e) => ({ jobs: e.jobs.map((x) => (x.id === id ? { ...x, status: "erro", msg, ritmo: undefined } : x)) }));
  avisarFim(j.title, false);
}

// ---------- fila e leitura de links ----------
let bombeando = false;
function bombear() {
  if (bombeando || !st.dir) return;
  bombeando = true;
  try {
    // downloads: comeca o proximo enquanto houver vaga (config.parallel, padrao 2)
    const vagas = st.config?.parallel ?? 2;
    let rodando = st.jobs.filter((j) => j.status === "baixando").length;
    for (const j of st.jobs.filter((x) => x.status === "fila").reverse()) {
      if (rodando >= vagas) break;
      rodando++;
      st = { ...st, jobs: st.jobs.map((x) => (x.id === j.id ? { ...x, status: "baixando", msg: "Conectando…" } : x)) };
      chamar("start_bridge", { id: j.id, dir: st.dir, args: ["download", j.url, j.formato] }).catch((e) => falhou(j.id, String(e)));
    }
    // links: ate MAX_LENDO lidos ao mesmo tempo
    let lendo = st.achados.filter((a) => a.fase === "analisando").length;
    for (const a of st.achados.filter((x) => x.fase === "novo")) {
      if (lendo >= MAX_LENDO) break;
      lendo++;
      st = { ...st, achados: st.achados.map((x) => (x.url === a.url ? { ...x, fase: "analisando" } : x)) };
      ponte<Meta>(["analyze", a.url])
        .then((m) => mudar((e) => ({ achados: e.achados.map((x) => (x.url === a.url ? (m && m.ev === "meta" ? { ...x, meta: m, title: m.title || x.title, fase: "pronto" } : { ...x, fase: "erro" }) : x)) })))
        .catch(() => mudar((e) => ({ achados: e.achados.map((x) => (x.url === a.url ? { ...x, fase: "erro" } : x)) })));
    }
  } finally {
    bombeando = false;
  }
  ouvintes.forEach((o) => o());
}

// ---------- acoes ----------
/** Painel abriu: liga o vigia (le de novo a area de transferencia) e carrega config e historico. */
export function abrirPainel(dir: string) {
  ouvir();
  painelAberto = true;
  if (st.dir !== dir) st = { ...st, dir };
  chamar("start_bridge", { id: "bxw", dir, args: ["watch"] }).catch((e) => mudar(() => ({ vigia: { state: "erro", app: "", title: String(e) } })));
  ponte<Config>(["config"])
    .then((c) => c && mudar(() => ({ config: c })))
    .catch(() => {});
  lerHistorico();
  bombear();
  return () => {
    painelAberto = false;
    chamar("stop_process", { id: "bxw" }).catch(() => {});
    mudar(() => ({ porta: null }));
  };
}

export function enfileirar(i: { url: string; title?: string; thumb?: string; duration?: number }, kind: Tipo, formato: Formato = kind, foundUrl?: string) {
  const id = `bx-${Date.now()}-${seq++}`;
  mudar((e) => ({ jobs: [{ foundUrl, id, url: i.url, title: i.title || i.url, thumb: i.thumb, duration: i.duration, kind, formato, status: "fila", pct: 0, msg: "Na fila", files: [], tentativas: 0 }, ...e.jobs] }));
  return id;
}

export const baixarAchado = (a: Achado, formato?: Formato) =>
  new Promise<void>((ok, falha) => {
    const kind = formato === "audio" ? "audio" : formato === "gif" ? "gif" : formato === "image" ? "image" : tipoDoMeta(a.meta?.kind);
    const id = enfileirar({ url: a.url, title: a.meta?.title || a.title, thumb: a.meta?.thumb, duration: a.meta?.duration }, kind, formato ?? kind, a.url);
    esperando[id] = { ok, falha };
    mudar((e) => ({ achados: e.achados.map((x) => (x.url === a.url ? { ...x, jobId: id } : x)) }));
  });

export function cancelar(id: string) {
  chamar("stop_process", { id }).catch(() => {});
  delete esperando[id];
  mudar((e) => ({ jobs: e.jobs.filter((j) => j.id !== id), achados: e.achados.map((x) => (x.jobId === id ? { ...x, jobId: undefined } : x)) }));
}
export const tentarDeNovo = (id: string) => mudar((e) => ({ jobs: e.jobs.map((x) => (x.id === id ? { ...x, status: "fila", pct: 0, msg: "Na fila", tentativas: 0 } : x)) }));
export const tirarJob = (id: string) => {
  const j = st.jobs.find((x) => x.id === id);
  if (j?.status === "baixando") chamar("stop_process", { id }).catch(() => {});
  delete esperando[id];
  mudar((e) => ({ jobs: e.jobs.filter((x) => x.id !== id) }));
};
export const tirarAchado = (url: string) => mudar((e) => ({ achados: e.achados.filter((x) => x.url !== url) }));
export const verNovos = () => st.novos && mudar(() => ({ novos: 0 }));
export const setErro = (erro: string) => mudar(() => ({ erro }));

export async function trocarPasta(p: string) {
  const r = await ponte<{ ev: string; out_dir?: string; msg?: string }>(["setdir", p]).catch(() => null);
  if (r && r.ev === "config") mudar((e) => ({ config: e.config && { ...e.config, out_dir: r.out_dir ?? e.config.out_dir }, erro: "" }));
  else setErro(r?.msg ?? "não consegui trocar a pasta");
}

/** Testes: zera tudo. */
export function _zerar() {
  timers.forEach((t) => clearTimeout(t));
  timers.clear();
  st = { dir: "", jobs: [], achados: [], descartados: 0, config: null, historico: [], vigia: null, porta: null, novos: 0, erro: "" };
}
export const _eventos = { eventoDoVigia, eventoDoDownload, falhou };
