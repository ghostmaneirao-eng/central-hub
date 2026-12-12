// Painel nativo do Gravador de Chamadas (Discord Faixas OBS): cabecalho compacto de status (Discord, OBS,
// bot), gravacao com timer liso e cartao da ultima gravacao, fatiar, backup, mapa das faixas, volume e mudo
// por pessoa, ducking e soundboard. Le o bot a cada 1 s.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { Desenho } from "../../ui/Icones";
import { bot, postar } from "./bot";
import { Fatiar } from "./Fatiar";
import { Gravacao } from "./Gravacao";
import { Pessoas } from "./Pessoas";
import { Soundboard } from "./Soundboard";
import type { EstadoBot } from "./tipos";
import "./gravacao.css";

type Escolhas = { discord: boolean; obs: boolean; bot: boolean; sozinho: boolean };

const CHAVE_ESCOLHAS = "gravacao.escolhas";
function lerEscolhas(): Escolhas {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE_ESCOLHAS) ?? "");
    return { discord: e.discord !== false, obs: e.obs !== false, bot: e.bot !== false, sozinho: e.sozinho === true };
  } catch {
    return { discord: true, obs: true, bot: true, sozinho: false };
  }
}

/** Tres bipes curtos quando chega um alerta novo. Um AudioContext so, reaproveitado. */
let ctxBipe: AudioContext | null = null;
function bipar() {
  try {
    ctxBipe ??= new AudioContext();
    const ctx = ctxBipe;
    void ctx.resume();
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
  } catch {
    /* sem audio */
  }
}

const ENTRAR = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const } };

export function PainelGravacao({ running, onStart, onStop }: { running: boolean; onStart: (args: string) => void; onStop: () => void }) {
  const [escolhas, setEscolhas] = useState(lerEscolhas);
  const [estado, setEstado] = useState<EstadoBot | "off" | null>(null);
  const [erro, setErro] = useState("");
  const [abrirOpcoes, setAbrirOpcoes] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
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
  const fazer = useCallback(
    async (f: () => Promise<unknown>) => {
      setErro("");
      try {
        await f();
        await ler();
      } catch (e) {
        setErro(String((e as Error).message));
      }
    },
    [ler],
  );

  // So liga sozinho ao abrir o painel se a pessoa pediu (antes abria Discord e OBS sem perguntar).
  const ligouSozinho = useRef(false);
  useEffect(() => {
    if (escolhas.sozinho && estado === "off" && !running && !ligouSozinho.current && !nada) {
      ligouSozinho.current = true;
      iniciar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, running]);

  const on = estado !== null && estado !== "off";
  const e = on ? estado : null;
  const alertas = e?.alertas ?? [];
  const vistos = useRef(new Set<string>());
  const chaveAlertas = alertas.map((a) => a.chave).join("|");
  useEffect(() => {
    const novos = alertas.filter((a) => !vistos.current.has(a.chave));
    vistos.current = new Set(alertas.map((a) => a.chave));
    if (novos.length) bipar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveAlertas]);

  const status = [
    { nome: "Discord", ok: !!e?.discord },
    { nome: "OBS", ok: !!e?.obs },
    { nome: "Bot", ok: on },
  ];
  const compacto = on && !abrirOpcoes;

  return (
    <div className="aew grav">
      <motion.div className={`box grav-topo${compacto ? " compacto" : ""}`} layout transition={{ type: "spring", stiffness: 380, damping: 36 }}>
        <div className="grav-status">
          {status.map((s) => (
            <span key={s.nome} className={`grav-luz${s.ok ? " ok" : ""}`}>
              <i aria-hidden="true" />
              {s.nome}
              <span className="sr-only">{s.ok ? " conectado" : " desligado"}</span>
            </span>
          ))}
          <span className="grow" />
          {on && (
            <Botao variant="ghost" size="sm" aria-expanded={abrirOpcoes} onClick={() => setAbrirOpcoes((v) => !v)}>
              {abrirOpcoes ? "Fechar" : "Iniciar…"}
            </Botao>
          )}
          {(running || on) && (
            <Botao variant="ghost" size="sm" className="grav-perigo" onClick={onStop} title="Desliga o bot de faixas. Discord e OBS continuam abertos.">
              Parar o bot
            </Botao>
          )}
        </div>
        <AnimatePresence initial={false}>
          {!compacto && (
            <motion.div key="opcoes" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} style={{ overflow: "hidden" }}>
              <div className="grav-choices" role="group" aria-label="O que abrir">
                {(
                  [
                    ["discord", "Discord", "discord"],
                    ["obs", "OBS Studio", "signal"],
                    ["bot", "Bot de faixas", "chat"],
                  ] as const
                ).map(([k, rot, ic]) => (
                  <label key={k} className={`grav-opt${escolhas[k] ? " on" : ""}`}>
                    <input type="checkbox" checked={escolhas[k]} onChange={(ev) => escolher(k, ev.target.checked)} />
                    <Desenho name={ic} size={16} />
                    <span>{rot}</span>
                  </label>
                ))}
              </div>
              <label className="grav-linha-opt">
                <input type="checkbox" checked={escolhas.sozinho} onChange={(ev) => escolher("sozinho", ev.target.checked)} />
                Ligar sozinho ao abrir este painel
              </label>
              <p className="muted grav-hint">Só abre o que estiver fechado. O bot espera o OBS ficar pronto antes de ligar.</p>
              <div className="row">
                <Botao variant="primary" disabled={nada || (running && escolhas.bot && !on)} onClick={iniciar}>
                  {running && escolhas.bot && !on ? "Bot ligando…" : "Iniciar"}
                </Botao>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {erro && (
          <motion.p key="erro" className="err" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {erro}
          </motion.p>
        )}
      </AnimatePresence>

      {e && (
        <>
          <div className="grav-alertas" role="alert">
            <AnimatePresence initial={false}>
              {alertas.slice(0, verTodos ? alertas.length : 1).map((a, i) => (
                <motion.div
                  key={a.chave}
                  layout
                  className="grav-alerta"
                  initial={{ opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                >
                  <span>{a.msg}</span>
                  {i === 0 && alertas.length > 1 && (
                    <Botao variant="ghost" size="sm" aria-expanded={verTodos} onClick={() => setVerTodos((v) => !v)}>
                      {verTodos ? "Menos" : `+${alertas.length - 1}`}
                    </Botao>
                  )}
                  <Botao variant="ghost" size="sm" onClick={() => fazer(() => postar("/api/alerta", { chave: a.chave }))}>
                    Dispensar
                  </Botao>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <motion.div {...ENTRAR}>
            <Gravacao e={e} agir={fazer} />
          </motion.div>

          {e.fatiar && <Fatiar f={e.fatiar} post={postar} agir={fazer} />}

          {e.sessao?.ativa && ((e.sessao.extras?.length ?? 0) > 0 || (e.sessao.graves ?? 0) > 0) && (
            <motion.p className="muted grav-hint grav-backup" {...ENTRAR}>
              {e.sessao.extras && e.sessao.extras.length > 0 && (
                <>
                  Só no backup em WAV (não cabem nas faixas do OBS): <b>{e.sessao.extras.join(", ")}</b>.{" "}
                </>
              )}
              {(e.sessao.graves ?? 0) > 0 && <span className="err-txt">{e.sessao.graves} ocorrência(s) nesta gravação: o backup será mantido.</span>}
            </motion.p>
          )}

          <motion.div {...ENTRAR}>
            <Pessoas e={e} agir={fazer} />
          </motion.div>
          <Soundboard />
        </>
      )}
    </div>
  );
}
