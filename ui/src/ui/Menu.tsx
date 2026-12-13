// Menu suspenso (`qj`). Desde 2026-12-12 o comportamento e do Radix Dropdown Menu: setas, Home/End, letra para pular,
// foco volta ao botao, clique fora e Esc. O visual e a animacao continuam os da Central (motion + .menu).
import * as DM from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { EASE_PAGINA } from "../lib/movimento";

export type ItemMenu = { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean } | "sep";

export function Menu({ trigger, items }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; items: ItemMenu[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <DM.Root open={aberto} onOpenChange={setAberto} modal={false}>
      <DM.Trigger asChild>
        <span className="menu-wrap">{trigger({ open: aberto, toggle: () => {} })}</span>
      </DM.Trigger>
      <AnimatePresence>
        {aberto && (
          <DM.Portal forceMount>
            <DM.Content asChild forceMount align="end" sideOffset={6} onEscapeKeyDown={(e) => e.stopPropagation()}>
              <motion.div
                className="menu glass-overlay"
                style={{ position: "relative", top: 0, right: 0, transformOrigin: "var(--radix-dropdown-menu-content-transform-origin)" }}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1, transition: { duration: 0.25, ease: EASE_PAGINA } }}
                exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.15, ease: EASE_PAGINA } }}
              >
                {items.map((it, i) =>
                  it === "sep" ? (
                    <DM.Separator key={i} />
                  ) : (
                    <DM.Item key={it.label} asChild disabled={it.disabled} onSelect={() => it.onClick()}>
                      <button className={it.danger ? "danger" : undefined}>
                        {it.icon}
                        {it.label}
                      </button>
                    </DM.Item>
                  ),
                )}
              </motion.div>
            </DM.Content>
          </DM.Portal>
        )}
      </AnimatePresence>
    </DM.Root>
  );
}
