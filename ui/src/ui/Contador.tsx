// Numero que conta ate o valor quando aparece na tela (`y0`, so o modo "count", o unico que a Central usa).
// Curva easeOut [0.33, 1, 0.68, 1]; casas decimais = as do maior entre `from` e `to`.
import { animate, useInView } from "motion/react";
import { useEffect, useRef } from "react";

const casas = (n: number) => {
  const s = n.toString();
  if (s.includes(".")) {
    const f = s.split(".")[1];
    if (parseInt(f) !== 0) return f.length;
  }
  return 0;
};

export function Contador({ to, from = 0, duration = 2, delay = 0, className = "" }: { to: number; from?: number; duration?: number; delay?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true, margin: "0px" });
  const atual = useRef(from);
  const d = Math.max(casas(from), casas(to));
  const fmt = (v: number) => {
    const s = Math.abs(v).toFixed(d);
    return (v < 0 && Number(s) !== 0 ? "-" : "") + s;
  };

  useEffect(() => {
    if (!visto) return;
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = fmt(to);
      atual.current = to;
      return;
    }
    const a = animate(atual.current, to, {
      duration: Math.max(0, duration),
      delay,
      ease: [0.33, 1, 0.68, 1],
      onUpdate: (v) => {
        atual.current = v;
        el.textContent = fmt(v);
      },
    });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visto, to]);

  return (
    <span className={className} ref={ref} style={{ fontVariantNumeric: "tabular-nums" }}>
      {fmt(from)}
    </span>
  );
}
