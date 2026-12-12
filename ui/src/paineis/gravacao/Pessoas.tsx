// Audio por pessoa: mapa das faixas do OBS, lista com entrada/saida animadas, medidor de voz suave
// (sobe rapido, desce devagar, em requestAnimationFrame) e ducking com controles que mostram o valor na hora.
import { AnimatePresence, motion } from "motion/react";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { bot, postar } from "./bot";
import type { Duck, EstadoBot, Pessoa } from "./tipos";

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** Le os niveis a cada 120 ms e anima as barras a 60 fps: ataque rapido, queda lenta (como numa mesa). */
function useMedidores(ligado: boolean, lista: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!ligado) return;
    const alvo: Record<string, number> = {};
    const atual: Record<string, number> = {};
    let esperando = false;
    const ler = setInterval(async () => {
      if (esperando || document.hidden) return;
      esperando = true;
      try {
        Object.assign(alvo, await bot<Record<string, number>>("GET", "/api/niveis"));
      } catch {
        /* bot fora do ar: as barras caem sozinhas */
      } finally {
        esperando = false;
      }
    }, 120);
    let quadro = 0;
    const passo = () => {
      lista.current?.querySelectorAll<HTMLElement>("[data-voz]").forEach((el) => {
        const id = el.dataset.voz!;
        const a = Math.min(1, alvo[id] ?? 0);
        const c = atual[id] ?? 0;
        const n = a > c ? c + (a - c) * 0.6 : c * 0.9;
        atual[id] = n < 0.004 ? 0 : n;
        el.style.transform = `scaleX(${atual[id]})`;
      });
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      clearInterval(ler);
      cancelAnimationFrame(quadro);
    };
  }, [ligado, lista]);
}

function MapaFaixas({ e }: { e: EstadoBot }) {
  const mapa = e.faixas?.mapa;
  if (!mapa?.length) return null;
  return (
    <div className="grav-mapa" role="list" aria-label="Faixas do OBS">
      {mapa.map((v) => (
        <motion.div
          key={`${v.faixa}${v.canal}`}
          role="listitem"
          layout
          className={`grav-vaga${v.pessoa ? " ocupada" : ""}${v.pessoa && !v.pessoa.presente ? " reservada" : ""}`}
          title={v.pessoa ? `${v.pessoa.nome}${v.pessoa.presente ? "" : " (fora, vaga reservada)"}` : "livre"}
        >
          <small>
            faixa {v.faixa}
            {v.canal !== "M" && (v.canal === "L" ? " · esq." : " · dir.")}
          </small>
          <AnimatePresence mode="wait" initial={false}>
            <motion.b key={v.pessoa?.id ?? "livre"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
              {v.pessoa ? v.pessoa.nome : "livre"}
            </motion.b>
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
}

function Ducking({ d, agir }: { d: Duck; agir: (f: () => Promise<unknown>) => Promise<void> }) {
  // valor local enquanto arrasta; volta a seguir o bot quando ele confirma
  const [lim, setLim] = useState(d.threshold);
  const [rat, setRat] = useState(d.ratio);
  useEffect(() => setLim(d.threshold), [d.threshold]);
  useEffect(() => setRat(d.ratio), [d.ratio]);
  const mandar = (corpo: Partial<Duck>) => agir(() => postar("/api/duck", corpo));
  return (
    <div className="grav-duck">
      <div className="row">
        <b>Ducking</b>
        <span className="muted grav-hint" style={{ margin: 0 }}>
          {d.fontes.length ? `abaixa: ${d.fontes.join(", ")}` : "abaixa o áudio do desktop"} quando alguém fala
        </span>
        <span className="grow" />
        <label className={`grav-chave${d.ativo ? " on" : ""}`}>
          <input type="checkbox" role="switch" checked={d.ativo} onChange={(ev) => mandar({ ativo: ev.target.checked })} />
          <span className="grav-chave-trilho" aria-hidden="true">
            <i />
          </span>
          <span>{d.ativo ? "Ligado" : "Desligado"}</span>
        </label>
      </div>
      <AnimatePresence initial={false}>
        {d.ativo && (
          <motion.div className="grav-duck-sl" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>
            <label>
              Começa em <b>{lim} dB</b>
              <input type="range" min={-80} max={-10} step={1} value={lim} onChange={(ev) => setLim(Number(ev.target.value))} onPointerUp={() => mandar({ threshold: lim })} onKeyUp={() => mandar({ threshold: lim })} aria-label="Limiar do ducking em dB" />
            </label>
            <label>
              Intensidade <b>{rat}:1</b>
              <input type="range" min={1} max={20} step={1} value={rat} onChange={(ev) => setRat(Number(ev.target.value))} onPointerUp={() => mandar({ ratio: rat })} onKeyUp={() => mandar({ ratio: rat })} aria-label="Intensidade do ducking" />
            </label>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Pessoas({ e, agir }: { e: EstadoBot; agir: (f: () => Promise<unknown>) => Promise<void> }) {
  const lista = useRef<HTMLDivElement>(null);
  const [volumes, setVolumes] = useState<Record<string, number>>({});
  const timers = useRef<Record<string, number>>({});
  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);
  useMedidores(e.pessoas.length > 0, lista);

  /** Volume por pessoa: mostra na hora e manda ao bot 180 ms depois do ultimo movimento. */
  const mudarVolume = (p: Pessoa, db: number) => {
    setVolumes((v) => ({ ...v, [p.id]: db }));
    clearTimeout(timers.current[p.id]);
    timers.current[p.id] = window.setTimeout(() => {
      agir(() => postar("/api/audio", { id: p.id, db })).finally(() =>
        setVolumes((v) => {
          const n = { ...v };
          delete n[p.id];
          return n;
        }),
      );
    }, 180);
  };

  return (
    <div className="box">
      <div className="box-head">
        <h3>
          Áudio <span className="chip">{e.pessoas.length} no canal</span>
        </h3>
      </div>
      <MapaFaixas e={e} />
      {e.faixas?.semLivre && (
        <p className="err">
          Todas as faixas do OBS estão em uso: quem chegar agora é gravado só em arquivo WAV (extra). Para ter mais faixas, libere uma no OBS ou use <code>vozesPorFaixa: 2</code>.
        </p>
      )}
      {e.pessoas.length === 0 && <p className="muted">Ninguém no canal de voz ainda. Quem entrar aparece aqui com o próprio volume.</p>}
      <div className="grav-list" ref={lista}>
        <AnimatePresence initial={false}>
          {e.pessoas.map((p) => {
            const db = volumes[p.id] ?? p.db ?? 0;
            return (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: p.presente === false ? 0.55 : 1, x: 0 }}
                exit={{ opacity: 0, x: 12, transition: { duration: 0.18 } }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className={`grav-pessoa${p.mudo ? " mudo" : ""}${p.estado === "falando" || p.estado === "ouvido" ? " falando" : ""}${p.estado === "alerta" ? " alerta" : ""}`}
              >
                <span className="grav-avatar" aria-hidden="true">
                  {iniciais(p.nome)}
                </span>
                <div className="grav-pessoa-txt">
                  <b>{p.nome}</b>
                  <small>
                    {p.extra ? "só arquivo (extra)" : p.faixa ? `faixa ${p.faixa}${p.canal === "L" ? " · esq." : p.canal === "R" ? " · dir." : ""}` : "só na mistura"}
                    {p.presente === false && " · fora (vaga reservada)"}
                    {p.estado === "alerta" && " · sem áudio no OBS"}
                  </small>
                  <span className="grav-vu" aria-hidden="true">
                    <i data-voz={p.id} />
                  </span>
                </div>
                <input type="range" min={-60} max={10} step={0.5} value={db} aria-label={`Volume de ${p.nome}`} disabled={!e.obs || p.db === null} onChange={(ev) => mudarVolume(p, Number(ev.target.value))} />
                <span className="grav-db">
                  {db > 0 ? "+" : ""}
                  {db.toFixed(1)} dB
                </span>
                <Botao
                  variant={p.mudo ? "primary" : "ghost"}
                  size="sm"
                  aria-label={p.mudo ? `Tirar o mudo de ${p.nome}` : `Mutar ${p.nome}`}
                  aria-pressed={!!p.mudo}
                  title={p.mudo ? "Tirar o mudo" : "Mutar"}
                  onClick={() => agir(() => postar("/api/audio", { id: p.id, mudo: !p.mudo }))}
                >
                  {p.mudo ? <VolumeX size={16} strokeWidth={1.8} aria-hidden="true" /> : <Volume2 size={16} strokeWidth={1.8} aria-hidden="true" />}
                </Botao>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <Ducking d={e.duck} agir={agir} />
    </div>
  );
}
