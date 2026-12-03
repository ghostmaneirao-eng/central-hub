// Painel nativo do AeWhisper (`Z4`): visao do servidor (GPU, modelo, fila, chave do Claude), fila de
// legendas com revisao, camadas no After e correcoes aprendidas. Atualiza a cada 2,5 s.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EASE_PAGINA, progresso } from "../../lib/movimento";
import { Abas } from "../../ui/Abas";
import { Botao } from "../../ui/Botao";
import { Contador } from "../../ui/Contador";
import { Icone } from "../../ui/Icones";
import { Camadas } from "./Camadas";
import { Revisao } from "./Revisao";
import { servidor } from "./servidor";

interface Saude {
  model_loaded: boolean;
  server_version: string;
  model_size: string;
  compute_type: string;
  device: string;
  gpu_name?: string;
  vram_total_gb?: number;
  vram_free_gb?: number;
  jobs_running: number;
  jobs_queued: number;
  queue_paused: boolean;
  requests_served: number;
  requests_failed: number;
  uptime_seconds: number;
}
interface Job {
  job_id: string;
  status: string;
  comp_name?: string;
  filename?: string;
  review_status?: string;
  review?: { total: number; claude_changed: number };
  transcription_level?: string;
  duration_seconds?: number;
  error?: string;
  etapa?: string;
}
interface Regra {
  de: string;
  para: string;
  antes?: string;
  depois?: string;
  ativa: boolean;
  vezes: number;
}

/** Aceita tambem o /health do servidor 2.x, que usa outros nomes
 * (`version`, `uptime_s`, `queue`, `paused`, `done_count`), e nunca deixa campo numerico vazio. */
export function normalizarSaude(h: Record<string, unknown>): Saude {
  const num = (...v: unknown[]) => Number(v.find((x) => typeof x === "number") ?? 0);
  const txt = (...v: unknown[]) => String(v.find((x) => typeof x === "string" && x) ?? "");
  return {
    model_loaded: !!h.model_loaded,
    server_version: txt(h.server_version, h.version),
    model_size: txt(h.model_size) || "—",
    compute_type: txt(h.compute_type),
    device: txt(h.device) || "cpu",
    gpu_name: typeof h.gpu_name === "string" ? h.gpu_name : undefined,
    vram_total_gb: typeof h.vram_total_gb === "number" ? h.vram_total_gb : undefined,
    vram_free_gb: typeof h.vram_free_gb === "number" ? h.vram_free_gb : undefined,
    jobs_running: num(h.jobs_running),
    jobs_queued: num(h.jobs_queued, h.queue),
    queue_paused: !!(h.queue_paused ?? h.paused),
    requests_served: num(h.requests_served, h.done_count),
    requests_failed: num(h.requests_failed),
    uptime_seconds: num(h.uptime_seconds, h.uptime_s),
  };
}

const ETAPAS = ["convertendo", "transcrevendo", "alinhando", "finalizando"];

/** Barra de etapas do job que esta rodando (servidor 2.1 ou mais novo). */
function Etapas({ atual }: { atual: string }) {
  const k = ETAPAS.indexOf(atual);
  if (k < 0) return null;
  return (
    <div className="aew-etapas" role="img" aria-label={`Etapa ${k + 1} de ${ETAPAS.length}: ${atual}`}>
      {ETAPAS.map((nome, i) => (
        <span key={nome} className={i < k ? "feita" : i === k ? "agora" : ""}>
          <i />
          <small>{nome}</small>
        </span>
      ))}
    </div>
  );
}

const ESTADO_DO_JOB: Record<string, string> = { queued: "na fila", running: "transcrevendo", review: "aguardando sua revisão", done: "concluído", error: "erro", cancelled: "cancelado" };

function ligadoHa(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

const iconeDoJob = (s: string) => (s === "running" ? <span className="spin">{Icone.gear}</span> : s === "done" ? Icone.check : s === "error" ? Icone.warn : Icone.clock);

export function PainelAeWhisper({ hue, onStart }: { hue: number; onStart: () => void }) {
  const [aba, setAba] = useState("visao");
  const [saude, setSaude] = useState<Saude | "offline" | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [regras, setRegras] = useState<Regra[] | null>(null);
  const [aprendendo, setAprendendo] = useState(true);
  const [busca, setBusca] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [erro, setErro] = useState("");
  const [revisando, setRevisando] = useState<string | null>(null);
  const [claude, setClaude] = useState<{ has_key: boolean; model: string } | null>(null);
  const [chave, setChave] = useState("");
  const [listaJobs] = useAutoAnimate();
  const [listaRegras] = useAutoAnimate();
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const atualizar = useCallback(async () => {
    try {
      const s = normalizarSaude(await servidor<Record<string, unknown>>("GET", "/health"));
      const j = await servidor<{ jobs: Job[] }>("GET", "/jobs");
      if (!montado.current) return;
      setSaude(s);
      setJobs([...j.jobs].reverse());
    } catch {
      if (montado.current) setSaude("offline");
    }
  }, []);
  const lerClaude = useCallback(async () => {
    try {
      const c = await servidor<{ has_key: boolean; model: string }>("GET", "/claude/status");
      if (montado.current) setClaude(c);
    } catch {
      /* servidor antigo sem Claude */
    }
  }, []);
  const lerRegras = useCallback(async () => {
    try {
      const r = await servidor<{ rules: Regra[]; enabled: boolean }>("GET", "/learn");
      if (!montado.current) return;
      setRegras(r.rules);
      setAprendendo(r.enabled);
    } catch {
      if (montado.current) setRegras([]);
    }
  }, []);

  useEffect(() => {
    lerClaude();
  }, [lerClaude]);
  useEffect(() => {
    atualizar();
    const t = setInterval(() => !document.hidden && atualizar(), 2500);
    return () => clearInterval(t);
  }, [atualizar]);
  useEffect(() => {
    if (aba === "aprendizado") lerRegras();
  }, [aba, lerRegras]);

  /** Roda uma acao e atualiza; erro vai para a linha de erro. */
  const fazer = async (f: () => Promise<unknown>) => {
    setErro("");
    try {
      await f();
      await atualizar();
    } catch (e) {
      setErro(String(e));
    }
  };
  const achadas = useMemo(() => (regras ?? []).filter((r) => (r.de + " " + r.para).toLowerCase().includes(busca.toLowerCase())), [regras, busca]);

  if (revisando) return <Revisao jobId={revisando} onClose={() => setRevisando(null)} onSent={atualizar} />;
  if (saude === null)
    return (
      <div className="squares">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="stat">
            <span className="sk line" />
            <span className="sk line short" />
          </div>
        ))}
      </div>
    );
  if (saude === "offline")
    return (
      <motion.div className="offline" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_PAGINA }}>
        <span className="off-ico">🎙️</span>
        <h3>Servidor desligado</h3>
        <p className="muted">Ligue o servidor para gerar legendas no After Effects e acompanhar a fila por aqui.</p>
        <Botao variant="primary" onClick={onStart}>
          {Icone.play}Ligar
        </Botao>
      </motion.div>
    );

  const s = saude;
  const vramUsada = s.vram_total_gb && s.vram_free_gb != null ? s.vram_total_gb - s.vram_free_gb : null;

  return (
    <div className="aew">
      <div className="row">
        <Abas
          id="aew"
          value={aba}
          onChange={setAba}
          items={[
            { key: "visao", label: "Visão", live: s.jobs_running > 0 },
            { key: "fila", label: "Fila", badge: s.jobs_queued + s.jobs_running + jobs.filter((j) => j.status === "review").length },
            { key: "camadas", label: "Camadas" },
            { key: "aprendizado", label: "Aprendizado", badge: regras?.length ?? undefined },
          ]}
        />
      </div>
      {erro && <p className="err">{erro}</p>}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={aba} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_PAGINA } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
          {aba === "visao" && (
            <div className="squares">
              <div className="stat">
                <small>Estado</small>
                <b>
                  {s.model_loaded ? (
                    <>
                      <i className="dot" />
                      Pronto
                    </>
                  ) : (
                    <span className="sk block" style={{ display: "inline-block", width: 64, height: 14, verticalAlign: "middle" }} aria-label="Carregando" />
                  )}
                </b>
                <small>v{s.server_version}</small>
              </div>
              <div className="stat">
                <small>Modelo</small>
                <b>{s.model_size}</b>
                <small>{s.compute_type}</small>
              </div>
              <div className="stat">
                <small>{s.gpu_name ?? s.device.toUpperCase()}</small>
                <b>
                  {vramUsada != null ? (
                    <>
                      {vramUsada.toFixed(1)}
                      <em> / {s.vram_total_gb} GB</em>
                    </>
                  ) : (
                    s.device
                  )}
                </b>
                {vramUsada != null && (
                  <div className="bar">
                    <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, vramUsada / s.vram_total_gb!) }} transition={progresso} style={{ background: `hsl(${hue} 85% 58%)` }} />
                  </div>
                )}
              </div>
              <div className="stat">
                <small>Fila</small>
                <b>
                  <Contador to={s.jobs_queued + s.jobs_running} duration={0.6} />
                </b>
                <small>{s.queue_paused ? "pausada" : s.jobs_running ? "transcrevendo agora" : "livre"}</small>
              </div>
              <div className="stat">
                <small>Legendas feitas</small>
                <b>
                  <Contador to={s.requests_served} duration={0.8} />
                </b>
                <small>{s.requests_failed} com falha</small>
              </div>
              <div className="stat">
                <small>Ligado há</small>
                <b>{ligadoHa(s.uptime_seconds)}</b>
              </div>
              {claude && (
                <div className="stat claude-key">
                  <small>Claude (correção)</small>
                  <b>
                    {claude.has_key ? (
                      <>
                        <i className="dot" />
                        Ativo
                      </>
                    ) : (
                      "Sem chave"
                    )}
                  </b>
                  <small>{claude.model}</small>
                  {claude.has_key ? (
                    <Botao
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        fazer(async () => {
                          await servidor("DELETE", "/claude/key");
                          await lerClaude();
                        })
                      }
                    >
                      Remover chave
                    </Botao>
                  ) : (
                    <form
                      className="row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (chave.trim())
                          fazer(async () => {
                            await servidor("PUT", "/claude/key", { key: chave.trim() });
                            setChave("");
                            await lerClaude();
                          });
                      }}
                    >
                      <input type="password" autoComplete="off" spellCheck={false} placeholder="Chave da API" aria-label="Chave da API do Claude" value={chave} onChange={(e) => setChave(e.target.value)} />
                      <Botao type="submit" size="sm" variant="secondary">
                        Salvar
                      </Botao>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {aba === "fila" && (
            <div className="box">
              <div className="box-head">
                <h3>{s.queue_paused ? "Fila pausada" : "Fila ativa"}</h3>
                <button
                  className={`switch${s.queue_paused ? "" : " on"}`}
                  role="switch"
                  aria-checked={!s.queue_paused}
                  title={s.queue_paused ? "Retomar" : "Pausar (o que já está rodando termina)"}
                  onClick={() => fazer(() => servidor("POST", s.queue_paused ? "/queue/resume" : "/queue/pause"))}
                >
                  <motion.span className="knob" layout transition={{ type: "spring", stiffness: 520, damping: 34 }} />
                </button>
              </div>
              <div ref={listaJobs} className="jobs">
                {jobs.length === 0 && <p className="muted center pad">Nenhum job. As legendas pedidas pelo After Effects aparecem aqui.</p>}
                {jobs.map((j) => (
                  <div key={j.job_id} className={`job ${j.status}`}>
                    <span className="jico">{iconeDoJob(j.status)}</span>
                    <div className="grow">
                      <b>{j.comp_name || j.filename || j.job_id}</b>
                      <small>
                        {j.review_status === "delivered" ? "enviado ao After" : (ESTADO_DO_JOB[j.status] ?? j.status)}
                        {j.review ? ` · ${j.review.total} legendas · Claude mudou ${j.review.claude_changed}` : ""}
                        {!j.review && j.transcription_level ? ` · ${j.transcription_level}` : ""}
                        {j.duration_seconds ? ` · ${j.duration_seconds.toFixed(0)} s` : ""}
                        {j.error ? ` · ${j.error}` : ""}
                      </small>
                      {j.status === "running" && j.etapa && <Etapas atual={j.etapa} />}
                    </div>
                    {(j.status === "queued" || j.status === "review") && (
                      <span className="vr-hover">
                        {j.status === "review" && (
                          <Botao variant="primary" onClick={() => setRevisando(j.job_id)}>
                            Revisar
                          </Botao>
                        )}
                        <Botao variant="secondary" onClick={() => fazer(() => servidor("DELETE", `/jobs/${j.job_id}`))}>
                          Cancelar
                        </Botao>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {aba === "camadas" && <Camadas />}

          {aba === "aprendizado" && (
            <div className="box">
              <div className="box-head">
                <h3>Correções aprendidas {!aprendendo && <span className="chip">desligado</span>}</h3>
                <div className="search small">
                  {Icone.search}
                  <input placeholder="Buscar palavra" value={busca} onChange={(e) => setBusca(e.target.value)} />
                </div>
              </div>
              {regras == null ? (
                <div className="sk block" />
              ) : (
                <div ref={listaRegras} className="rules">
                  {achadas.length === 0 && <p className="muted center pad">{regras.length ? "Nada encontrado." : "Nenhuma correção aprendida ainda."}</p>}
                  {achadas.map((r) => (
                    <div key={`${r.de}|${r.para}|${r.antes}|${r.depois}`} className={`rule${r.ativa ? " on" : ""}`}>
                      <div className="pair">
                        <s>{r.de}</s>
                        <span>→</span>
                        <b>{r.para}</b>
                      </div>
                      <small className="muted">
                        {r.antes && `…${r.antes} `}
                        <i>{r.para}</i>
                        {r.depois && ` ${r.depois}…`}
                      </small>
                      <div className="rule-foot">
                        <span className="chip">{r.ativa ? "ativa" : `vista ${r.vezes}×`}</span>
                        <button
                          className="icon-btn danger sm"
                          title="Esquecer esta correção"
                          aria-label="Esquecer"
                          onClick={async () => {
                            await fazer(() => servidor("DELETE", "/learn", { de: r.de, para: r.para }));
                            lerRegras();
                          }}
                        >
                          {Icone.trashSm}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {regras && regras.length > 0 && (
                <div className="row end">
                  {confirmarApagar ? (
                    <>
                      <span className="muted grow">Apagar as {regras.length} correções? O servidor esquece tudo que aprendeu.</span>
                      <Botao variant="secondary" onClick={() => setConfirmarApagar(false)}>
                        Voltar
                      </Botao>
                      <Botao
                        variant="danger"
                        onClick={async () => {
                          setConfirmarApagar(false);
                          await fazer(() => servidor("DELETE", "/learn", { all: true }));
                          lerRegras();
                        }}
                      >
                        Sim, apagar
                      </Botao>
                    </>
                  ) : (
                    <Botao variant="secondary" onClick={() => setConfirmarApagar(true)}>
                      Apagar todas
                    </Botao>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
