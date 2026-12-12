// Dialogo de confirmacao do Otimizador: anima (escala + fade), fecha com Esc ou clique fora, prende o foco
// (Tab circula dentro) e devolve o foco para quem abriu.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { EASE_PAGINA } from "../../lib/movimento";
import { Botao } from "../../ui/Botao";

export function Confirmar({
  aberto,
  titulo,
  children,
  confirmar,
  onConfirmar,
  onCancelar,
}: {
  aberto: boolean;
  titulo: string;
  children?: ReactNode;
  confirmar: ReactNode;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const cancelar = useRef(onCancelar);
  cancelar.current = onCancelar; // quem chama passa uma funcao nova a cada render: o efeito nao pode depender dela
  useEffect(() => {
    if (!aberto) return;
    const antes = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => caixa.current?.querySelector<HTMLElement>("[data-cancelar]")?.focus(), 30);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        cancelar.current();
      } else if (e.key === "Tab" && caixa.current) {
        const f = [...caixa.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    window.addEventListener("keydown", tecla, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", tecla, true);
      antes?.focus?.();
    };
  }, [aberto]);

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div className="otz-veu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onMouseDown={(e) => e.target === e.currentTarget && onCancelar()}>
          <motion.div
            ref={caixa}
            className="otz-dialogo glass-overlay"
            role="alertdialog"
            aria-modal="true"
            aria-label={titulo}
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.28, ease: EASE_PAGINA } }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
          >
            <b>{titulo}</b>
            {children}
            <div className="otz-dialogo-acoes">
              <Botao variant="secondary" data-cancelar onClick={onCancelar}>
                Cancelar
              </Botao>
              <Botao variant="danger" onClick={onConfirmar}>
                {confirmar}
              </Botao>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
