// Folha com o log completo de um servidor (`aee`), com "Copiar log". Esc fecha.
import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Linha } from "../lib/useProcessos";
import { Botao } from "../ui/Botao";
import { Folha } from "../ui/Folha";
import { Terminal } from "../ui/Terminal";

interface Props {
  open: boolean;
  name: string;
  path: string;
  lines: Linha[];
  running: boolean;
  up: boolean;
  onClose: () => void;
}

export function LogDoServidor({ open, name, path, lines, running, up, onClose }: Props) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [open, onClose]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(lines.map((l) => l.line).join("\n"));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {}
  };
  const estado = running ? `Rodando pela Central · ${lines.length} linhas` : up ? "Ativo, mas iniciado fora da Central" : "Parado";
  const dica =
    up && !running
      ? "Este servidor foi iniciado fora da Central, então a saída dele não chega aqui. Pare-o e inicie pela Central para ver o log."
      : running
        ? "Aguardando a primeira linha…"
        : "Servidor parado. Inicie o app para ver o log.";

  return createPortal(
    <AnimatePresence>
      {open && (
        <Folha wide label={`Log de ${name}`} onClose={onClose}>
          <h2 className="sheet-title">Log · {name}</h2>
          <p className="muted small">{estado}</p>
          <Terminal className="tall" lines={lines} prompt={`${path}>`} hint={dica} />
          <div className="row end">
            <Botao variant="secondary" disabled={!lines.length} onClick={copiar}>
              {copiado ? "Copiado" : "Copiar log"}
            </Botao>
          </div>
        </Folha>
      )}
    </AnimatePresence>,
    document.body,
  );
}
