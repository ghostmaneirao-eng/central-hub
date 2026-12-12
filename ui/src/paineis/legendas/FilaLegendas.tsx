// Fila de legendas: soltar videos na janela (ou escolher varios) -> o servidor legenda um por um ->
// clicar na miniatura abre o editor (a miniatura vira o palco do editor). Remover tem "Desfazer";
// quando videos ficam prontos a miniatura pulsa e um aviso oferece abrir o primeiro.
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EXT_VIDEO, ehVideo, receberVideos } from "../../lib/soltarVideos";
import { servidor, URL_SERVIDOR } from "../aewhisper/servidor";
import "./legendas.css";
import { LegendarVideo, type Efeito } from "./LegendarVideo";
import { ordenarEfeitos, preferencias, progressoDaEtapa } from "./logica";
import { PreviaEstilo } from "./PreviaEstilo";

export interface ItemFila {
  id: string;
  nome: string;
  status: "queued" | "running" | "done" | "error" | "review" | "cancelled";
  etapa?: string | null;
  efeito?: string;
  criado?: number;
  error?: string | null;
  duracao?: number | null;
  editado?: boolean;
}

/** O que o painel sabe do servidor (/health), para a linha de estado embaixo da fila. */
export interface EstadoServidor {
  modelo: string;
  dispositivo: string;
  placa?: string;
  vramTotal?: number;
  vramLivre?: number;
  rebaixado: boolean;
  carregado: boolean;
  baixando?: { modelo: string; feito_gb: number; total_gb: number } | null;
  erro?: string | null;
}

const ETAPA: Record<string, string> = {
  "medindo o video": "Lendo o vídeo",
  "lendo as cores": "Lendo as cores",
  convertendo: "Extraindo o áudio",
  transcrevendo: "Transcrevendo",
  alinhando: "Acertando os tempos",
  finalizando: "Medindo a ênfase",
  "montando legendas": "Montando as legendas",
};

export function rotuloStatus(i: ItemFila): string {
  if (i.status === "queued") return "Na fila";
  if (i.status === "running") return ETAPA[i.etapa ?? ""] ?? "Começando";
  if (i.status === "error") return "Falhou";
  if (i.status === "done") return i.editado ? "Pronto · editado" : "Pronto";
  if (i.status === "cancelled") return "Cancelado";
  if (i.status === "review") return "Em revisão";
  return "Estado desconhecido";
}

/** 59,6 s -> "1:00" (arredonda antes de separar minutos e segundos). */
export const duracao = (s?: number | null) => {
  if (!s) return "";
  const total = Math.round(s);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const DESFAZER_MS = 5000;

/** Anel de progresso por cima da miniatura enquanto legenda. */
function Anel({ p, ativo }: { p: number; ativo: boolean }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <svg className={`legf-anel${ativo ? " on" : ""}`} viewBox="0 0 44 44" aria-hidden>
      <circle cx="22" cy="22" r={r} className="fundo" />
      <motion.circle cx="22" cy="22" r={r} className="frente" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - Math.max(0.04, p)) }} transition={{ type: "spring", stiffness: 120, damping: 24 }} />
    </svg>
  );
}

export function FilaLegendas({ servidorEstado }: { servidorEstado?: EstadoServidor | null }) {
  const [itens, setItens] = useState<ItemFila[]>([]);
  const [efeitos, setEfeitos] = useState<Efeito[]>([]);
  const [efeitoPadrao, setEfeitoPadrao] = useState(preferencias.efeitoPadrao);
  const [aberto, setAberto] = useState<ItemFila | null>(null);
  const [foco, setFoco] = useState(0);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState(""); // falha de uma acao: so some na proxima acao
  const [semServidor, setSemServidor] = useState(""); // falha da sondagem: some quando o servidor volta
  const [arrastando, setArrastando] = useState(false);
  const [removidos, setRemovidos] = useState<ItemFila[]>([]); // esperando o "Desfazer"
  const [recemProntos, setRecemProntos] = useState<string[]>([]);
  const versao = useRef("");
  const statusAnt = useRef(new Map<string, string>());
  const timersRemover = useRef(new Map<string, number>());
  const reduzir = useReducedMotion();
  const efeitoRef = useRef(efeitoPadrao);
  efeitoRef.current = efeitoPadrao;

  const ler = useCallback(async () => {
    try {
      // o servidor so manda a lista quando ela mudou (versao = resumo do que ele tem)
      const r = await servidor<{ versao: string; igual?: boolean; itens?: ItemFila[] }>("GET", `/legendas/fila?desde=${versao.current}`);
      setSemServidor("");
      if (r.igual || !r.itens) return null;
      versao.current = r.versao;
      // quem acabou de ficar pronto ganha o pulso e entra no aviso
      const novos = r.itens.filter((i) => i.status === "done" && statusAnt.current.has(i.id) && statusAnt.current.get(i.id) !== "done").map((i) => i.id);
      statusAnt.current = new Map(r.itens.map((i) => [i.id, i.status]));
      if (novos.length) setRecemProntos((l) => [...l, ...novos]);
      setItens(r.itens);
      return r.itens;
    } catch (e) {
      setSemServidor(`O servidor do Transcritor não respondeu: ${String(e)}`);
      return undefined;
    }
  }, []);

  // uma sondagem so: rapida enquanto ha algo andando, lenta quando esta tudo parado
  const itensRef = useRef(itens);
  itensRef.current = itens;
  useEffect(() => {
    let vivo = true;
    let t = 0;
    const passo = async () => {
      const lista = (await ler()) ?? itensRef.current;
      if (!vivo) return;
      const andando = lista.some((i) => i.status === "queued" || i.status === "running");
      t = window.setTimeout(passo, andando ? 1200 : 5000);
    };
    passo();
    servidor<Efeito[]>("GET", "/legendas/efeitos").then(setEfeitos).catch(() => {});
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [ler]);

  // o aviso de "pronto" some sozinho
  useEffect(() => {
    if (!recemProntos.length) return;
    const t = setTimeout(() => setRecemProntos([]), 9000);
    return () => clearTimeout(t);
  }, [recemProntos]);

  const adicionar = useCallback(
    async (caminhos: string[]) => {
      if (!caminhos.length) return;
      setErro("");
      try {
        const r = await servidor<{ criados: string[]; recusados: { path: string; motivo: string }[] }>("POST", "/legendas/fila", {
          paths: caminhos,
          effect: efeitoRef.current,
        });
        const partes = [];
        if (r.criados.length) partes.push(`${plural(r.criados.length, "vídeo entrou", "vídeos entraram")} na fila`);
        if (r.recusados.length)
          partes.push(`${plural(r.recusados.length, "ficou", "ficaram")} de fora (${[...new Set(r.recusados.map((x) => x.motivo))].join(", ")})`);
        setAviso(partes.join(" · "));
        ler();
      } catch (e) {
        setErro(String(e));
      }
    },
    [ler],
  );

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  // videos soltos na janela entram na fila enquanto o Transcritor estiver aberto (mesmo no editor)
  useEffect(() => receberVideos(adicionar), [adicionar]);
  // so para o visual: a area de soltar acende enquanto um video passa por cima da janela
  useEffect(() => {
    let desligar: (() => void) | undefined;
    let vivo = true;
    try {
      getCurrentWebview()
        .onDragDropEvent((e) => {
          const p = e.payload;
          if (p.type === "enter") setArrastando(p.paths.some(ehVideo));
          else if (p.type === "leave" || p.type === "drop") setArrastando(false);
        })
        .then((f) => (vivo ? (desligar = f) : f()))
        .catch(() => {});
    } catch {
      /* fora da Central (navegador de teste) */
    }
    return () => {
      vivo = false;
      desligar?.();
    };
  }, []);

  useEffect(() => {
    if (foco > itens.length - 1) setFoco(Math.max(0, itens.length - 1));
  }, [itens.length, foco]);
  // sair da fila com remocoes pendentes: elas acontecem na hora
  useEffect(
    () => () => {
      for (const [id, t] of timersRemover.current) {
        clearTimeout(t);
        servidor("DELETE", `/legendas/video/${id}`).catch(() => {});
      }
    },
    [],
  );

  const escolher = async () => {
    const p = await open({ multiple: true, title: "Escolha os vídeos", filters: [{ name: "Vídeo", extensions: EXT_VIDEO }] }).catch(() => null);
    if (Array.isArray(p)) adicionar(p);
    else if (typeof p === "string") adicionar([p]);
  };

  /** Tira da lista na hora; o servidor so esquece depois de 5 s sem "Desfazer". */
  const remover = (i: ItemFila) => {
    setErro("");
    setRemovidos((l) => [...l, i]);
    const t = window.setTimeout(async () => {
      timersRemover.current.delete(i.id);
      setRemovidos((l) => l.filter((x) => x.id !== i.id));
      try {
        await servidor("DELETE", `/legendas/video/${i.id}`);
      } catch (e) {
        setErro(String(e));
      }
      versao.current = "";
      ler();
    }, DESFAZER_MS);
    timersRemover.current.set(i.id, t);
  };
  const desfazer = () => {
    for (const [, t] of timersRemover.current) clearTimeout(t);
    timersRemover.current.clear();
    setRemovidos([]);
  };
  const repetir = async (i: ItemFila) => {
    setErro("");
    try {
      await servidor("POST", `/legendas/video/${i.id}/repetir`);
      ler();
    } catch (e) {
      setErro(String(e));
    }
  };
  const mudarPadrao = (v: string) => {
    setEfeitoPadrao(v);
    preferencias.setEfeitoPadrao(v);
  };

  const fora = new Set(removidos.map((r) => r.id));
  const visiveis = itens.filter((i) => !fora.has(i.id));

  // setas movem, Enter abre, Delete remove
  const teclas = (e: React.KeyboardEvent) => {
    if (!visiveis.length || (e.target as HTMLElement).closest("button.leg-acao")) return;
    const colunas = Math.max(1, Math.round((e.currentTarget as HTMLElement).clientWidth / 190));
    const mover = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas }[e.key];
    if (mover) {
      e.preventDefault();
      const n = Math.max(0, Math.min(visiveis.length - 1, foco + mover));
      setFoco(n);
      document.getElementById(`leg-item-${visiveis[n].id}`)?.focus();
    } else if (e.key === "Enter" && visiveis[foco]?.status === "done") setAberto(visiveis[foco]);
    else if (e.key === "Delete" && visiveis[foco] && visiveis[foco].status !== "running") remover(visiveis[foco]);
  };

  const andando = visiveis.filter((i) => i.status === "queued" || i.status === "running").length;
  const prontos = visiveis.filter((i) => i.status === "done").length;
  const prontosAgora = visiveis.filter((i) => recemProntos.includes(i.id));
  const listaEfeitos = ordenarEfeitos(efeitos, preferencias.favoritos());
  const nomeEfeito = efeitos.find((e) => e.id === efeitoPadrao)?.nome ?? efeitoPadrao;
  const mola = { type: "spring", stiffness: 420, damping: 36 } as const;

  return (
    <LayoutGroup>
      <AnimatePresence mode="popLayout" initial={false}>
        {aberto ? (
          <motion.div key={`ed-${aberto.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
            <LegendarVideo
              jobId={aberto.id}
              nome={aberto.nome}
              efeitos={efeitos}
              onVoltar={() => {
                setAberto(null);
                setEfeitoPadrao(preferencias.efeitoPadrao());
                setTimeout(() => {
                  versao.current = "";
                  ler();
                }, 900); // depois do PUT da edicao, para o "editado" aparecer
              }}
              onRefeito={() => {
                setAberto(null);
                setAviso("Transcrevendo de novo");
                versao.current = "";
                ler();
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="fila"
            className={`legf${arrastando ? " arrastando" : ""}`}
            initial={reduzir ? { opacity: 0 } : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0, transition: mola }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            {visiveis.length > 0 && (
              <div className="legf-topo">
                <motion.div className="legf-drop" onClick={escolher} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && escolher()} animate={{ scale: arrastando && !reduzir ? 1.02 : 1 }}>
                  <strong>{arrastando ? "Pode soltar" : "Solte mais vídeos aqui"}</strong>
                  <span>ou clique para escolher · {EXT_VIDEO.join(", ")}</span>
                </motion.div>
                <label className="legf-efeito">
                  Estilo dos novos
                  <select value={efeitoPadrao} onChange={(e) => mudarPadrao(e.target.value)}>
                    {listaEfeitos.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <p className="legf-resumo" role="status" aria-live="polite">
              {visiveis.length ? `${prontos} pronto${prontos === 1 ? "" : "s"}${andando ? ` · ${andando} legendando` : ""}` : ""}
              {aviso && <span> · {aviso}</span>}
            </p>
            {erro && (
              <p className="err" role="alert">
                {erro}
              </p>
            )}
            {semServidor && <p className="err">{semServidor}</p>}

            {!visiveis.length && !semServidor && (
              <motion.div
                className="legf-vazio"
                role="button"
                tabIndex={0}
                onClick={escolher}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && escolher()}
                animate={arrastando && !reduzir ? { scale: 1.015 } : { scale: 1 }}
                transition={mola}
              >
                <div className="legf-vazio-texto">
                  <motion.strong animate={arrastando && !reduzir ? { y: -4 } : { y: 0 }}>{arrastando ? "Solte para legendar" : "Solte seus vídeos aqui"}</motion.strong>
                  <p>Ele transcreve a fala na sua placa de vídeo e monta legendas animadas. Você abre cada um para ajustar e exportar em 9:16, 1:1 ou 16:9.</p>
                  <span className="legf-vazio-botao">Escolher vídeos</span>
                  <small>
                    {EXT_VIDEO.join(" · ")} · estilo dos novos: {nomeEfeito}
                  </small>
                </div>
                <div className="legf-vazio-demo" aria-hidden>
                  <PreviaEstilo efeito={efeitoPadrao} nome={nomeEfeito} />
                </div>
              </motion.div>
            )}

            <ul className="legf-grade" onKeyDown={teclas} aria-label="Vídeos na fila">
              <AnimatePresence initial={false}>
                {visiveis.map((i, n) => {
                  const pulso = recemProntos.includes(i.id) && !reduzir;
                  return (
                    <motion.li
                      key={i.id}
                      layout={!reduzir}
                      initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 380, damping: 30, delay: reduzir ? 0 : Math.min(n, 8) * 0.03 } }}
                      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14 } }}
                      className={`legf-item s-${i.status}`}
                    >
                      <motion.button
                        id={`leg-item-${i.id}`}
                        layoutId={reduzir ? undefined : `leg-midia-${i.id}`}
                        className={`legf-thumb${pulso ? " pulso" : ""}`}
                        aria-disabled={i.status !== "done"}
                        tabIndex={n === foco ? 0 : -1}
                        onFocus={() => setFoco(n)}
                        onClick={() => i.status === "done" && setAberto(i)}
                        aria-label={`${i.nome}: ${rotuloStatus(i)}${i.status === "done" ? ". Abrir editor" : ""}`}
                      >
                        <img src={`${URL_SERVIDOR}/legendas/video/${i.id}/thumb`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                        {(i.status === "running" || i.status === "queued") && <Anel p={progressoDaEtapa(i.status, i.etapa)} ativo={i.status === "running"} />}
                        {i.duracao ? <span className="legf-dur">{duracao(i.duracao)}</span> : null}
                      </motion.button>
                      <div className="legf-info">
                        <strong title={i.nome}>{i.nome}</strong>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span key={rotuloStatus(i)} className="legf-status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
                            {rotuloStatus(i)}
                          </motion.span>
                        </AnimatePresence>
                        {i.status === "error" && i.error && (
                          <span className="legf-erro" title={i.error}>
                            {i.error}
                          </span>
                        )}
                      </div>
                      <div className="legf-acoes">
                        {i.status === "error" && (
                          <button className="leg-acao" onClick={() => repetir(i)} aria-label={`Tentar de novo ${i.nome}`} title="Tentar de novo">
                            ↻
                          </button>
                        )}
                        {i.status !== "running" && (
                          <button className="leg-acao" onClick={() => remover(i)} aria-label={`Tirar ${i.nome} da fila`} title="Tirar da fila">
                            ×
                          </button>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            {servidorEstado && <LinhaDeEstado e={servidorEstado} />}
          </motion.div>
        )}
      </AnimatePresence>

      {/* avisos flutuantes: desfazer remocao e videos prontos */}
      <div className="legf-avisos" aria-live="polite">
        <AnimatePresence>
          {removidos.length > 0 && (
            <motion.div key="desfazer" className="legf-toast" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: mola }} exit={{ opacity: 0, y: 8 }}>
              <span>{removidos.length === 1 ? `“${removidos[0].nome}” saiu da fila` : `${removidos.length} vídeos saíram da fila`}</span>
              <button onClick={desfazer}>Desfazer</button>
            </motion.div>
          )}
          {!aberto && prontosAgora.length > 0 && (
            <motion.div key="prontos" className="legf-toast ok" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: mola }} exit={{ opacity: 0, y: 8 }}>
              <span>{prontosAgora.length === 1 ? "1 vídeo pronto" : `${prontosAgora.length} vídeos prontos`}</span>
              <button
                onClick={() => {
                  setRecemProntos([]);
                  setAberto(prontosAgora[0]);
                }}
              >
                Abrir {prontosAgora.length === 1 ? "" : "o primeiro"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}

/** Modelo, placa e download do primeiro uso. */
function LinhaDeEstado({ e }: { e: EstadoServidor }) {
  if (e.baixando) {
    const p = Math.min(1, e.baixando.feito_gb / e.baixando.total_gb);
    return (
      <div className="legf-estado baixando" role="status">
        <span>
          Baixando o modelo de IA ({e.baixando.modelo}) · {e.baixando.feito_gb.toLocaleString("pt-BR")} de {e.baixando.total_gb.toLocaleString("pt-BR")} GB · só na primeira vez
        </span>
        <div className="leg-barra" aria-hidden>
          <motion.i animate={{ scaleX: p }} transition={{ type: "spring", stiffness: 120, damping: 26 }} />
        </div>
      </div>
    );
  }
  if (e.erro) return <p className="legf-estado erro">O modelo de IA não carregou: {e.erro}</p>;
  const placa = e.dispositivo === "cuda" ? (e.placa ?? "placa de vídeo") : "processador (mais lento)";
  return (
    <p className="legf-estado">
      <i className={e.carregado ? "on" : ""} aria-hidden />
      {e.carregado ? `Modelo ${e.modelo}` : "Carregando o modelo"} · {placa}
      {e.vramLivre != null && e.vramTotal ? ` · ${e.vramLivre.toLocaleString("pt-BR")} de ${e.vramTotal.toLocaleString("pt-BR")} GB livres` : ""}
      {e.rebaixado && <span className="legf-alerta"> · memória da placa curta: usando um modelo menor (pode errar mais)</span>}
    </p>
  );
}
