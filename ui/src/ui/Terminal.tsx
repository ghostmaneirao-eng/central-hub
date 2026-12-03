// Saida de um processo em estilo terminal (`I4`): rola sozinho para o fim, a nao ser que a pessoa tenha
// subido para ler.
import { useEffect, useRef } from "react";
import type { Linha } from "../lib/useProcessos";

export function Terminal({ lines, prompt, hint, className = "" }: { lines: Linha[]; prompt: string; hint?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (el && noFim.current) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <div
      className={`term ${className}`}
      ref={ref}
      onScroll={() => {
        const el = ref.current;
        if (el) noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      }}
      role="log"
      aria-live="off"
      tabIndex={0}
    >
      {lines.map((l, i) => (
        <div key={i} className={`tl${l.err ? " err" : ""}`}>
          {l.line.startsWith("> ") ? prompt + l.line.slice(2) : l.line}
        </div>
      ))}
      {hint && lines.length === 0 && <div className="tl dim">{hint}</div>}
      <div className="tl">
        <span>{prompt}</span>
        <i className="cursor" />
      </div>
    </div>
  );
}
