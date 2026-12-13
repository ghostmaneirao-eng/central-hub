// Folha modal (`fa`): fundo escurecido + painel central, largo ou lateral.
// Desde 2026-12-12 o comportamento e do Radix Dialog: foco preso dentro, Esc fecha, foco volta ao botao que abriu,
// leitor de tela anuncia o titulo. Sem Portal, para o AnimatePresence de quem abre continuar animando a saida.
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "motion/react";
import { type ReactNode } from "react";
import { mola } from "../lib/movimento";
import { Icone } from "./Icones";

interface Props {
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  side?: boolean;
  lado?: boolean;
  label: string;
}

export function Folha({ children, onClose, wide, side, lado, label }: Props) {
  const reduzir = useReducedMotion();
  const fora = reduzir
    ? { opacity: 0, filter: "blur(4px)" }
    : side
      ? { opacity: 0, x: 56 }
      : { opacity: 0, y: 12, scale: 0.96, filter: "blur(4px)" };
  const dentro = reduzir ? { opacity: 1, filter: "blur(0px)" } : side ? { opacity: 1, x: 0 } : { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" };

  return (
    <Dialog.Root open onOpenChange={(a) => !a && onClose()} modal>
      <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <div className={`${side ? "sheet-wrap side" : "sheet-wrap"}${lado ? " com-lado" : ""}`}>
        <Dialog.Content asChild aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true }); }} onEscapeKeyDown={(e) => e.stopPropagation()}>
        <motion.div
          tabIndex={-1}
          className={`${side ? "sheet side" : wide ? "sheet wide" : "sheet"} glass-overlay`}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          initial={fora}
          animate={{ ...dentro, transition: reduzir ? { duration: 0.15 } : mola.heavy }}
          exit={{ ...fora, transition: reduzir ? { duration: 0.1 } : mola.snappy }}
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <button className="close" aria-label="Fechar" title="Fechar" onClick={onClose}>
            {Icone.x}
          </button>
          {children}
        </motion.div>
        </Dialog.Content>
      </div>
    </Dialog.Root>
  );
}
