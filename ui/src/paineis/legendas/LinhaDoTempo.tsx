// Linha do tempo das palavras embaixo do video: cada palavra e um bloco do tamanho da fala.
// Arrastar o meio move a palavra; as bordas mudam o inicio e o fim (sem passar das vizinhas).
// Clicar no fundo leva o video para aquele ponto; a agulha acompanha o audio.
import { useEffect, useRef, useState } from "react";
import { moverTempo, type PalavraEditavel } from "./Correcao";

const JANELA = 8; // segundos visiveis
const MIN = 0.04;

interface Props {
  palavras: PalavraEditavel[];
  duracao: number;
  agora: () => number;
  pular: (t: number) => void;
  ativa: number;
  onChange: (p: PalavraEditavel[]) => void;
  /** Soltou o arrasto: hora de regerar sem esperar. */
  onSoltar: () => void;
}

type Arrasto = { i: number; modo: "mover" | "start" | "end"; x0: number; w0: PalavraEditavel; lista: PalavraEditavel[] };

export function LinhaDoTempo({ palavras, duracao, agora, pular, ativa, onChange, onSoltar }: Props) {
  const trilho = useRef<HTMLDivElement>(null);
  const agulha = useRef<HTMLDivElement>(null);
  const [inicio, setInicio] = useState(0);
  const arrasto = useRef<Arrasto | null>(null);
  const total = Math.max(duracao, palavras.at(-1)?.end ?? 0, 1);
  const janela = Math.min(JANELA, total);

  // agulha a cada quadro, sem re-render; a janela anda sozinha quando a agulha sai dela
  useEffect(() => {
    let raf = 0;
    let ini = inicio;
    let ultimo = agora();
    const laco = () => {
      const t = agora();
      // so segue o tempo quando ele anda (tocando ou pulo): rolar a mao com o video parado nao volta sozinho
      if (!arrasto.current && t !== ultimo && (t < ini || t > ini + janela * 0.9)) {
        ini = Math.max(0, Math.min(total - janela, t - janela * 0.15));
        setInicio(ini);
      }
      ultimo = t;
      if (agulha.current) agulha.current.style.transform = `translateX(${((t - ini) / janela) * (trilho.current?.clientWidth ?? 0)}px)`;
      raf = requestAnimationFrame(laco);
    };
    raf = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(raf);
  }, [agora, inicio, janela, total]);

  const pxPorSeg = () => (trilho.current?.clientWidth ?? 1) / janela;
  const tempoNoX = (clientX: number) => {
    const r = trilho.current!.getBoundingClientRect();
    return inicio + ((clientX - r.left) / r.width) * janela;
  };

  const comecar = (e: React.PointerEvent, i: number, modo: Arrasto["modo"]) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrasto.current = { i, modo, x0: e.clientX, w0: palavras[i], lista: palavras };
  };
  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const d = (e.clientX - a.x0) / pxPorSeg();
    if (a.modo === "mover") {
      const dur = a.w0.end - a.w0.start;
      const min = a.lista[a.i - 1]?.end ?? 0;
      const max = (a.lista[a.i + 1]?.start ?? total) - dur;
      const s = Math.round(Math.min(max, Math.max(min, a.w0.start + d)) * 1000) / 1000;
      onChange(a.lista.map((w, j) => (j === a.i ? { ...w, start: s, end: Math.round((s + dur) * 1000) / 1000 } : w)));
    } else onChange(moverTempo(a.lista, a.i, a.modo, (a.modo === "start" ? a.w0.start : a.w0.end) + d));
  };
  const soltar = () => {
    if (!arrasto.current) return;
    arrasto.current = null;
    onSoltar();
  };

  const teclado = (e: React.KeyboardEvent, i: number) => {
    const passo = e.shiftKey ? 0.1 : 0.02;
    const d = e.key === "ArrowLeft" ? -passo : e.key === "ArrowRight" ? passo : 0;
    if (!d) return;
    e.preventDefault();
    const w = palavras[i];
    const dur = w.end - w.start;
    const s = Math.max(palavras[i - 1]?.end ?? 0, Math.min((palavras[i + 1]?.start ?? total) - dur, w.start + d));
    onChange(palavras.map((p, j) => (j === i ? { ...p, start: Math.round(s * 1000) / 1000, end: Math.round((s + dur) * 1000) / 1000 } : p)));
    onSoltar();
  };

  const visiveis = palavras.map((w, i) => ({ w, i })).filter(({ w }) => w.end >= inicio && w.start <= inicio + janela);
  const marcas = Array.from({ length: Math.floor(janela) + 1 }, (_, k) => Math.ceil(inicio) + k).filter((s) => s <= inicio + janela);

  return (
    <div className="leg-linha" aria-label="Linha do tempo das palavras">
      <div className="leg-linha-regua" aria-hidden>
        {marcas.map((s) => (
          <span key={s} style={{ left: `${((s - inicio) / janela) * 100}%` }}>
            {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
          </span>
        ))}
      </div>
      <div
        ref={trilho}
        className="leg-linha-trilho"
        onPointerDown={(e) => pular(Math.max(0, tempoNoX(e.clientX)))}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        {visiveis.map(({ w, i }) => (
          <div
            key={i}
            role="slider"
            tabIndex={0}
            aria-label={`${w.word}: ${w.start.toFixed(2)} a ${w.end.toFixed(2)} s. Setas movem.`}
            aria-valuenow={w.start}
            className={`leg-bloco${i === ativa ? " on" : ""}${(w.emphasis ?? 0) >= 0.6 ? " enfase" : ""}`}
            style={{ left: `${((w.start - inicio) / janela) * 100}%`, width: `${Math.max(MIN, w.end - w.start) / janela * 100}%` }}
            onPointerDown={(e) => comecar(e, i, "mover")}
            onDoubleClick={() => pular(w.start)}
            onKeyDown={(e) => teclado(e, i)}
          >
            <i className="leg-bloco-borda e" onPointerDown={(e) => comecar(e, i, "start")} />
            <span>{w.word}</span>
            <i className="leg-bloco-borda d" onPointerDown={(e) => comecar(e, i, "end")} />
          </div>
        ))}
        <div ref={agulha} className="leg-agulha" aria-hidden />
      </div>
      <input
        className="leg-linha-rolar"
        type="range"
        min={0}
        max={Math.max(0, total - janela)}
        step={0.1}
        value={inicio}
        aria-label="Rolar a linha do tempo"
        onChange={(e) => setInicio(Number(e.target.value))}
      />
    </div>
  );
}
