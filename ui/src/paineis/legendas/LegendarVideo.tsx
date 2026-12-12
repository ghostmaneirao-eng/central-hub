// Editor de um video da fila: previa animada sobre o video, estilo (com previa ao passar o mouse e
// favoritos), cores, idioma, correcao palavra a palavra + linha do tempo, e a saida: MP4 legendado em
// qualquer formato e a legenda em arquivo (.srt/.vtt/.ass). As partes com estado estao em useEditor.ts.
import { ArrowLeft, Star } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { servidor, URL_SERVIDOR } from "../aewhisper/servidor";
import { Correcao } from "./Correcao";
import { exportarVideo, FORMATOS, mostrarNaPasta, salvarLegenda, type Formato, type FormatoLegenda } from "./exportarVideo";
import { LinhaDoTempo } from "./LinhaDoTempo";
import { NOME_ETAPA, ordenarEfeitos, preferencias } from "./logica";
import { PreviaEstilo } from "./PreviaEstilo";
import { carregarFontes } from "./render";
import { useEdicao, useJob, usePrevia } from "./useEditor";

const IDIOMAS: [string, string][] = [
  ["auto", "Automático"], ["pt", "Português"], ["en", "Inglês"], ["es", "Espanhol"], ["fr", "Francês"],
  ["it", "Italiano"], ["de", "Alemão"], ["ja", "Japonês"],
];
const nomeIdioma = (c?: string) => IDIOMAS.find(([k]) => k === c)?.[1] ?? c ?? "";

export interface Efeito {
  id: string;
  nome: string;
  fabrica: boolean;
}

type Saida =
  | { fase: "parado" }
  | { fase: "exportando"; p: number; texto: string }
  | { fase: "pronto"; arquivo: string; ensinadas: number }
  | { fase: "erro"; msg: string };

interface Props {
  jobId: string;
  nome: string;
  efeitos: Efeito[];
  onVoltar: () => void;
  /** Refez a transcricao: o item antigo saiu da fila e entrou este. */
  onRefeito: (novoId: string) => void;
}

export function LegendarVideo({ jobId, nome, efeitos, onVoltar, onRefeito }: Props) {
  const { job, inicial, erro: erroJob } = useJob(jobId);
  const ed = useEdicao(jobId, job, inicial);
  const [semVideo, setSemVideo] = useState(false);
  const [corrigir, setCorrigir] = useState(false);
  const [favoritos, setFavoritos] = useState(preferencias.favoritos);
  const [padrao, setPadrao] = useState(preferencias.efeitoPadrao);
  const [previa, setPrevia] = useState<Efeito | null>(null);
  const [formato, setFormato] = useState<Formato>(() => preferencias.formato() as Formato);
  const [saida, setSaida] = useState<Saida>({ fase: "parado" });
  const [legArquivo, setLegArquivo] = useState<{ arquivo: string } | null>(null);
  const [idioma, setIdioma] = useState("auto");
  const [refazendo, setRefazendo] = useState(false);
  const abortar = useRef<AbortController | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const reduzir = useReducedMotion();
  const duracao = job?.result?.video.duration ?? 0;
  const { ativa, agora, pular, tocarSemVideo } = usePrevia({ legendas: ed.legendas, palavras: ed.palavras, semVideo, duracao, video, tela });

  useEffect(() => {
    carregarFontes().catch(() => {});
  }, []);
  // sair no meio da exportacao cancela (o servidor apaga o que ja tinha chegado)
  useEffect(() => () => abortar.current?.abort(), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") {
        // so volta para a fila: sem isto o Esc tambem fecha o painel do Transcritor
        e.preventDefault();
        e.stopImmediatePropagation();
        if (previa) setPrevia(null);
        else onVoltar();
      } else if (e.key === " " && !alvo.closest("button, video, [role=slider]")) {
        e.preventDefault();
        if (semVideo) tocarSemVideo();
        else if (video.current) video.current.paused ? video.current.play().catch(() => {}) : video.current.pause();
      }
    };
    window.addEventListener("keydown", tecla, true); // captura: chega antes do Esc da Central
    return () => window.removeEventListener("keydown", tecla, true);
  });

  const alternarFavorito = (id: string) => {
    const novo = favoritos.includes(id) ? favoritos.filter((f) => f !== id) : [...favoritos, id];
    setFavoritos(novo);
    preferencias.setFavoritos(novo);
  };
  const usarComoPadrao = () => {
    setPadrao(ed.efeito);
    preferencias.setEfeitoPadrao(ed.efeito);
  };

  const exportar = async () => {
    if (!ed.legendas || saida.fase === "exportando") return;
    preferencias.setFormato(formato);
    const ensinadas = ed.ensinar();
    const ctl = new AbortController();
    abortar.current = ctl;
    setSaida({ fase: "exportando", p: 0, texto: "Preparando" });
    try {
      const arquivo = await exportarVideo({
        jobId, formato, legendas: ed.legendas, palavras: ed.palavras, efeito: ed.efeito,
        cores: ed.usarCores && ed.cores ? { texto: ed.cores.texto, destaque: ed.cores.destaque, contorno: ed.cores.contorno } : null,
        sinal: ctl.signal,
        aoProgredir: (p, texto) => setSaida({ fase: "exportando", p, texto }),
      });
      setSaida({ fase: "pronto", arquivo, ensinadas });
    } catch (e) {
      setSaida(ctl.signal.aborted ? { fase: "parado" } : { fase: "erro", msg: String(e instanceof Error ? e.message : e) });
    } finally {
      abortar.current = null;
    }
  };
  const salvarArquivo = async (f: FormatoLegenda) => {
    if (!ed.legendas) return;
    try {
      setLegArquivo({ arquivo: await salvarLegenda(jobId, f, ed.legendas) });
    } catch (e) {
      ed.setErro(String(e));
    }
  };
  const refazer = async () => {
    setRefazendo(true);
    try {
      const r = await servidor<{ job_id: string }>("POST", `/legendas/video/${jobId}/refazer`, { language: idioma });
      onRefeito(r.job_id);
    } catch (e) {
      ed.setErro(String(e));
      setRefazendo(false);
    }
  };

  const etapa = job && job.status !== "done" ? (NOME_ETAPA[job.etapa ?? ""] ?? (job.status === "queued" ? "Na fila" : "Preparando")) : "";
  const check = ed.legendas?.layout_check;
  const avisos = check
    ? [...(check.face_overlap ? ["Uma legenda passou por cima do rosto."] : []), ...(check.safe_area_violation ? ["Uma legenda saiu da área segura."] : []), ...check.warnings]
    : [];
  const proporcao = ed.legendas ? `${ed.legendas.video.width} / ${ed.legendas.video.height}` : "9 / 16";
  const lingua = job?.result?.transcription?.language;
  const erro = erroJob || ed.erro;
  const lista = ordenarEfeitos(efeitos, favoritos);
  const exportando = saida.fase === "exportando";

  return (
    <div className="leg">
      <div className="leg-lado">
        <div className="leg-topo">
          <Botao variant="ghost" onClick={onVoltar} aria-label="Voltar para a fila (Esc)">
            <ArrowLeft size={16} strokeWidth={1.8} />
            Fila
          </Botao>
          <p className="leg-arquivo" title={nome}>
            {nome}
          </p>
        </div>

        <section className="leg-secao" aria-labelledby="leg-t-estilo">
          <div className="leg-secao-topo">
            <h4 id="leg-t-estilo">Estilo</h4>
            {ed.efeito !== padrao ? (
              <button className="leg-link" onClick={usarComoPadrao}>
                Usar nos próximos vídeos
              </button>
            ) : (
              <span className="leg-dica">padrão dos próximos</span>
            )}
          </div>
          <div className="leg-efeitos" role="radiogroup" aria-label="Estilo da legenda" onMouseLeave={() => setPrevia(null)}>
            {lista.map((e) => {
              const fav = favoritos.includes(e.id);
              return (
                <div key={e.id} className={`leg-efeito${ed.efeito === e.id ? " on" : ""}`}>
                  <button
                    role="radio"
                    aria-checked={ed.efeito === e.id}
                    disabled={ed.trocando || exportando}
                    onClick={() => ed.trocarEfeito(e.id)}
                    onMouseEnter={() => setPrevia(e)}
                    onFocus={() => setPrevia(e)}
                    onBlur={() => setPrevia(null)}
                  >
                    {e.nome}
                    {!e.fabrica && <small>seu</small>}
                  </button>
                  <button
                    className={`leg-fav${fav ? " on" : ""}`}
                    aria-pressed={fav}
                    aria-label={fav ? `Tirar ${e.nome} dos favoritos` : `Favoritar ${e.nome}`}
                    title={fav ? "Favorito (aparece primeiro)" : "Favoritar"}
                    onClick={() => alternarFavorito(e.id)}
                  >
                    <Star size={14} strokeWidth={1.8} fill={fav ? "currentColor" : "none"} />
                  </button>
                </div>
              );
            })}
          </div>
          <AnimatePresence>
            {previa && (
              <motion.div
                key={previa.id}
                className="leg-previa-flutua"
                initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 520, damping: 34 } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
              >
                <PreviaEstilo efeito={previa.id} nome={previa.nome} />
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {ed.cores && (
          <section className="leg-cores">
            <label>
              <input type="checkbox" checked={ed.usarCores} onChange={ed.alternarCores} disabled={ed.trocando} />
              Cores do vídeo
            </label>
            <div className="leg-cores-amostras" aria-label="Destaque">
              {[ed.cores.destaque, ...ed.cores.alternativas].map((c, i) => (
                <button
                  key={c}
                  title={i === 0 ? `Destaque escolhido ${c}` : `Usar ${c} no destaque`}
                  aria-pressed={i === 0 && ed.usarCores}
                  className={i === 0 && ed.usarCores ? "on" : ""}
                  style={{ background: c }}
                  disabled={ed.trocando}
                  onClick={() => ed.escolherDestaque(c)}
                />
              ))}
              <span title="Cor do texto e fundo médio do vídeo" style={{ color: ed.cores.texto, background: ed.cores.fundo }}>
                Aa
              </span>
            </div>
          </section>
        )}

        {job?.status === "done" && (
          <section className="leg-secao leg-idioma" aria-labelledby="leg-t-idioma">
            <div className="leg-secao-topo">
              <h4 id="leg-t-idioma">Idioma</h4>
              {lingua && <span className="leg-dica">ouvido: {nomeIdioma(lingua)}</span>}
            </div>
            <div className="leg-linha-acoes">
              <select value={idioma} onChange={(e) => setIdioma(e.target.value)} aria-label="Idioma da fala">
                {IDIOMAS.map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
              <Botao variant="secondary" size="sm" onClick={refazer} disabled={refazendo || exportando}>
                {refazendo ? "Refazendo…" : "Refazer transcrição"}
              </Botao>
            </div>
          </section>
        )}

        {ed.palavras.length > 0 && (
          <Botao variant="secondary" aria-pressed={corrigir} onClick={() => setCorrigir((c) => !c)}>
            {corrigir ? "Fechar correção" : `Corrigir palavras (${ed.palavras.length})`}
          </Botao>
        )}
        {corrigir && <Correcao palavras={ed.palavras} onChange={(ws) => ed.corrigir(ws)} agora={agora} pular={pular} ativa={ativa} />}

        {ed.legendas && job?.status === "done" && (
          <section className="leg-secao leg-saida" aria-labelledby="leg-t-saida">
            <h4 id="leg-t-saida">Exportar</h4>
            <div className="leg-formatos" role="radiogroup" aria-label="Formato do vídeo">
              {FORMATOS.map((f) => (
                <button key={f.id} role="radio" aria-checked={formato === f.id} className={formato === f.id ? "on" : ""} title={f.dica} disabled={exportando} onClick={() => setFormato(f.id)}>
                  <i className={`leg-forma f-${f.id.replace(":", "x")}`} aria-hidden />
                  {f.nome}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              {saida.fase === "exportando" ? (
                <motion.div key="exp" className="leg-exportando" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status">
                  <div className="leg-barra" aria-hidden>
                    <motion.i animate={{ scaleX: saida.p }} transition={{ type: "spring", stiffness: 200, damping: 30 }} />
                  </div>
                  <div className="leg-linha-acoes">
                    <span>
                      {saida.texto}… {Math.round(saida.p * 100)}%
                    </span>
                    <Botao variant="ghost" size="sm" onClick={() => abortar.current?.abort()}>
                      Cancelar
                    </Botao>
                  </div>
                </motion.div>
              ) : saida.fase === "pronto" ? (
                <motion.div key="ok" className="leg-pronto" initial={reduzir ? { opacity: 0 } : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} role="status">
                  <strong>Vídeo pronto</strong>
                  <span className="leg-arquivo" title={saida.arquivo}>
                    {saida.arquivo.split(/[\\/]/).pop()}
                  </span>
                  {saida.ensinadas > 0 && <span className="leg-dica">{saida.ensinadas} correção(ões) foram para o Aprendizado</span>}
                  <div className="leg-linha-acoes">
                    <Botao variant="secondary" size="sm" onClick={() => mostrarNaPasta(saida.arquivo).catch((e) => ed.setErro(String(e)))}>
                      Mostrar na pasta
                    </Botao>
                    <Botao variant="ghost" size="sm" onClick={() => setSaida({ fase: "parado" })}>
                      Exportar outro formato
                    </Botao>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="parado" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Botao variant="primary" onClick={exportar} disabled={ed.trocando}>
                    Exportar vídeo legendado
                  </Botao>
                  {saida.fase === "erro" && <p className="err">{saida.msg}</p>}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="leg-linha-acoes leg-arquivos">
              <span className="leg-dica">Só a legenda:</span>
              {(["srt", "vtt", "ass"] as FormatoLegenda[]).map((f) => (
                <button key={f} className="leg-chip" onClick={() => salvarArquivo(f)}>
                  .{f}
                </button>
              ))}
              {legArquivo && (
                <button className="leg-link" onClick={() => mostrarNaPasta(legArquivo.arquivo).catch((e) => ed.setErro(String(e)))} title={legArquivo.arquivo}>
                  Salvo · mostrar
                </button>
              )}
            </div>
          </section>
        )}

        {etapa && (
          <p className="leg-etapa" role="status">
            <i />
            {etapa}…
          </p>
        )}
        {erro && <p className="err">{erro}</p>}
        {avisos.length > 0 && (
          <details className="leg-avisos-grupo">
            <summary>
              {avisos.length === 1 ? "1 aviso" : `${avisos.length} avisos`} sobre a posição da legenda
            </summary>
            <ul>
              {avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="leg-centro">
        <motion.div className="leg-palco" layoutId={reduzir ? undefined : `leg-midia-${jobId}`} style={{ aspectRatio: proporcao }}>
          {!semVideo && (
            <video ref={video} src={`${URL_SERVIDOR}/legendas/video/${jobId}/arquivo`} controls playsInline onError={() => setSemVideo(true)} />
          )}
          {semVideo && <div className="leg-fundo" />}
          <canvas ref={tela} role="img" aria-label="Prévia da legenda animada sobre o vídeo" />
          {semVideo && ed.legendas && (
            <button className="leg-tocar" onClick={tocarSemVideo}>
              Tocar / pausar a legenda
            </button>
          )}
        </motion.div>
        {ed.palavras.length > 0 && (
          <LinhaDoTempo
            palavras={ed.palavras}
            duracao={duracao}
            agora={agora}
            pular={pular}
            ativa={ativa}
            onChange={(ws) => ed.corrigir(ws)}
            onSoltar={() => ed.corrigir(ed.palavras, true)}
          />
        )}
      </div>
    </div>
  );
}
