// Fila de legendas (etapas 5, 6, 15-18 do sistema de 20 etapas, 2026-12-09).
// Soltar videos na janela (ou escolher varios) -> o servidor legenda um por um -> clicar na thumb abre o editor.
import { open } from "@tauri-apps/plugin-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EXT_VIDEO, receberVideos } from "../../lib/soltarVideos";
import { Botao } from "../../ui/Botao";
import { servidor } from "../aewhisper/servidor";
import { LegendarVideo, type Efeito } from "./LegendarVideo";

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

const plural = (n: number, um: string, varios: string) =>
  `${n} ${n === 1 ? um : varios}`;

export function FilaLegendas() {
  const [itens, setItens] = useState<ItemFila[]>([]);
  const [efeitos, setEfeitos] = useState<Efeito[]>([]);
  const [efeitoPadrao, setEfeitoPadrao] = useState("pop");
  const [aberto, setAberto] = useState<ItemFila | null>(null);
  const [foco, setFoco] = useState(0);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState(""); // falha de uma acao (adicionar, remover, repetir): so some na proxima acao
  const [semServidor, setSemServidor] = useState(""); // falha da sondagem: some quando o servidor volta
  const ultima = useRef("");
  const reduzir = useReducedMotion();
  const efeitoRef = useRef(efeitoPadrao);
  efeitoRef.current = efeitoPadrao;

  const ler = useCallback(async () => {
    try {
      const r = await servidor<{ itens: ItemFila[] }>("GET", "/legendas/fila");
      // etapa 18: so troca o estado quando algo mudou (evita medir o layout de todos os cards a cada sondagem)
      const assinatura = JSON.stringify(r.itens);
      if (assinatura !== ultima.current) {
        ultima.current = assinatura;
        setItens(r.itens);
      }
      setSemServidor("");
      return r.itens;
    } catch (e) {
      setSemServidor(`O servidor do Transcritor não respondeu: ${String(e)}`);
      return null;
    }
  }, []);

  // uma sondagem so (etapa 18): rapida enquanto ha algo andando, lenta quando esta tudo parado
  useEffect(() => {
    let vivo = true;
    let t = 0;
    const passo = async () => {
      const lista = await ler();
      if (!vivo) return;
      const andando = lista?.some(
        (i) => i.status === "queued" || i.status === "running",
      );
      t = window.setTimeout(passo, andando ? 1200 : 5000);
    };
    passo();
    servidor<Efeito[]>("GET", "/legendas/efeitos")
      .then(setEfeitos)
      .catch(() => {});
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [ler]);

  const adicionar = useCallback(
    async (caminhos: string[]) => {
      if (!caminhos.length) return;
      setErro("");
      try {
        const r = await servidor<{
          criados: string[];
          recusados: { path: string; motivo: string }[];
        }>("POST", "/legendas/fila", {
          paths: caminhos,
          effect: efeitoRef.current,
        });
        const partes = [];
        if (r.criados.length)
          partes.push(
            `${plural(r.criados.length, "vídeo entrou", "vídeos entraram")} na fila`,
          );
        if (r.recusados.length)
          partes.push(
            `${plural(r.recusados.length, "ficou", "ficaram")} de fora (${[...new Set(r.recusados.map((x) => x.motivo))].join(", ")})`,
          );
        setAviso(partes.join(" · "));
        ler();
      } catch (e) {
        setErro(String(e));
      }
    },
    [ler],
  );

  // o aviso de "entrou na fila" some sozinho (nao fica sendo reanunciado pelo leitor de tela)
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  // etapa 5: videos soltos na janela entram na fila enquanto o Transcritor estiver aberto (mesmo no editor)
  useEffect(() => receberVideos(adicionar), [adicionar]);

  // foco da grade sempre num item que existe (a lista encolhe ao remover)
  useEffect(() => {
    if (foco > itens.length - 1) setFoco(Math.max(0, itens.length - 1));
  }, [itens.length, foco]);

  const escolher = async () => {
    const p = await open({
      multiple: true,
      title: "Escolha os vídeos",
      filters: [{ name: "Vídeo", extensions: EXT_VIDEO }],
    }).catch(() => null);
    if (Array.isArray(p)) adicionar(p);
    else if (typeof p === "string") adicionar([p]);
  };

  const remover = async (i: ItemFila) => {
    setErro("");
    try {
      await servidor("DELETE", `/legendas/video/${i.id}`);
      setItens((l) => l.filter((x) => x.id !== i.id));
    } catch (e) {
      setErro(String(e));
    }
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

  // etapa 16: setas movem, Enter abre, Delete remove
  const teclas = (e: React.KeyboardEvent) => {
    if (!itens.length || (e.target as HTMLElement).closest("button.leg-acao"))
      return;
    const colunas = Math.max(
      1,
      Math.round((e.currentTarget as HTMLElement).clientWidth / 190),
    );
    const mover = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: colunas,
      ArrowUp: -colunas,
    }[e.key];
    if (mover) {
      e.preventDefault();
      const n = Math.max(0, Math.min(itens.length - 1, foco + mover));
      setFoco(n);
      document.getElementById(`leg-item-${itens[n].id}`)?.focus();
    } else if (e.key === "Enter" && itens[foco]?.status === "done")
      setAberto(itens[foco]);
    else if (
      e.key === "Delete" &&
      itens[foco] &&
      itens[foco].status !== "running"
    )
      remover(itens[foco]);
  };

  const andando = itens.filter(
    (i) => i.status === "queued" || i.status === "running",
  ).length;
  const prontos = itens.filter((i) => i.status === "done").length;

  const editor = aberto && (
    <motion.div
      key={`ed-${aberto.id}`}
      initial={reduzir ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={{
        opacity: 1,
        x: 0,
        transition: { type: "spring", stiffness: 420, damping: 36 },
      }}
      exit={{ opacity: 0, x: reduzir ? 0 : 24, transition: { duration: 0.14 } }}
    >
      <LegendarVideo
        jobId={aberto.id}
        nome={aberto.nome}
        efeitos={efeitos}
        onVoltar={() => {
          setAberto(null);
          setTimeout(ler, 900); // depois do PUT da edicao, para o "editado" aparecer
        }}
      />
    </motion.div>
  );

  return (
    <AnimatePresence mode="wait" initial={false}>
      {editor || (
        <motion.div
          key="fila"
          className="legf"
          initial={reduzir ? { opacity: 0 } : { opacity: 0, x: -24 }}
          animate={{
            opacity: 1,
            x: 0,
            transition: { type: "spring", stiffness: 420, damping: 36 },
          }}
          exit={{
            opacity: 0,
            x: reduzir ? 0 : -24,
            transition: { duration: 0.14 },
          }}
        >
          <div className="legf-topo">
            <div
              className="legf-drop"
              onClick={escolher}
              role="button"
              tabIndex={0}
              onKeyDown={(e) =>
                (e.key === "Enter" || e.key === " ") && escolher()
              }
            >
              <strong>Solte os vídeos aqui</strong>
              <span>
                ou clique para escolher vários · {EXT_VIDEO.join(", ")}
              </span>
            </div>
            <label className="legf-efeito">
              Efeito dos novos
              <select
                value={efeitoPadrao}
                onChange={(e) => setEfeitoPadrao(e.target.value)}
              >
                {efeitos.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="legf-resumo" role="status" aria-live="polite">
            {itens.length
              ? `${prontos} pronto${prontos === 1 ? "" : "s"}${andando ? ` · ${andando} legendando` : ""}`
              : ""}
            {aviso && <span> · {aviso}</span>}
          </p>
          {erro && (
            <p className="err" role="alert">
              {erro}
            </p>
          )}
          {semServidor && <p className="err">{semServidor}</p>}

          {!itens.length && !semServidor && (
            <div className="legf-vazio">
              <p>Nenhum vídeo ainda.</p>
              <p className="muted">
                Arraste vídeos verticais para esta janela. Eles são legendados
                um por um, e você clica em cada um para ver e ajustar.
              </p>
            </div>
          )}

          <ul
            className="legf-grade"
            onKeyDown={teclas}
            aria-label="Vídeos na fila"
          >
            <AnimatePresence initial={false}>
              {itens.map((i, n) => (
                <motion.li
                  key={i.id}
                  layout={!reduzir}
                  initial={
                    reduzir
                      ? { opacity: 0 }
                      : { opacity: 0, y: 14, scale: 0.96 }
                  }
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: {
                      type: "spring",
                      stiffness: 380,
                      damping: 30,
                      delay: reduzir ? 0 : Math.min(n, 8) * 0.03,
                    },
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.94,
                    transition: { duration: 0.14 },
                  }}
                  className={`legf-item s-${i.status}`}
                >
                  <button
                    id={`leg-item-${i.id}`}
                    className="legf-thumb"
                    aria-disabled={i.status !== "done"}
                    tabIndex={n === foco ? 0 : -1}
                    onFocus={() => setFoco(n)}
                    onClick={() => i.status === "done" && setAberto(i)}
                    aria-label={`${i.nome}: ${rotuloStatus(i)}${i.status === "done" ? ". Abrir editor" : ""}`}
                  >
                    <img
                      src={`http://127.0.0.1:5000/legendas/video/${i.id}/thumb`}
                      alt=""
                      loading="lazy"
                      onError={(e) =>
                        (e.currentTarget.style.visibility = "hidden")
                      }
                    />
                    {(i.status === "running" || i.status === "queued") && (
                      <span className="legf-progresso" aria-hidden>
                        <i className={i.status === "running" ? "on" : ""} />
                      </span>
                    )}
                    {i.duracao ? (
                      <span className="legf-dur">{duracao(i.duracao)}</span>
                    ) : null}
                  </button>
                  <div className="legf-info">
                    <strong title={i.nome}>{i.nome}</strong>
                    <span className="legf-status">{rotuloStatus(i)}</span>
                    {i.status === "error" && i.error && (
                      <span className="legf-erro" title={i.error}>
                        {i.error}
                      </span>
                    )}
                  </div>
                  <div className="legf-acoes">
                    {i.status === "error" && (
                      <button
                        className="leg-acao"
                        onClick={() => repetir(i)}
                        aria-label={`Tentar de novo ${i.nome}`}
                      >
                        ↻
                      </button>
                    )}
                    {i.status !== "running" && (
                      <button
                        className="leg-acao"
                        onClick={() => remover(i)}
                        aria-label={`Tirar ${i.nome} da fila`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {itens.length > 0 && (
            <Botao variant="ghost" onClick={escolher}>
              Adicionar mais vídeos
            </Botao>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
