import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Abas com ícone e pílula deslizante: o rótulo só aparece na aba ativa (menos texto). */
export function Tabs<T extends string>({ items, value, onChange, id = "tabs" }: {
  items: { key: T; label: string; icon?: ReactNode; badge?: number; live?: boolean }[]; value: T; onChange: (k: T) => void; id?: string;
}) {
  return (
    <div className="tabbar" role="tablist">
      {items.map((t) => {
        const on = value === t.key;
        return (
          <button key={t.key} role="tab" aria-selected={on} aria-label={t.label} title={t.label} className={on ? "tab on" : "tab"} onClick={() => onChange(t.key)}>
            {on && <motion.span layoutId={`${id}-pill`} className="pill-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="tab-label">
              {t.live ? <i className="dot live" /> : t.icon}
              <AnimatePresence initial={false}>
                {on && <motion.span key="l" className="tab-text" initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}>{t.label}</motion.span>}
              </AnimatePresence>
              {t.badge ? <motion.em key={t.badge} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 24 }}>{t.badge}</motion.em> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={on ? "switch on" : "switch"} onClick={() => onChange(!on)}>
      <motion.span className="knob" layout transition={{ type: "spring", stiffness: 520, damping: 34 }} />
    </button>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  const gid = options.map((x) => x.v).join("");
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.v)} className={o.v === value ? "on" : ""} onClick={() => onChange(o.v)}>
          {o.v === value && <motion.span layoutId={`seg-${gid}`} className="pill-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span>{o.l}</span>
        </button>
      ))}
    </div>
  );
}

/** Anel de progresso: o traço anima suave entre um valor e outro. */
export function Ring({ pct, paused, color }: { pct: number; paused: boolean; color: string }) {
  const r = 27, c = 2 * Math.PI * r;
  return (
    <svg className="ring" width="70" height="70" viewBox="0 0 70 70" aria-hidden="true">
      <circle cx="35" cy="35" r={r} stroke="rgba(255,255,255,.16)" strokeWidth="5" fill="none" />
      <motion.circle cx="35" cy="35" r={r} stroke={paused ? "var(--amber)" : color} strokeWidth="5" fill="none" strokeLinecap="round"
        strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - Math.max(0.03, pct / 100)) }} transition={{ duration: 0.5, ease: EASE }}
        transform="rotate(-90 35 35)" />
    </svg>
  );
}

/** Check que se desenha sozinho (success check, transitions.dev). */
export function CheckDraw({ size = 54, color = "var(--ok)" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <motion.circle cx="28" cy="28" r="25" stroke={color} strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: EASE }} />
      <motion.path d="M17 29l8 8 14-16" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease: EASE, delay: 0.3 }} />
    </svg>
  );
}
