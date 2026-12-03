// Janela "Editar som" do soundboard (`nne`) com a onda e as alcas do trecho (`tne`).
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Lixo, Parar, Tocar, Xis } from "./IconesSom";

export interface Som {
  id: string;
  nome: string;
  emoji: string;
  inicio: number;
  fim: number | null;
  volumeDb: number;
  duracao: number;
  ganhoAuto?: number;
  favorito?: boolean;
  usos?: number;
}
export type Edicao = Pick<Som, "nome" | "emoji" | "inicio" | "fim" | "volumeDb">;

const EMOJIS = ["🔊", "📯", "🔔", "😂", "👏", "🎉", "💥", "😱", "🥁", "🎺", "🙏", "🤫", "😮", "👊", "🔥", "💀"];
const TRECHO_MIN = 0.05;
export const segundos = (s: number) => `${(Math.round(s * 100) / 100).toFixed(2).replace(".", ",")} s`;
const centesimo = (s: number) => Math.round(s * 100) / 100;

interface PropsOnda {
  picos: number[];
  duracao: number;
  inicio: number;
  fim: number | null;
  tocando: boolean;
  aoMudar: (m: Partial<Edicao>) => void;
  aoOuvir: () => void;
}

/** Onda do arquivo com as alcas de inicio e fim (arrastar ou setas; Shift = 0,5 s). */
function Onda({ picos, duracao, inicio, fim, tocando, aoMudar, aoOuvir }: PropsOnda) {
  const ref = useRef<HTMLDivElement>(null);
  const fimReal = fim ?? duracao;
  const pct = (s: number) => `${(s / duracao) * 100}%`;
  const mover = (qual: "inicio" | "fim", s: number) => {
    const v = centesimo(Math.min(Math.max(s, 0), duracao));
    if (qual === "inicio") aoMudar({ inicio: Math.min(v, fimReal - TRECHO_MIN) });
    else {
      const f = Math.max(v, inicio + TRECHO_MIN);
      aoMudar({ fim: f >= duracao - 0.02 ? null : f });
    }
  };
  const arrastar = (qual: "inicio" | "fim") => (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const mexer = (ev: globalThis.PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (r) mover(qual, ((ev.clientX - r.left) / r.width) * duracao);
    };
    const soltar = () => {
      el.removeEventListener("pointermove", mexer);
      el.removeEventListener("pointerup", soltar);
      el.removeEventListener("pointercancel", soltar);
    };
    el.addEventListener("pointermove", mexer);
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", soltar);
  };
  const teclar = (qual: "inicio" | "fim") => (e: KeyboardEvent) => {
    const atual = qual === "inicio" ? inicio : fimReal;
    const passo = e.shiftKey ? 0.5 : 0.05;
    const v =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? atual - passo
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? atual + passo
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? duracao
              : null;
    if (v !== null) {
      e.preventDefault();
      mover(qual, v);
    }
  };
  const n = picos.length || 1;
  const de = (inicio / duracao) * n;
  const ate = (fimReal / duracao) * n;

  return (
    <div className="sb2-onda-wrap">
      <button type="button" className="sb2-onda-play" onClick={aoOuvir} aria-label={tocando ? "Parar a prévia" : "Ouvir a prévia do trecho"}>
        {tocando ? <Parar /> : <Tocar />}
      </button>
      <div className="sb2-onda" ref={ref}>
        <svg viewBox={`0 0 ${n} 40`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {picos.map((p, i) => (
            <rect key={i} x={i + 0.2} y={20 - Math.max(0.6, p * 19)} width={0.6} height={Math.max(1.2, p * 38)} className={i >= de && i < ate ? "dentro" : "fora"} />
          ))}
        </svg>
        <div className="sb2-fora" style={{ left: 0, width: pct(inicio) }} />
        <div className="sb2-fora" style={{ left: pct(fimReal), right: 0 }} />
        {(["inicio", "fim"] as const).map((q) => (
          <div
            key={q}
            className={`sb2-alca ${q}`}
            style={{ left: pct(q === "inicio" ? inicio : fimReal) }}
            role="slider"
            tabIndex={0}
            aria-label={q === "inicio" ? "Início do trecho" : "Fim do trecho"}
            aria-valuemin={0}
            aria-valuemax={duracao}
            aria-valuenow={q === "inicio" ? inicio : fimReal}
            aria-valuetext={segundos(q === "inicio" ? inicio : fimReal)}
            onPointerDown={arrastar(q)}
            onKeyDown={teclar(q)}
          />
        ))}
      </div>
      <p className="sb2-tempo">
        {segundos(inicio)} → {segundos(fimReal)} · trecho de <b>{segundos(Math.max(0, fimReal - inicio))}</b> (arquivo: {segundos(duracao)})
      </p>
    </div>
  );
}

interface Props {
  som: Som;
  picos: number[];
  tocandoPrevia: boolean;
  salvando: boolean;
  erro: string;
  aoSalvar: (e: Edicao) => void;
  aoFechar: () => void;
  aoApagar: () => void;
  aoOuvir: (e: Edicao) => void;
}

export function EditarSom({ som, picos, tocandoPrevia, salvando, erro, aoSalvar, aoFechar, aoApagar, aoOuvir }: Props) {
  const [ed, setEd] = useState<Edicao>({ nome: som.nome, emoji: som.emoji, inicio: som.inicio, fim: som.fim, volumeDb: som.volumeDb });
  const [confirmar, setConfirmar] = useState(false);
  const janelaRef = useRef<HTMLDivElement>(null);
  const nomeRef = useRef<HTMLInputElement>(null);
  const idTitulo = useId();
  const idNome = useId();
  const idEmoji = useId();
  const idVolume = useId();
  const mudar = (m: Partial<Edicao>) => setEd((e) => ({ ...e, ...m }));
  const semNome = ed.nome.trim() === "";
  const db = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace(".", ",");
  const pctVolume = ((ed.volumeDb + 30) / 40) * 100;

  useEffect(() => {
    nomeRef.current?.focus();
    nomeRef.current?.select();
  }, []);

  // Esc fecha; Tab fica preso dentro da janela.
  const teclar = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      aoFechar();
      return;
    }
    if (e.key !== "Tab" || !janelaRef.current) return;
    const focaveis = [...janelaRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input, [tabindex='0']")].filter((el) => el.offsetParent !== null);
    if (!focaveis.length) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  };

  return (
    <div className="sb2-fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="sb2-janela" role="dialog" aria-modal="true" aria-labelledby={idTitulo} ref={janelaRef} onKeyDown={teclar}>
        <div className="sb2-jhead">
          <h3 id={idTitulo}>Editar som</h3>
          <button type="button" className="sb2-mini" onClick={aoFechar} aria-label="Fechar">
            <Xis />
          </button>
        </div>
        <span className="sb2-rotulo">Prévia</span>
        <Onda picos={picos} duracao={som.duracao} inicio={ed.inicio} fim={ed.fim} tocando={tocandoPrevia} aoMudar={mudar} aoOuvir={() => aoOuvir(ed)} />
        <div className="sb2-campos">
          <div className="sb2-campo grow">
            <label htmlFor={idNome} className="sb2-rotulo">
              Nome do som <span aria-hidden="true">*</span>
            </label>
            <input id={idNome} ref={nomeRef} className="sb2-input" value={ed.nome} maxLength={24} required aria-invalid={semNome} onChange={(e) => mudar({ nome: e.target.value })} />
          </div>
          <div className="sb2-campo sb2-campo-emoji">
            <label htmlFor={idEmoji} className="sb2-rotulo">
              Emoji relacionado
            </label>
            <input id={idEmoji} className="sb2-input sb2-input-emoji" value={ed.emoji} maxLength={12} placeholder="🔊" onChange={(e) => mudar({ emoji: e.target.value })} />
          </div>
        </div>
        <div className="sb2-emojis" role="group" aria-label="Emojis sugeridos">
          {EMOJIS.map((em) => (
            <button key={em} type="button" className={`sb2-pick${ed.emoji === em ? " on" : ""}`} aria-pressed={ed.emoji === em} aria-label={`Usar o emoji ${em}`} onClick={() => mudar({ emoji: em })}>
              {em}
            </button>
          ))}
        </div>
        <div className="sb2-campo">
          <label htmlFor={idVolume} className="sb2-rotulo">
            Volume do som{" "}
            <b>
              {ed.volumeDb > 0 ? "+" : ""}
              {db(ed.volumeDb)} dB
            </b>
          </label>
          <input
            id={idVolume}
            type="range"
            className="sb2-range"
            min={-30}
            max={10}
            step={0.5}
            value={ed.volumeDb}
            style={{ "--pct": `${pctVolume}%` } as CSSProperties}
            onChange={(e) => mudar({ volumeDb: Number(e.target.value) })}
          />
          <p className="sb2-dica">
            O app já nivela o volume sozinho (agora {(som.ganhoAuto ?? 0) > 0 ? "+" : ""}
            {db(som.ganhoAuto ?? 0)} dB) e nada passa de -12 dB de pico: este controle é só um ajuste fino. Ao salvar um trecho novo, o nível é recalculado.
          </p>
        </div>
        {erro && (
          <p className="sb2-aviso" role="alert">
            {erro}
          </p>
        )}
        <div className="sb2-jfoot">
          <button type="button" className="sb2-btn perigo" onClick={() => (confirmar ? aoApagar() : setConfirmar(true))}>
            <Lixo />
            {confirmar ? "Confirmar: apagar" : "Apagar"}
          </button>
          <span className="grow" />
          <button type="button" className="sb2-btn sec" onClick={aoFechar}>
            Deixa pra lá
          </button>
          <button type="button" className="sb2-btn prim" disabled={semNome || salvando} onClick={() => aoSalvar({ ...ed, nome: ed.nome.trim() })}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}
