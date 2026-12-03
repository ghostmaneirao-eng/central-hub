// Painel nativo da Gravacao / Discord Faixas OBS (`fne`): iniciar Discord, OBS e o bot; gravar, pausar
// e fatiar; backup das vozes; volume e mudo por pessoa; ducking; soundboard. Le o bot a cada 1 s.
import { useCallback, useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { Desenho } from "../../ui/Icones";
import { bot, postar, relogio } from "./bot";
import { Fatiar, type EstadoFatiar } from "./Fatiar";
import { Soundboard } from "./Soundboard";

interface Pessoa {
  id: string;
  nome: string;
  db: number | null;
  mudo?: boolean;
  extra?: boolean;
  faixa?: number;
  canal?: "L" | "R";
  presente?: boolean;
  estado?: "ouvido" | "falando" | "alerta";
}
interface EstadoBot {
  obs: boolean;
  gravacao?: { ativa: boolean; pausada?: boolean; duracaoMs?: number };
  partesAgora?: number;
  alertas?: { chave: string; msg: string }[];
  captura?: { titulo?: string; exe: string };
  atalhos?: { nome: string; atalho: string }[];
  fatiar?: EstadoFatiar;
  sessao?: { ativa: boolean; extras?: string[]; graves?: number };
  verificacao?: { estado: "rodando" | "ok" | "problemas" | "erro"; progresso?: string; backup?: string; total?: number; pasta?: string; problemas?: string[]; erro?: string } | null;
  pessoas: Pessoa[];
  faixas?: { livres: unknown[]; total: number; semLivre?: boolean };
  duck: { ativo: boolean; fontes: string[]; threshold: number; ratio: number };
}
type Escolhas = { discord: boolean; obs: boolean; bot: boolean };

const CHAVE_ESCOLHAS = "gravacao.escolhas";
function lerEscolhas(): Escolhas {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE_ESCOLHAS) ?? "");
    return { discord: e.discord !== false, obs: e.obs !== false, bot: e.bot !== false };
  } catch {
    return { discord: true, obs: true, bot: true };
  }
}

/** Tres bipes curtos quando chega um alerta novo (`une`). */
function bipar() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.26, 0.52].forEach((t0, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + t0;
      osc.type = "sine";
      osc.frequency.value = i === 2 ? 660 : 880;
      g.gain.setValueAtTime(1e-4, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.2);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* sem audio */
  }
}

const ATALHO: Record<string, string> = {
  gravar: "começa e para a gravação (grava a janela em foco)",
  trocar: "passa a gravar a janela em foco, com transição",
  pausar: "pausa / retoma",
};

export function PainelGravacao({ running, onStart, onStop }: { running: boolean; onStart: (args: string) => void; onStop: () => void }) {
  const [escolhas, setEscolhas] = useState(lerEscolhas);
  const [estado, setEstado] = useState<EstadoBot | "off" | null>(null);
  const [erro, setErro] = useState("");
  const [volumes, setVolumes] = useState<Record<string, number>>({});
  const montado = useRef(true);
  const listaPessoas = useRef<HTMLDivElement>(null);
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    montado.current = true;
    const t = timers.current;
    return () => {
      montado.current = false;
      Object.values(t).forEach(clearTimeout);
    };
  }, []);
  const ler = useCallback(async () => {
    try {
      const e = await bot<EstadoBot>("GET", "/api/estado");
      if (montado.current) setEstado(e);
    } catch {
      if (montado.current) setEstado("off");
    }
  }, []);
  useEffect(() => {
    ler();
    const t = setInterval(() => !document.hidden && ler(), 1000);
    return () => clearInterval(t);
  }, [ler]);

  // Medidor de voz: le os niveis varias vezes por segundo e mexe direto na barra (sem redesenhar o painel).
  const temGente = estado !== null && estado !== "off" && estado.pessoas.length > 0;
  useEffect(() => {
    if (!temGente) return;
    let esperando = false;
    const t = setInterval(async () => {
      if (esperando || document.hidden) return;
      esperando = true;
      try {
        const niveis = await bot<Record<string, number>>("GET", "/api/niveis");
        listaPessoas.current?.querySelectorAll<HTMLElement>("[data-voz]").forEach((el) => {
          el.style.transform = `scaleX(${niveis[el.dataset.voz!] ?? 0})`;
        });
      } catch {
        /* bot antigo ou fora do ar: a barra fica parada */
      } finally {
        esperando = false;
      }
    }, 150);
    return () => clearInterval(t);
  }, [temGente]);

  const escolher = (k: keyof Escolhas, v: boolean) => {
    const n = { ...escolhas, [k]: v };
    setEscolhas(n);
    try {
      localStorage.setItem(CHAVE_ESCOLHAS, JSON.stringify(n));
    } catch {
      /* sem espaco */
    }
  };
  const iniciar = () => onStart([!escolhas.discord && "-SemDiscord", !escolhas.obs && "-SemObs", !escolhas.bot && "-SemServidor"].filter(Boolean).join(" "));
  const nada = !escolhas.discord && !escolhas.obs && !escolhas.bot;
  const fazer = async (f: () => Promise<unknown>) => {
    setErro("");
    try {
      await f();
      await ler();
    } catch (e) {
      setErro(String((e as Error).message));
    }
  };
  /** Volume por pessoa: mostra na hora e manda ao bot 180 ms depois do ultimo movimento. */
  const mudarVolume = (p: Pessoa, db: number) => {
    setVolumes((v) => ({ ...v, [p.id]: db }));
    clearTimeout(timers.current[p.id]);
    timers.current[p.id] = window.setTimeout(() => {
      fazer(() => postar("/api/audio", { id: p.id, db })).finally(() =>
        setVolumes((v) => {
          const n = { ...v };
          delete n[p.id];
          return n;
        }),
      );
    }, 180);
  };

  // Abriu o painel com o bot desligado: liga sozinho uma vez (com o que estiver marcado).
  const ligouSozinho = useRef(false);
  useEffect(() => {
    if (estado === "off" && !running && !ligouSozinho.current && (escolhas.discord || escolhas.obs || escolhas.bot)) {
      ligouSozinho.current = true;
      iniciar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, running]);

  const on = estado !== null && estado !== "off";
  const e = on ? estado : null;
  const grav = e?.gravacao ?? null;
  const alertas = e?.alertas ?? [];
  const vistos = useRef(new Set<string>());
  const chaveAlertas = alertas.map((a) => a.chave).join("|");
  useEffect(() => {
    const novos = alertas.filter((a) => !vistos.current.has(a.chave));
    vistos.current = new Set(alertas.map((a) => a.chave));
    if (novos.length) bipar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveAlertas]);
  const verif = e?.verificacao ?? null;

  return (
    <div className="aew grav">
      <div className="box">
        <div className="box-head">
          <h3>
            Iniciar <span className={`chip${on ? "" : " warn"}`}>{e ? (e.obs ? "bot e OBS conectados" : "bot ligado, OBS não conectado") : "bot desligado"}</span>
          </h3>
        </div>
        <div className="grav-choices" role="group" aria-label="O que abrir">
          {(
            [
              ["discord", "Discord", "discord"],
              ["obs", "OBS Studio", "signal"],
              ["bot", "Bot de faixas (servidor)", "chat"],
            ] as const
          ).map(([k, rot, ic]) => (
            <label key={k} className={`grav-opt${escolhas[k] ? " on" : ""}`}>
              <input type="checkbox" checked={escolhas[k]} onChange={(ev) => escolher(k, ev.target.checked)} />
              <Desenho name={ic} size={16} />
              <span>{rot}</span>
            </label>
          ))}
        </div>
        <p className="muted grav-hint">Só abre o que estiver fechado. O bot espera o OBS ficar pronto antes de ligar.</p>
        <div className="row">
          <Botao variant="primary" disabled={nada || (running && escolhas.bot)} onClick={iniciar}>
            {running && escolhas.bot ? "Bot ligando…" : "Iniciar"}
          </Botao>
          {(running || on) && (
            <Botao variant="danger" onClick={onStop} title="Desliga o bot de faixas. Discord e OBS continuam abertos.">
              Parar o bot
            </Botao>
          )}
        </div>
      </div>
      {erro && <p className="err">{erro}</p>}
      {e && (
        <>
          {alertas.length > 0 && (
            <div className="grav-alertas" role="alert">
              {alertas.map((a) => (
                <div key={a.chave} className="grav-alerta">
                  <span>{a.msg}</span>
                  <Botao variant="ghost" size="sm" onClick={() => fazer(() => postar("/api/alerta", { chave: a.chave }))}>
                    Dispensar
                  </Botao>
                </div>
              ))}
            </div>
          )}

          <div className="box">
            <div className="box-head">
              <h3>
                Gravação {grav?.ativa && <span className="chip ok">{grav.pausada ? "pausada" : "gravando"}</span>}
                {grav?.ativa && (e.partesAgora ?? 0) > 1 && <span className="chip">parte {e.partesAgora}</span>}
              </h3>
            </div>
            {e.obs ? (
              <>
                <div className="grav-timer" aria-live="off">
                  {relogio(grav?.duracaoMs ?? 0)}
                </div>
                <div className="row">
                  {!grav?.ativa && (
                    <Botao variant="primary" onClick={() => fazer(() => postar("/api/gravacao", { acao: "iniciar" }))}>
                      Gravar
                    </Botao>
                  )}
                  {grav?.ativa && !grav.pausada && (
                    <Botao variant="secondary" onClick={() => fazer(() => postar("/api/gravacao", { acao: "pausar" }))}>
                      Pausar
                    </Botao>
                  )}
                  {grav?.ativa && grav.pausada && (
                    <Botao variant="secondary" onClick={() => fazer(() => postar("/api/gravacao", { acao: "retomar" }))}>
                      Retomar
                    </Botao>
                  )}
                  {grav?.ativa && (
                    <Botao variant="danger" onClick={() => fazer(() => postar("/api/gravacao", { acao: "parar" }))}>
                      Parar
                    </Botao>
                  )}
                </div>
                <p className="grav-cap">
                  {e.captura ? (
                    <>
                      Capturando: <b>{e.captura.titulo || e.captura.exe}</b> <span className="muted">({e.captura.exe})</span>
                    </>
                  ) : (
                    "Nenhuma janela capturada ainda: ponha a janela que quer gravar em foco e use o atalho de gravar (ou de trocar)."
                  )}
                </p>
                {e.atalhos && e.atalhos.length > 0 && (
                  <ul className="grav-keys" aria-label="Atalhos">
                    {e.atalhos.map((a) => (
                      <li key={a.nome}>
                        <kbd>{a.atalho.replace(/\+/g, " + ")}</kbd> {ATALHO[a.nome] ?? a.nome}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="muted">O OBS ainda não está conectado ao bot. Abra o OBS e ative o WebSocket (Ferramentas › Configurações do servidor WebSocket).</p>
            )}
          </div>

          {e.fatiar && <Fatiar f={e.fatiar} post={postar} agir={fazer} />}

          {(e.sessao?.ativa || verif) && (
            <div className="box">
              <div className="box-head">
                <h3>
                  Backup do Discord {e.sessao?.ativa && <span className="chip ok">gravando</span>}
                  {verif?.estado === "rodando" && <span className="chip">conferindo {verif.progresso}</span>}
                </h3>
              </div>
              {e.sessao?.ativa && (
                <>
                  <p className="muted grav-hint">O bot grava cada voz em WAV desde o início da gravação. Ao parar, ele confere o vídeo e o log: se estiver tudo certo, apaga o backup; se não, mantém.</p>
                  {e.sessao.extras && e.sessao.extras.length > 0 && (
                    <p className="grav-hint">
                      Só em arquivo WAV (não cabem nas faixas do OBS): <b>{e.sessao.extras.join(", ")}</b>.
                    </p>
                  )}
                  {(e.sessao.graves ?? 0) > 0 && <p className="err">{e.sessao.graves} ocorrência(s) registrada(s) nesta gravação: o backup será mantido.</p>}
                </>
              )}
              {verif?.estado === "ok" && <p className="grav-hint">Última gravação conferida: tudo certo. Backup {verif.backup}.</p>}
              {verif?.estado === "problemas" && (
                <>
                  <p className="err">
                    A conferência da última gravação achou {verif.total} problema(s). O backup foi mantido
                    {verif.pasta ? (
                      <>
                        {" "}
                        em <code>{verif.pasta}</code>
                      </>
                    ) : null}
                    .
                  </p>
                  <ul className="grav-keys">
                    {(verif.problemas ?? []).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </>
              )}
              {verif?.estado === "erro" && <p className="err">A conferência falhou ({verif.erro}). O backup foi mantido.</p>}
            </div>
          )}

          <div className="box">
            <div className="box-head">
              <h3>
                Áudio <span className="chip">{e.pessoas.length} no canal</span>
                {e.faixas && (
                  <span className={`chip${e.faixas.semLivre ? " warn" : ""}`}>
                    {e.faixas.livres.length} de {e.faixas.total} faixas livres
                  </span>
                )}
              </h3>
            </div>
            {e.faixas?.semLivre && (
              <p className="err">
                Todas as faixas do OBS estão em uso: quem chegar agora é gravado só em arquivo WAV (extra). Para ter mais faixas, libere uma no OBS ou use <code>vozesPorFaixa: 2</code>.
              </p>
            )}
            {e.pessoas.length === 0 && <p className="muted">Ninguém no canal de voz ainda. Quem entrar aparece aqui com o próprio volume.</p>}
            <div className="grav-list" ref={listaPessoas}>
              {e.pessoas.map((p) => {
                const db = volumes[p.id] ?? p.db ?? 0;
                return (
                  <div key={p.id} className={`job grav-pessoa${p.mudo ? " mudo" : ""}`}>
                    <div className="grow">
                      <b>{p.nome}</b>
                      <small>
                        {p.extra ? "só arquivo (extra)" : p.faixa ? `faixa ${p.faixa}${p.canal === "L" ? " esquerdo" : p.canal === "R" ? " direito" : ""}` : "só na mistura"}
                        {p.presente === false && " · fora (vaga reservada)"}
                      </small>
                      {p.estado === "ouvido" && <span className="chip ok">ouvido pelo OBS</span>}
                      {p.estado === "falando" && <span className="chip">falando…</span>}
                      {p.estado === "alerta" && <span className="chip bad">sem áudio no OBS</span>}
                      <span className="grav-vu" aria-hidden="true">
                        <i data-voz={p.id} />
                      </span>
                    </div>
                    <input type="range" min={-60} max={10} step={0.5} value={db} aria-label={`Volume de ${p.nome}`} disabled={!e.obs || p.db === null} onChange={(ev) => mudarVolume(p, Number(ev.target.value))} />
                    <span className="grav-db">
                      {db > 0 ? "+" : ""}
                      {db.toFixed(1)} dB
                    </span>
                    <Botao variant={p.mudo ? "primary" : "ghost"} size="sm" onClick={() => fazer(() => postar("/api/audio", { id: p.id, mudo: !p.mudo }))}>
                      {p.mudo ? "Mudo" : "Mutar"}
                    </Botao>
                  </div>
                );
              })}
            </div>
            <div className="grav-duck">
              <div className="row">
                <b>Ducking</b>
                <span className="muted grav-hint" style={{ margin: 0 }}>
                  {e.duck.fontes.length ? `abaixa: ${e.duck.fontes.join(", ")}` : "abaixa o áudio do desktop"} quando alguém fala
                </span>
                <span className="grow" />
                <label className="grav-opt on">
                  <input type="checkbox" checked={e.duck.ativo} onChange={(ev) => fazer(() => postar("/api/duck", { ativo: ev.target.checked }))} />
                  <span>{e.duck.ativo ? "Ligado" : "Desligado"}</span>
                </label>
              </div>
              {e.duck.ativo && (
                <div className="grav-duck-sl">
                  <label>
                    Começa em <b>{e.duck.threshold} dB</b>
                    <input
                      type="range"
                      min={-80}
                      max={-10}
                      step={1}
                      defaultValue={e.duck.threshold}
                      onPointerUp={(ev) => fazer(() => postar("/api/duck", { threshold: Number(ev.currentTarget.value) }))}
                      onKeyUp={(ev) => fazer(() => postar("/api/duck", { threshold: Number(ev.currentTarget.value) }))}
                      aria-label="Limiar do ducking em dB"
                    />
                  </label>
                  <label>
                    Intensidade <b>{e.duck.ratio}:1</b>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={1}
                      defaultValue={e.duck.ratio}
                      onPointerUp={(ev) => fazer(() => postar("/api/duck", { ratio: Number(ev.currentTarget.value) }))}
                      onKeyUp={(ev) => fazer(() => postar("/api/duck", { ratio: Number(ev.currentTarget.value) }))}
                      aria-label="Intensidade do ducking"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
          <Soundboard />
        </>
      )}
    </div>
  );
}
