// Transcritor, fase 5 (2026-12-08): corrigir a transcricao palavra a palavra (texto, enfase, tempo).
// Cada mudanca regera a legenda no servidor e a previa atualiza na hora.
import { tempoLongo } from "../aewhisper/servidor";

export interface PalavraEditavel {
  word: string;
  start: number;
  end: number;
  emphasis?: number;
}

const ENFASE = 0.6; // mesmo limite do servidor para pintar a palavra de destaque
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Ajusta o tempo sem deixar a palavra com duracao negativa nem passar das vizinhas. */
export function moverTempo(lista: PalavraEditavel[], i: number, campo: "start" | "end", valor: number): PalavraEditavel[] {
  const w = lista[i];
  const min = campo === "start" ? (lista[i - 1]?.end ?? 0) : w.start + 0.02;
  const max = campo === "start" ? w.end - 0.02 : (lista[i + 1]?.start ?? Infinity);
  const v = r3(Math.min(max, Math.max(min, valor)));
  return lista.map((p, j) => (j === i ? { ...p, [campo]: v } : p));
}

interface Props {
  palavras: PalavraEditavel[];
  onChange: (p: PalavraEditavel[]) => void;
  agora: () => number;
  pular: (t: number) => void;
  ativa: number;
}

export function Correcao({ palavras, onChange, agora, pular, ativa }: Props) {
  const trocar = (i: number, p: Partial<PalavraEditavel>) => onChange(palavras.map((w, j) => (j === i ? { ...w, ...p } : w)));
  return (
    <div className="leg-corr" aria-label="Corrigir palavras">
      <p className="leg-corr-dica">Clique no tempo para ir até a palavra. ★ marca destaque. ⇤ / ⇥ põem o início ou o fim no ponto atual do vídeo.</p>
      <ol>
        {palavras.map((w, i) => (
          <li key={i} className={i === ativa ? "on" : ""}>
            <button className="leg-corr-t" onClick={() => pular(w.start)} title="Ir para esta palavra">
              {tempoLongo(w.start)}
            </button>
            <input
              value={w.word}
              aria-label={`Palavra ${i + 1}`}
              onChange={(e) => trocar(i, { word: e.target.value })}
              onBlur={(e) => !e.target.value.trim() && onChange(palavras.filter((_, j) => j !== i))}
            />
            <button
              className={(w.emphasis ?? 0) >= ENFASE ? "leg-corr-b on" : "leg-corr-b"}
              aria-pressed={(w.emphasis ?? 0) >= ENFASE}
              title="Destaque"
              onClick={() => trocar(i, { emphasis: (w.emphasis ?? 0) >= ENFASE ? 0 : 1 })}
            >
              ★
            </button>
            <button className="leg-corr-b" title="Início no ponto atual" onClick={() => onChange(moverTempo(palavras, i, "start", agora()))}>
              ⇤
            </button>
            <button className="leg-corr-b" title="Fim no ponto atual" onClick={() => onChange(moverTempo(palavras, i, "end", agora()))}>
              ⇥
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
