// Abas com a pilula que desliza entre elas (`O0`).
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { mola } from "../lib/movimento";

export interface Aba {
  key: string;
  label: ReactNode;
  live?: boolean;
  badge?: ReactNode;
}

export function Abas({ items, value, onChange, id }: { items: Aba[]; value: string; onChange: (k: string) => void; id: string }) {
  return (
    <div className="tabbar" role="tablist">
      {items.map((a) => (
        <button key={a.key} role="tab" aria-selected={value === a.key} className={value === a.key ? "tab on" : "tab"} onClick={() => onChange(a.key)}>
          {value === a.key && <motion.span layoutId={`${id}-pill`} className="pill-bg" transition={mola.interactive} />}
          <span className="tab-label">
            {a.live && <i className="dot" />}
            {a.label}
            {a.badge != null && <em>{a.badge}</em>}
          </span>
        </button>
      ))}
    </div>
  );
}
