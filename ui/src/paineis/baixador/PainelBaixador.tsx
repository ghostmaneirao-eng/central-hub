// Painel nativo do Baixar Midia (ex-Baixador de Video). O estado (fila, links achados, historico) mora em
// `loja.ts` e sobrevive a trocar de tela; o painel so desenha e liga o vigia enquanto esta aberto.
// O vigia le a aba do navegador e os links copiados (inclusive o que ja estava copiado ao abrir);
// nada e baixado sem o usuario pedir.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  type Biblioteca,
  type ItemArquivado,
} from "./formato";
import { voarAte } from "./voar";
import "./baixador.css";
import { LinhaDoVideo, opcoesDe } from "./LinhaDoVideo";
import * as loja from "./loja";
import type { Vigia } from "./loja";

interface Linha {
  id: string;
  plat: string;
  kind: string;
  baixado: boolean;
  historico: boolean;
  node: React.ReactNode;
}

/** Brilho de "acabou de chegar" dura isso. */
const RECENTE_MS = 2400;
const SITES = ["YouTube", "Instagram", "TikTok", "X", "Pinterest", "Facebook"];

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
  const e = loja.useBaixador();
  const [vista, setVista] = useState<"lista" | "arquivo">("lista");
  const [pastaAberta, setPastaAberta] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [lib, setLibBruto] = useState<Biblioteca>(lerBiblioteca);
  const [altura, setAltura] = useState(520);
  const [agora, setAgora] = useState(Date.now());
  const corpo = useRef<HTMLDivElement>(null);
  const setLib = useCallback((f: (b: Biblioteca) => Biblioteca) => setLibBruto((b) => f(b)), []);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_BIBLIOTECA, JSON.stringify(lib));
    } catch {
      /* sem espaco */
    }
  }, [lib]);

  useEffect(() => loja.abrirPainel(dir), [dir]);

  // a lista ocupa a altura que sobra no painel (nada de 520 px fixos)
  useEffect(() => {
    const el = corpo.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAltura(Math.max(240, el.clientHeight - 56)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // o brilho de "acabou de chegar" precisa de um relogio enquanto ha algum recente
  const temRecente = e.achados.some((a) => agora - a.chegou < RECENTE_MS);
  useEffect(() => {
    if (!temRecente) return;
    const t = setTimeout(() => setAgora(Date.now()), RECENTE_MS);
    return () => clearTimeout(t);
  }, [temRecente, e.achados]);
  useEffect(() => setAgora(Date.now()), [e.achados.length]);

  // download pronto: a miniatura voa ate a pasta
  const prontos = useRef(new Set<string>());
  useEffect(() => {
    e.jobs.forEach((j) => {
      if (j.status !== "pronto" || prontos.current.has(j.id)) return;
      prontos.current.add(j.id);
      voarAte(document.querySelector(`[data-marca="${j.id}"] .vr-thumb`), document.querySelector('.bx-dock [aria-label="Pasta dos downloads"]'));
    });
  }, [e.jobs]);

  const arquivar = (i: Omit<ItemArquivado, "col">) => setLib((b) => (b.items.some((x) => x.url === i.url) ? b : { ...b, items: [{ ...i, col: null }, ...b.items] }));
  const baixarArquivados = (itens: ItemArquivado[]) => itens.forEach((i) => loja.enfileirar(i, tipoDoMeta(i.kind)));

  async function trocarPasta() {
    const p = await escolherPasta();
    if (p) await loja.trocarPasta(p);
  }

  const cor = `hsl(${hue} 85% 58%)`;
  const linhas = useMemo(() => {
    const out: Linha[] = [];
    e.achados.forEach((a) => {
      const lendo = a.fase === "analisando" || a.fase === "novo";
      const kind = a.meta?.kind ?? "video";
      const job = e.jobs.find((j) => j.id === a.jobId);
      const pronto = job?.status === "pronto";
      const falhou = job?.status === "erro";
      const ativo = job?.status === "baixando" || job?.status === "fila";
      out.push({
        id: "f:" + a.url,
        plat: a.platform || plataforma(a.url),
        kind,
        baixado: pronto,
        historico: false,
        node: (
          <LinhaDoVideo
            marca={a.jobId}
            thumb={a.meta?.thumb}
            cor={cor}
            kind={kind}
            recente={agora - a.chegou < RECENTE_MS}
            estado={pronto ? "pronto" : ativo ? job!.status : lendo ? "lendo" : a.fase === "erro" || falhou ? "erro" : "novo"}
            pct={job?.pct}
            titulo={a.meta?.title || a.title || a.url}
            linha={
              pronto
                ? linhaDoItem(kind, job?.size, a.meta?.duration, "Baixado")
                : ativo
                  ? [job!.pct ? job!.pct + "%" : job!.status === "fila" ? "Na fila" : "Baixando", job!.ritmo, job!.ritmo ? "" : linhaDoItem(kind)].filter(Boolean).join(" · ")
                  : falhou
                    ? job?.msg || "Falhou"
                    : lendo
                      ? "Lendo o link…"
                      : a.fase === "erro"
                        ? "Não consegui ler este link"
                        : linhaDoItem(kind, 0, a.meta?.duration, a.baixado ? "Já baixado" : ORIGEM[a.origem])
            }
            erro={a.fase === "erro" || falhou}
            opcoes={opcoesDe(kind, a.meta?.duration)}
            baixar={!pronto && !lendo && a.fase !== "erro" ? (f) => loja.baixarAchado(a, f) : undefined}
            cancelar={a.jobId && !pronto ? () => loja.cancelar(a.jobId!) : undefined}
            aoApagar={() => loja.tirarAchado(a.url)}
            aoArquivar={() => {
              arquivar({ url: a.url, title: a.meta?.title || a.title, thumb: a.meta?.thumb, platform: a.platform, kind, duration: a.meta?.duration });
              loja.tirarAchado(a.url);
            }}
          >
            {pronto && job?.files[0] && (
              <button className="ibtn round" title="Abrir pasta" aria-label="Abrir pasta" onClick={() => abrirPasta(pastaDe(job.files[0]))}>
                {Icone.folder}
              </button>
            )}
          </LinhaDoVideo>
        ),
      });
    });
    e.jobs
      .filter((j) => !j.foundUrl)
      .forEach((j) => {
        out.push({
          id: "j:" + j.id,
          plat: plataforma(j.url),
          kind: j.kind,
          baixado: j.status === "pronto",
          historico: false,
          node: (
            <LinhaDoVideo
              marca={j.id}
              thumb={j.thumb}
              cor={j.status === "erro" ? "var(--red)" : cor}
              kind={j.kind}
              estado={j.status}
              pct={j.pct}
              titulo={j.title}
              erro={j.status === "erro"}
              linha={
                j.status === "baixando"
                  ? [j.pct ? j.pct + "%" : "Baixando", j.ritmo || linhaDoItem(j.kind)].join(" · ")
                  : j.status === "erro"
                    ? j.msg
                    : linhaDoItem(j.kind, j.size, j.duration, j.status === "fila" ? "Na fila" : undefined)
              }
              aoApagar={() => loja.tirarJob(j.id)}
              aoArquivar={() => {
                arquivar({ url: j.url, title: j.title, thumb: j.thumb, kind: j.kind, duration: j.duration });
                loja.tirarJob(j.id);
              }}
            >
              {(j.status === "baixando" || j.status === "fila") && (
                <button className="ibtn round" title="Cancelar o download" aria-label="Cancelar o download" onClick={() => loja.cancelar(j.id)}>
                  {Icone.x}
                </button>
              )}
              {j.status === "pronto" && j.files[0] && (
                <button className="ibtn round" title="Abrir pasta" aria-label="Abrir pasta" onClick={() => abrirPasta(pastaDe(j.files[0]))}>
                  {Icone.folder}
                </button>
              )}
              {j.status === "erro" && (
                <button className="ibtn round" title="Tentar de novo" aria-label="Tentar de novo" onClick={() => loja.tentarDeNovo(j.id)}>
                  <Desenho name="refresh" size={16} stroke={1.8} />
                </button>
              )}
            </LinhaDoVideo>
          ),
        });
      });
    const emJob = new Set(e.jobs.map((j) => j.url));
    e.historico
      .filter((h) => !emJob.has(h.url))
      .forEach((h) => {
        out.push({
          id: "h:" + h.url + h.when,
          plat: plataforma(h.url),
          kind: h.kind,
          baixado: h.exists,
          historico: true,
          node: (
            <LinhaDoVideo
              cor="var(--acc, #3b9cff)"
              kind={h.kind}
              estado={h.exists ? "pronto" : "gone"}
              titulo={h.title}
              linha={h.exists ? linhaDoItem(h.kind, h.size) : "Arquivo apagado do PC"}
              aoArquivar={() => arquivar({ url: h.url, title: h.title, kind: h.kind })}
            >
              {h.exists && (
                <button className="ibtn round" title="Abrir a pasta" aria-label="Abrir a pasta" onClick={() => abrirPasta(pastaDe(h.path))}>
                  {Icone.folder}
                </button>
              )}
            </LinhaDoVideo>
          ),
        });
      });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.achados, e.jobs, e.historico, hue, agora]);

  // Filtros: "Agora" (o que o vigia achou e a fila) e "Histórico"; plataforma e tipo valem para os dois.
  // A contagem de cada filtro e exatamente o que ele mostra.
  const passa = (l: Linha, f: string) =>
    f === "todos" ? !l.historico : f === "historico" ? l.historico : f === "baixados" ? l.baixado : f.startsWith("p:") ? l.plat === f.slice(2) : f.startsWith("k:") ? l.kind === f.slice(2) : true;
  const filtros = useMemo(() => {
    const m = new Map<string, string>();
    m.set("todos", "Agora");
    if (linhas.some((l) => l.historico)) m.set("historico", "Histórico");
    if (linhas.some((l) => l.baixado)) m.set("baixados", "Baixados");
    linhas.forEach((l) => {
      if (l.plat) m.set("p:" + l.plat, NOME_DA_PLATAFORMA[l.plat] ?? l.plat);
      if (FILTRO_DO_TIPO[l.kind]) m.set("k:" + l.kind, FILTRO_DO_TIPO[l.kind]);
    });
    return [...m.entries()].map(([k, rot]) => ({ k, rot, n: linhas.filter((l) => passa(l, k)).length }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas]);
  useEffect(() => {
    if (filtro !== "todos" && !filtros.some((f) => f.k === filtro)) setFiltro("todos");
  }, [filtros, filtro]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const visiveis = useMemo(() => linhas.filter((l) => passa(l, filtro)), [linhas, filtro]);

  return (
    <div className="bx">
      <div className="bx-body" ref={corpo}>
        <AnimatePresence mode="wait" initial={false}>
          {vista === "arquivo" ? (
            <motion.div key="arq" {...ENTRADA}>
              <Arquivados lib={lib} setLib={setLib} baixar={baixarArquivados} />
            </motion.div>
          ) : (
            <motion.div key="lista" className="bx-grid" {...ENTRADA}>
              {e.erro && <p className="err">{e.erro}</p>}
              {linhas.length > 0 && (
                <div className="bx-filtros" role="tablist" aria-label="Filtrar a lista">
                  {filtros.map((f) => (
                    <button key={f.k} role="tab" aria-selected={filtro === f.k} className={filtro === f.k ? "on" : ""} onClick={() => setFiltro(f.k)}>
                      {f.rot} <em>{f.n}</em>
                    </button>
                  ))}
                </div>
              )}
              {visiveis.length > 0 ? (
                <>
                  <ListaAnimada items={visiveis} chave={(l) => l.id} renderItem={(l) => l.node} frame={false} theme={tema} width="100%" maxHeight={altura} gap={8} itemClassName="bx-al-item" showGradients />
                  {e.descartados > 0 && filtro === "todos" && <p className="muted small center">+ {e.descartados} link(s) mais antigos saíram da lista</p>}
                </>
              ) : linhas.length ? (
                <p className="muted center pad">Nada neste filtro.</p>
              ) : (
                <motion.div className="bx-vazio" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_PAGINA } }}>
                  <span className="bx-vazio-ico" aria-hidden="true">
                    <Desenho name="down" size={28} stroke={1.6} />
                  </span>
                  <h3>Pronto para pegar seus vídeos</h3>
                  <p className="muted">Abra um vídeo no navegador ou copie um link: ele aparece aqui sozinho, já com título e miniatura. Nada é baixado sem você pedir.</p>
                  <div className="bx-sites">
                    {SITES.map((s, i) => (
                      <motion.span key={s} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.05, duration: 0.3, ease: EASE_PAGINA } }}>
                        {s}
                      </motion.span>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="bx-dock">
        <span className={`dest${e.vigia?.state === "navegador" ? " on" : ""}`} title="O vigia lê a aba aberta do navegador e os links que você copia e põe na lista. Nada é baixado sem você pedir.">
          <i className="dot" />
          {textoDoVigia(e.vigia)}
          {e.config && !e.config.ffmpeg ? " · sem FFmpeg: não converte" : ""}
        </span>
        <button
          className="dock-btn"
          title="Pasta dos downloads"
          aria-label="Pasta dos downloads"
          onClick={() => {
            loja.verNovos();
            setPastaAberta(true);
          }}
        >
          <Desenho name="folder" size={20} stroke={1.7} />
          <AnimatePresence>
            {e.novos > 0 && (
              <motion.em key={e.novos} className="bx-novos" initial={{ scale: 0.4, y: 6, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1, transition: { type: "spring", stiffness: 520, damping: 18, delay: 0.7 } }} exit={{ scale: 0.4, opacity: 0 }}>
                +{e.novos}
              </motion.em>
            )}
          </AnimatePresence>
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
              <code className="caminho">{e.config?.out_dir ?? "…"}</code>
              {e.erro && <p className="err">{e.erro}</p>}
              <div className="row">
                <Botao variant="primary" onClick={trocarPasta}>
                  Escolher outra pasta…
                </Botao>
                {e.config && (
                  <Botao variant="secondary" onClick={() => abrirPasta(e.config!.out_dir)}>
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
