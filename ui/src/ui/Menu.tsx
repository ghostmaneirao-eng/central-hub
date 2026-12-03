// Menu suspenso (`qj`): fecha ao clicar fora ou com Esc. Itens ou separador ("sep").
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE_PAGINA } from "../lib/movimento";

export type ItemMenu = { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean } | "sep";

export function Menu({ trigger, items }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; items: ItemMenu[] }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setAberto(false);
      }
    };
    document.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", fora);
      window.removeEventListener("keydown", esc, true);
    };
  }, [aberto]);

  return (
    <div className="menu-wrap" ref={ref}>
      {trigger({ open: aberto, toggle: () => setAberto((a) => !a) })}
      <AnimatePresence>
        {aberto && (
          <motion.div
            className="menu glass-overlay"
            role="menu"
            style={{ transformOrigin: "top right" }}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.25, ease: EASE_PAGINA } }}
            exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.15, ease: EASE_PAGINA } }}
          >
            {items.map((it, i) =>
              it === "sep" ? (
                <hr key={i} />
              ) : (
                <button
                  key={it.label}
                  role="menuitem"
                  className={it.danger ? "danger" : undefined}
                  disabled={it.disabled}
                  onClick={() => {
                    setAberto(false);
                    it.onClick();
                  }}
                >
                  {it.icon}
                  {it.label}
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
