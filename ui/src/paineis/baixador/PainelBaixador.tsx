// Painel nativo do Download Media Tool, ex-Baixador de Video (`Ste` + fundo `gte`). Fala com o motor do app pela ponte:
// `bridge_call` (config, history, analyze, setdir) e `start_bridge` (vigia "watch" e cada "download").
// O vigia le a aba do navegador e os links copiados; nada e baixado sem o usuario pedir.
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { EASE_PAGINA } from "../../lib/movimento";
import { abrirPasta, escolherPasta } from "../../lib/projetos";
import { useTema } from "../../lib/tema";
import { Botao } from "../../ui/Botao";
import { Folha } from "../../ui/Folha";
import { Desenho, Icone } from "../../ui/Icones";
import { ListaAnimada } from "../../ui/ListaAnimada";
import { Arquivados } from "./Arquivados";
import {
  CHAVE_BIBLIOTECA,
  FILTRO_DO_TIPO,
  lerBiblioteca,
  linhaDoItem,
  NOME_DA_PLATAFORMA,
  ORIGEM,
  pastaDe,
  plataforma,
  tipoDoMeta,
  ultimoJson,
  type Biblioteca,
  type ItemArquivado,
  type Tipo,
} from "./formato";
import { voarAte } from "./voar";
import { LinhaDoVideo } from "./LinhaDoVideo";

interface Config {
  out_dir: string;
  parallel?: number;
  ffmpeg?: boolean;
}
interface Meta {
  ev: "meta";
  title?: string;
  thumb?: string;
  duration?: number;
  kind?: string;
}
/** Link achado pelo vigia, ainda nao baixado. */
interface Achado {
  url: string;
  title: string;
  origem: string;
  platform?: string;
  baixado?: boolean;
  fase: "novo" | "analisando" | "pronto" | "erro";
  meta?: Meta;
  jobId?: string;
}
interface Job {
  id: string;
  foundUrl?: string;
  url: string;
  title: string;
  thumb?: string;
  duration?: number;
  kind: Tipo;
  status: "fila" | "baixando" | "pronto" | "erro";
  pct: number;
  msg: string;
  files: string[];
  size?: number;
}
interface Historico {
  url: string;
  title: string;
  kind: string;
  when: string;
  exists: boolean;
  size?: number;
  path: string;
}
interface Vigia {
  state: string;
  app: string;
  title: string;
}
interface Linha {
  id: string;
  plat: string;
  kind: string;
  baixado: boolean;
  node: React.ReactNode;
}

/** Fundo de fios (`gte`). */
const textoDoVigia = (v: Vigia | null) =>
  !v || v.state === "iniciando"
    ? "Ligando o vigia do navegador…"
    : v.state === "navegador"
      ? `Lendo ${v.app}${v.title ? " · " + v.title : ""}`
      : v.state === "outro"
        ? `${v.app || "Outro programa"} em primeiro plano · abra um vídeo no navegador`
        : v.state === "desligado"
          ? "Vigia do navegador desligado"
          : `Vigia parado: ${v.title || "erro"}`;

const ENTRADA = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: EASE_PAGINA } }, exit: { opacity: 0, transition: { duration: 0.12 } } };

export function PainelBaixador({ dir, hue }: { dir: string; hue: number }) {
  const tema = useTema();
  const [vista, setVista] = useState<"lista" | "arquivo">("lista");
  const [erro, setErro] = useState("");
  const [pastaAberta, setPastaAberta] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [historico, setHistorico] = useState<Historico[]>([]);
  const [vigia, setVigia] = useState<Vigia | null>(null);
  const [achados, setAchados] = useState<Achado[]>([]);
  const [filtro, setFiltro] = useState("todos");
  const [lib, setLibBruto] = useState<Biblioteca>(lerBiblioteca);
  const seq = useRef(0);
  /** Promessas dos "clique e baixe" esperando o fim de cada job. */
  const esperando = useRef<Record<string, { ok: () => void; falha: (e: Error) => void }>>({});
  const setLib = useCallback((f: (b: Biblioteca) => Biblioteca) => setLibBruto((b) => f(b)), []);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_BIBLIOTECA, JSON.stringify(lib));
    } catch {
      /* sem espaco */
    }
  }, [lib]);

  const ponte = useCallback(async <T,>(args: string[]) => ultimoJson<T>(await chamar<string>("bridge_call", { dir, args })), [dir]);
  const lerHistorico = useCallback(() => {
    ponte<{ items: Historico[] }>(["history"])
      .then((r) => setHistorico(r?.items ?? []))
      .catch(() => setHistorico([]));
  }, [ponte]);

  useEffect(() => {
    ponte<Config>(["config"])
      .then((c) => c && setConfig(c))
      .catch(() => {});
    lerHistorico();
  }, [ponte, lerHistorico]);

  // Vigia do navegador enquanto o painel estiver aberto.
  useEffect(() => {
    chamar("start_bridge", { id: "bxw", dir, args: ["watch"] }).catch((e) => setVigia({ state: "erro", app: "", title: String(e) }));
    return () => {
      chamar("stop_process", { id: "bxw" }).catch(() => {});
    };
  }, [dir]);

  useEffect(() => {
    const fora = [
      listen<{ id: string; line: string }>("proc-log", ({ payload: p }) => {
        if (p.id === "bxw") {
          if (!p.line.startsWith("{")) return;
          let ev: { ev: string; state?: string; app?: string; title?: string; url?: string; origem?: string; platform?: string; baixado?: boolean };
          try {
            ev = JSON.parse(p.line);
          } catch {
            return;
          }
          if (ev.ev === "watch") setVigia({ state: ev.state ?? "", app: ev.app ?? "", title: ev.title ?? "" });
          else if (ev.ev === "found" && ev.url) {
            const novo: Achado = { url: ev.url, title: ev.title ?? "", origem: ev.origem ?? "aba", platform: ev.platform, baixado: ev.baixado, fase: "novo" };
            setAchados((a) => (a.some((x) => x.url === novo.url) ? a : [novo, ...a].slice(0, 12)));
          }
          return;
        }
        if (!p.id.startsWith("bx-") || !p.line.startsWith("{")) return;
        let ev: { ev: string; msg?: string; files?: string[]; size?: number };
        try {
          ev = JSON.parse(p.line);
        } catch {
          return;
        }
        const id = p.id;
        if (ev.ev === "done") {
          esperando.current[id]?.ok();
          delete esperando.current[id];
          setTimeout(lerHistorico, 400);
          voarAte(document.querySelector(`[data-marca="${id}"] .vr-thumb`), document.querySelector('.bx-dock [aria-label="Pasta dos downloads"]'));
        }
        if (ev.ev === "error") {
          esperando.current[id]?.falha(new Error(ev.msg ?? "falhou"));
          delete esperando.current[id];
        }
        setJobs((js) =>
          js.map((j) => {
            if (j.id !== id) return j;
            if (ev.ev === "status") {
              const m = /(\d+)%/.exec(ev.msg ?? "");
              return { ...j, status: "baixando", msg: ev.msg ?? "", pct: m ? +m[1] : j.pct };
            }
            if (ev.ev === "done") return { ...j, status: "pronto", pct: 100, msg: "Pronto", files: ev.files ?? [], size: ev.size };
            if (ev.ev === "error") return { ...j, status: "erro", msg: ev.msg ?? "falhou" };
            return j;
          }),
        );
      }),
      listen<{ id: string }>("proc-exit", ({ payload: p }) => {
        if (!p.id.startsWith("bx-")) return;
        esperando.current[p.id]?.falha(new Error("o download parou"));
        delete esperando.current[p.id];
        setJobs((js) => js.map((j) => (j.id === p.id && j.status !== "pronto" && j.status !== "erro" ? { ...j, status: "erro", msg: j.msg || "o download parou" } : j)));
      }),
    ];
    return () => fora.forEach((f) => f.then((u) => u()));
  }, [lerHistorico]);

  // Fila: comeca o proximo enquanto houver vaga (config.parallel, padrao 2).
  useEffect(() => {
    const vagas = config?.parallel ?? 2;
    const rodando = jobs.filter((j) => j.status === "baixando").length;
    const proximo = jobs.find((j) => j.status === "fila");
    if (!proximo || rodando >= vagas) return;
    setJobs((js) => js.map((j) => (j.id === proximo.id ? { ...j, status: "baixando", msg: "Conectando…" } : j)));
    chamar("start_bridge", { id: proximo.id, dir, args: ["download", proximo.url, proximo.kind] }).catch((e) =>
      setJobs((js) => js.map((j) => (j.id === proximo.id ? { ...j, status: "erro", msg: String(e) } : j))),
    );
  }, [jobs, config, dir]);

  // Le os metadados de um link novo por vez.
  useEffect(() => {
    if (achados.some((a) => a.fase === "analisando")) return;
    const a = achados.find((x) => x.fase === "novo");
    if (!a) return;
    setAchados((xs) => xs.map((x) => (x.url === a.url ? { ...x, fase: "analisando" } : x)));
    ponte<Meta>(["analyze", a.url])
      .then((m) => setAchados((xs) => xs.map((x) => (x.url === a.url ? (m && m.ev === "meta" ? { ...x, meta: m, title: m.title || x.title, fase: "pronto" } : { ...x, fase: "erro" }) : x))))
      .catch(() => setAchados((xs) => xs.map((x) => (x.url === a.url ? { ...x, fase: "erro" } : x))));
  }, [achados, ponte]);

  function enfileirar(i: { url: string; title?: string; thumb?: string; duration?: number }, kind: Tipo, foundUrl?: string) {
    const id = `bx-${Date.now()}-${seq.current++}`;
    setJobs((js) => [{ foundUrl, id, url: i.url, title: i.title || i.url, thumb: i.thumb, duration: i.duration, kind, status: "fila", pct: 0, msg: "Na fila", files: [] }, ...js]);
    return id;
  }
  const baixarAchado = (a: Achado) =>
    new Promise<void>((ok, falha) => {
      const id = enfileirar({ url: a.url, title: a.meta?.title || a.title, thumb: a.meta?.thumb, duration: a.meta?.duration }, tipoDoMeta(a.meta?.kind), a.url);
      esperando.current[id] = { ok, falha };
      setAchados((xs) => xs.map((x) => (x.url === a.url ? { ...x, jobId: id } : x)));
    });
  const cancelar = (id: string) => {
    chamar("stop_process", { id }).catch(() => {});
    delete esperando.current[id];
    setJobs((js) => js.filter((j) => j.id !== id));
    setAchados((xs) => xs.map((x) => (x.jobId === id ? { ...x, jobId: undefined } : x)));
  };
  const tirarAchado = (url: string) => setAchados((xs) => xs.filter((x) => x.url !== url));
  const arquivar = (i: Omit<ItemArquivado, "col">) => setLib((b) => (b.items.some((x) => x.url === i.url) ? b : { ...b, items: [{ ...i, col: null }, ...b.items] }));
  const baixarArquivados = (itens: ItemArquivado[]) => itens.forEach((i) => enfileirar(i, tipoDoMeta(i.kind)));

  async function trocarPasta() {
    const p = await escolherPasta();
    if (!p) return;
    const r = await ponte<{ ev: string; out_dir?: string; msg?: string }>(["setdir", p]).catch(() => null);
    if (r && r.ev === "config") setConfig((c) => c && { ...c, out_dir: r.out_dir ?? c.out_dir });
    else setErro(r?.msg ?? "não consegui trocar a pasta");
  }

  const cor = `hsl(${hue} 85% 58%)`;
  const linhas = useMemo(() => {
    const out: Linha[] = [];
    achados.forEach((a) => {
      const lendo = a.fase === "analisando" || a.fase === "novo";
      const kind = a.meta?.kind ?? "video";
      const job = jobs.find((j) => j.id === a.jobId);
      const pronto = job?.status === "pronto";
      const falhou = job?.status === "erro";
      out.push({
        id: "f:" + a.url,
        plat: a.platform || plataforma(a.url),
        kind,
        baixado: pronto,
        node: (
          <LinhaDoVideo
            marca={a.jobId}
            thumb={a.meta?.thumb}
            cor={cor}
            kind={kind}
            estado={pronto ? "pronto" : job?.status === "baixando" || job?.status === "fila" ? job.status : lendo ? "lendo" : a.fase === "erro" || falhou ? "erro" : "novo"}
            pct={job?.pct}
            titulo={a.meta?.title || a.title || a.url}
            linha={
              pronto
                ? linhaDoItem(kind, job?.size, a.meta?.duration, "Baixado")
                : job?.status === "baixando" || job?.status === "fila"
                  ? `${job.pct ? job.pct + "%" : job.status === "fila" ? "Na fila" : "Baixando"} · ${linhaDoItem(kind)}`
                  : falhou
                    ? `${job?.msg || "Falhou"}`
                  : lendo
                    ? "Lendo o link…"
                    : a.fase === "erro"
                      ? "Não consegui ler este link"
                      : linhaDoItem(kind, 0, a.meta?.duration, a.baixado ? "Já baixado" : ORIGEM[a.origem])
            }
            erro={a.fase === "erro" || falhou}
            baixar={!pronto && !lendo && a.fase !== "erro" ? () => baixarAchado(a) : undefined}
            cancelar={a.jobId && !pronto ? () => cancelar(a.jobId!) : undefined}
            aoApagar={() => tirarAchado(a.url)}
            aoArquivar={() => {
              arquivar({ url: a.url, title: a.meta?.title || a.title, thumb: a.meta?.thumb, platform: a.platform, kind, duration: a.meta?.duration });
              tirarAchado(a.url);
            }}
          >
            {pronto && job?.files[0] && (
              <button className="ibtn round" title="Abrir pasta" onClick={() => abrirPasta(pastaDe(job.files[0]))}>
                {Icone.folder}
              </button>
            )}
          </LinhaDoVideo>
        ),
      });
    });
    jobs
      .filter((j) => !j.foundUrl)
      .forEach((j) => {
        out.push({
          id: "j:" + j.id,
          plat: plataforma(j.url),
          kind: j.kind,
          baixado: j.status === "pronto",
          node: (
            <LinhaDoVideo
              marca={j.id}
              thumb={j.thumb}
              cor={j.status === "erro" ? "#ff5d6c" : cor}
              kind={j.kind}
              estado={j.status}
              pct={j.pct}
              titulo={j.title}
              erro={j.status === "erro"}
              linha={
                j.status === "baixando"
                  ? `${j.pct ? j.pct + "%" : "Baixando"} · ${linhaDoItem(j.kind)}`
                  : j.status === "erro"
                    ? j.msg
                    : linhaDoItem(j.kind, j.size, j.duration, j.status === "fila" ? "Na fila" : undefined)
              }
              aoApagar={() => {
                if (j.status === "baixando") chamar("stop_process", { id: j.id }).catch(() => {});
                delete esperando.current[j.id];
                setJobs((js) => js.filter((x) => x.id !== j.id));
              }}
              aoArquivar={() => {
                arquivar({ url: j.url, title: j.title, thumb: j.thumb, kind: j.kind, duration: j.duration });
                setJobs((js) => js.filter((x) => x.id !== j.id));
              }}
            >
              {(j.status === "baixando" || j.status === "fila") && (
                <button className="ibtn round" title="Cancelar o download" aria-label="Cancelar o download" onClick={() => cancelar(j.id)}>
                  ✕
                </button>
              )}
              {j.status === "pronto" && j.files[0] && (
                <button className="ibtn round" title="Abrir pasta" onClick={() => abrirPasta(pastaDe(j.files[0]))}>
                  {Icone.folder}
                </button>
              )}
              {j.status === "erro" && (
                <button className="ibtn round" title="Tentar de novo" onClick={() => setJobs((js) => js.map((x) => (x.id === j.id ? { ...x, status: "fila", pct: 0, msg: "Na fila" } : x)))}>
                  {Icone.play}
                </button>
              )}
            </LinhaDoVideo>
          ),
        });
      });
    const emJob = new Set(jobs.map((j) => j.url));
    historico
      .filter((h) => !emJob.has(h.url))
      .forEach((h) => {
        out.push({
          id: "h:" + h.url + h.when,
          plat: plataforma(h.url),
          kind: h.kind,
          baixado: h.exists,
          node: (
            <LinhaDoVideo
              cor="#3b9cff"
              kind={h.kind}
              estado={h.exists ? "pronto" : "gone"}
              titulo={h.title}
              linha={h.exists ? linhaDoItem(h.kind, h.size) : "Arquivo apagado do PC"}
              aoArquivar={() => arquivar({ url: h.url, title: h.title, kind: h.kind })}
            >
              {h.exists && (
                <button className="ibtn round" title="Abrir a pasta" onClick={() => abrirPasta(pastaDe(h.path))}>
                  {Icone.folder}
                </button>
              )}
            </LinhaDoVideo>
          ),
        });
      });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achados, jobs, historico, hue]);

  // Filtros que existem na lista: Baixados, por plataforma e por tipo, com contagem.
  const filtros = useMemo(() => {
    const m = new Map<string, { rot: string; n: number }>();
    const somar = (k: string, rot: string) => m.set(k, { rot, n: (m.get(k)?.n ?? 0) + 1 });
    linhas.forEach((l) => {
      if (l.baixado) somar("baixados", "Baixados");
      if (l.plat) somar("p:" + l.plat, NOME_DA_PLATAFORMA[l.plat] ?? l.plat);
      if (FILTRO_DO_TIPO[l.kind]) somar("k:" + l.kind, FILTRO_DO_TIPO[l.kind]);
    });
    return [...m.entries()].map(([k, v]) => ({ k, ...v }));
  }, [linhas]);
  useEffect(() => {
    if (filtro !== "todos" && !filtros.some((f) => f.k === filtro)) setFiltro("todos");
  }, [filtros, filtro]);
  // "Todos" esconde o historico; os filtros o incluem.
  const visiveis = useMemo(
    () =>
      linhas.filter((l) =>
        filtro === "baixados" ? l.baixado : filtro.startsWith("p:") ? l.plat === filtro.slice(2) : filtro.startsWith("k:") ? l.kind === filtro.slice(2) : !l.id.startsWith("h:"),
      ),
    [linhas, filtro],
  );

  return (
    <div className="bx">
      <div className="bx-body">
        <AnimatePresence mode="wait" initial={false}>
          {vista === "arquivo" ? (
            <motion.div key="arq" {...ENTRADA}>
              <Arquivados lib={lib} setLib={setLib} baixar={baixarArquivados} />
            </motion.div>
          ) : (
            <motion.div key="lista" className="bx-grid" {...ENTRADA}>
              {erro && <p className="err">{erro}</p>}
              {filtros.length > 0 && (
                <div className="bx-filtros" role="tablist" aria-label="Filtrar a lista">
                  <button role="tab" aria-selected={filtro === "todos"} className={filtro === "todos" ? "on" : ""} onClick={() => setFiltro("todos")}>
                    Todos
                  </button>
                  {filtros.map((f) => (
                    <button key={f.k} role="tab" aria-selected={filtro === f.k} className={filtro === f.k ? "on" : ""} onClick={() => setFiltro(f.k)}>
                      {f.rot} <em>{f.n}</em>
                    </button>
                  ))}
                </div>
              )}
              {visiveis.length > 0 ? (
                <ListaAnimada items={visiveis} chave={(l) => l.id} renderItem={(l) => l.node} frame={false} theme={tema} width="100%" maxHeight={520} gap={8} itemClassName="bx-al-item" showGradients />
              ) : (
                <p className="muted center pad">{linhas.length ? "Nada neste filtro." : "Copie um link ou abra um vídeo no navegador: ele aparece aqui sozinho."}</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="bx-dock">
        <span className={`dest${vigia?.state === "navegador" ? " on" : ""}`} title="O vigia lê a aba aberta do navegador e os links que você copia e põe na lista. Nada é baixado sem você pedir.">
          <i className="dot" />
          {textoDoVigia(vigia)}
          {config && !config.ffmpeg ? " · sem FFmpeg: não converte" : ""}
        </span>
        <button className="dock-btn" title="Pasta dos downloads" aria-label="Pasta dos downloads" onClick={() => setPastaAberta(true)}>
          <Desenho name="folder" size={20} stroke={1.7} />
        </button>
        <button
          className={`dock-btn${vista === "arquivo" ? " on" : ""}`}
          title="Arquivados"
          aria-label="Arquivados"
          aria-pressed={vista === "arquivo"}
          onClick={() => setVista((v) => (v === "arquivo" ? "lista" : "arquivo"))}
        >
          <Desenho name="archive" size={20} stroke={1.7} />
          {lib.items.length > 0 && <em>{lib.items.length}</em>}
        </button>
      </div>
      <AnimatePresence>
        {pastaAberta && (
          <Folha onClose={() => setPastaAberta(false)} label="Pasta dos downloads">
            <div className="bx-pasta">
              <h3>Pasta dos downloads</h3>
              <p className="muted small">Todos os vídeos, áudios e imagens baixados são salvos aqui:</p>
              <code className="caminho">{config?.out_dir ?? "…"}</code>
              {erro && <p className="err">{erro}</p>}
              <div className="row">
                <Botao variant="primary" onClick={trocarPasta}>
                  Escolher outra pasta…
                </Botao>
                {config && (
                  <Botao variant="secondary" onClick={() => abrirPasta(config.out_dir)}>
                    Abrir a pasta
                  </Botao>
                )}
                <span className="grow" />
                <Botao variant="ghost" onClick={() => setPastaAberta(false)}>
                  Fechar
                </Botao>
              </div>
            </div>
          </Folha>
        )}
      </AnimatePresence>
    </div>
  );
}
