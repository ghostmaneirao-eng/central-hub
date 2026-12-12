// Painel nativo do Transcritor: abre direto no fluxo (fila de videos -> editor com previa) e tem so mais
// uma aba, Aprendizado (correcoes que o servidor aprendeu). A fase do After Effects (visao, fila de jobs,
// camadas, revisao) saiu: o Transcritor agora so legenda videos.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EASE_PAGINA } from "../../lib/movimento";
import { Abas } from "../../ui/Abas";
import { FilaLegendas } from "../legendas/FilaLegendas";
import { Botao } from "../../ui/Botao";
import { Icone } from "../../ui/Icones";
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
  model_download?: { modelo: string; feito_gb: number; total_gb: number } | null;
  model_size_auto_adjusted?: boolean;
  error?: string | null;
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
    model_download: (h.model_download as Saude["model_download"]) ?? null,
    model_size_auto_adjusted: !!h.model_size_auto_adjusted,
    error: typeof h.error === "string" ? h.error : null,
  };
}

export function PainelAeWhisper({ onStart }: { hue: number; onStart: () => void }) {
  const [aba, setAba] = useState("fluxo");
  const [saude, setSaude] = useState<Saude | "offline" | null>(null);
  const [regras, setRegras] = useState<Regra[] | null>(null);
  const [aprendendo, setAprendendo] = useState(true);
  const [busca, setBusca] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [erro, setErro] = useState("");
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
      if (montado.current) setSaude(s);
    } catch {
      if (montado.current) setSaude("offline");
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
    atualizar();
    const t = setInterval(() => !document.hidden && atualizar(), 4000);
    return () => clearInterval(t);
  }, [atualizar]);
  useEffect(() => {
    lerRegras();
  }, [lerRegras]);

  const fazer = async (f: () => Promise<unknown>) => {
    setErro("");
    try {
      await f();
    } catch (e) {
      setErro(String(e));
    }
  };
  const achadas = useMemo(() => (regras ?? []).filter((r) => (r.de + " " + r.para).toLowerCase().includes(busca.toLowerCase())), [regras, busca]);

  if (saude === null) return <div className="sk block" style={{ height: 240 }} />;
  if (saude === "offline")
    return (
      <motion.div className="offline" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_PAGINA }}>
        <span className="off-ico">{Icone.play}</span>
        <h3>O Transcritor está desligado</h3>
        <p className="muted">Ligue para soltar seus vídeos e gerar as legendas animadas.</p>
        <Botao variant="primary" onClick={onStart}>
          {Icone.play}Ligar
        </Botao>
      </motion.div>
    );

  return (
    <div className="aew">
      <div className="row">
        <Abas
          id="aew"
          value={aba}
          onChange={setAba}
          items={[
            { key: "fluxo", label: "Legendar vídeos" },
            { key: "aprendizado", label: "Aprendizado", badge: regras?.length || undefined },
          ]}
        />
      </div>
      {erro && <p className="err">{erro}</p>}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={aba} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_PAGINA } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
          {aba === "fluxo" && (
            <FilaLegendas
              servidorEstado={{
                modelo: saude.model_size,
                dispositivo: saude.device,
                placa: saude.gpu_name,
                vramTotal: saude.vram_total_gb,
                vramLivre: saude.vram_free_gb,
                rebaixado: !!saude.model_size_auto_adjusted,
                carregado: saude.model_loaded,
                baixando: saude.model_download,
                erro: saude.error,
              }}
            />
          )}

          {aba === "aprendizado" && (
            <div className="box">
              <div className="box-head">
                <h3>{regras ? `${regras.length} ${regras.length === 1 ? "correção" : "correções"}` : "Correções"} {!aprendendo && <span className="chip">desligado</span>}</h3>
                <div className="search small">
                  {Icone.search}
                  <input placeholder="Buscar palavra" value={busca} onChange={(e) => setBusca(e.target.value)} />
                </div>
              </div>
              {regras == null ? (
                <div className="sk block" />
              ) : (
                <div ref={listaRegras} className="rules">
                  {achadas.length === 0 && <p className="muted center pad">{regras.length ? "Nada encontrado." : "Corrija uma palavra no editor de um vídeo: a troca aparece aqui e vale nas próximas transcrições."}</p>}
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
