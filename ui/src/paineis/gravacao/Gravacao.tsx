// Bloco da gravacao: timer que conta sozinho entre as leituras do bot, ponto vermelho pulsando,
// botoes que trocam com movimento e o cartao da ultima gravacao (conferencia + abrir pasta).
import { AnimatePresence, motion } from "motion/react";
import { Circle, FolderOpen, Pause, Play, Scissors } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { Icone } from "../../ui/Icones";
import { postar, relogio } from "./bot";
import type { EstadoBot } from "./tipos";

const MOLA = { type: "spring", stiffness: 420, damping: 32 } as const;
const ic = (I: typeof Play) => <I size={16} strokeWidth={1.8} aria-hidden="true" />;

/** Conta a duracao localmente a partir da ultima leitura: o relogio anda liso em vez de pular. */
function useDuracao(ativa: boolean, pausada: boolean, lidoMs: number) {
  const base = useRef({ ms: lidoMs, em: performance.now() });
  const [, tique] = useState(0);
  useEffect(() => {
    base.current = { ms: lidoMs, em: performance.now() };
  }, [lidoMs]);
  useEffect(() => {
    if (!ativa || pausada) return;
    const t = setInterval(() => tique((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [ativa, pausada]);
  if (!ativa) return 0;
  return pausada ? base.current.ms : base.current.ms + (performance.now() - base.current.em);
}

export function Gravacao({ e, agir }: { e: EstadoBot; agir: (f: () => Promise<unknown>) => Promise<void> }) {
  const g = e.gravacao ?? { ativa: false };
  const ms = useDuracao(!!g.ativa, !!g.pausada, g.duracaoMs ?? 0);
  const acao = (a: string) => agir(() => postar("/api/gravacao", { acao: a }));
  const estado = !g.ativa ? "parada" : g.pausada ? "pausada" : "gravando";
  const u = e.ultimaGravacao;
  const v = e.verificacao;

  return (
    <div className="box grav-rec" data-estado={estado}>
      {!e.obs ? (
        <p className="muted">O OBS ainda não está conectado ao bot. Abra o OBS e ative o WebSocket (Ferramentas › Configurações do servidor WebSocket).</p>
      ) : (
        <>
          <div className="grav-rec-linha">
            <div className="grav-relogio" aria-live="off">
              <span className="grav-ponto" aria-hidden="true" />
              <span className="grav-tempo">{relogio(ms)}</span>
              <span className="grav-rotulo">
                {estado === "parada" ? "pronto para gravar" : estado}
                {g.ativa && (e.partesAgora ?? 0) > 1 ? ` · parte ${e.partesAgora}` : ""}
                {g.ativa && e.sessao?.ativa ? " · backup das vozes ligado" : ""}
              </span>
            </div>
            <div className="grav-botoes">
              <AnimatePresence mode="popLayout" initial={false}>
                {!g.ativa && (
                  <motion.span key="gravar" layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={MOLA}>
                    <Botao variant="primary" onClick={() => acao("iniciar")}>
                      {ic(Circle)}Gravar
                    </Botao>
                  </motion.span>
                )}
                {g.ativa && e.fatiar?.ativo && !g.pausada && (
                  <motion.span key="cortar" layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={MOLA}>
                    <Botao variant="ghost" onClick={() => agir(() => postar("/api/fatiar/agora", {}))} title="Fecha esta parte e começa a próxima, sem parar de gravar">
                      {ic(Scissors)}Cortar agora
                    </Botao>
                  </motion.span>
                )}
                {g.ativa && (
                  <motion.span key={g.pausada ? "retomar" : "pausar"} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={MOLA}>
                    <Botao variant="secondary" onClick={() => acao(g.pausada ? "retomar" : "pausar")}>
                      {g.pausada ? ic(Play) : ic(Pause)}
                      {g.pausada ? "Retomar" : "Pausar"}
                    </Botao>
                  </motion.span>
                )}
                {g.ativa && (
                  <motion.span key="parar" layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={MOLA}>
                    <Botao variant="danger" onClick={() => acao("parar")}>
                      {Icone.stop}Parar
                    </Botao>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {!g.ativa && u && (
              <motion.div
                className="grav-ultima"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="grav-ultima-corpo">
                  <div className="grow">
                    <b>Última gravação · {relogio(u.duracaoS * 1000)}</b>
                    <small className="muted">
                      {u.partes > 1 ? `${u.partes} partes · ` : ""}
                      {v?.estado === "rodando" && `conferindo ${v.progresso ?? ""}`}
                      {v?.estado === "ok" && "conferida: tudo certo, backup apagado"}
                      {v?.estado === "problemas" && `${v.total} problema(s): backup mantido`}
                      {v?.estado === "erro" && "a conferência falhou: backup mantido"}
                    </small>
                  </div>
                  <Botao variant="secondary" size="sm" onClick={() => agir(() => postar("/api/abrir", { qual: "video" }))}>
                    {ic(FolderOpen)}Vídeo
                  </Botao>
                  {(v?.estado === "problemas" || v?.estado === "erro") && (
                    <Botao variant="secondary" size="sm" onClick={() => agir(() => postar("/api/abrir", { qual: "backup" }))}>
                      {ic(FolderOpen)}Backup
                    </Botao>
                  )}
                </div>
                {v?.estado === "problemas" && (
                  <ul className="grav-keys">
                    {(v.problemas ?? []).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
                {v?.estado === "erro" && <p className="err">{v.erro}</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
