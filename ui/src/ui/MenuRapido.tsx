// Menu rapido do cartao (fase 4, 2026-12-08): abre ao segurar o cartao ou com o botao direito, no ponto
// do toque, sempre dentro da janela. Esc ou clique fora fecha. Entrada curta, nasce do ponto do toque.
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mola } from "../lib/movimento";

export interface ItemMenu {
  rotulo: string;
  perigo?: boolean;
  acao: () => void;
}

export function MenuRapido({ x, y, titulo, itens, onFechar }: { x: number; y: number; titulo: string; itens: ItemMenu[]; onFechar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setPos({ left: Math.max(8, Math.min(x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, innerHeight - r.height - 8)) });
  }, [x, y]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onFechar();
      }
    };
    window.addEventListener("keydown", tecla, true);
    ref.current?.querySelector("button")?.focus();
    return () => window.removeEventListener("keydown", tecla, true);
  }, [onFechar]);

  return (
    <div className="menu-fundo" onPointerDown={(e) => e.target === e.currentTarget && onFechar()} onContextMenu={(e) => { e.preventDefault(); onFechar(); }}>
      <motion.div
        ref={ref}
        className="menu-rapido"
        role="menu"
        aria-label={`Ações de ${titulo}`}
        style={{ left: pos.left, top: pos.top, transformOrigin: "top left" }}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1, transition: mola.snappy }}
      >
        <div className="menu-titulo">{titulo}</div>
        {itens.map((i) => (
          <button
            key={i.rotulo}
            role="menuitem"
            className={i.perigo ? "perigo" : ""}
            onClick={() => {
              onFechar();
              i.acao();
            }}
          >
            {i.rotulo}
          </button>
        ))}
      </motion.div>
    </div>
  );
}
