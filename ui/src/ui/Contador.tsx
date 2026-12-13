// Numero que conta ate o valor quando aparece na tela. Desde 2026-12-12 usa o number-flow:
// os digitos rolam como odometro (cada casa anima sozinha), largura fixa (tabular-nums) e respeita o "reduzir movimento".
import NumberFlow from "@number-flow/react";
import { useInView } from "motion/react";
import { useRef } from "react";

const casas = (n: number) => {
  const f = n.toString().split(".")[1];
  return f && parseInt(f) !== 0 ? f.length : 0;
};

export function Contador({ to, from = 0, duration = 2, delay = 0, className = "" }: { to: number; from?: number; duration?: number; delay?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true, margin: "0px" });
  const d = Math.max(casas(from), casas(to));
  const ms = Math.max(0, duration) * 1000;
  return (
    <span className={className} ref={ref}>
      <NumberFlow
        value={visto ? to : from}
        format={{ minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }}
        locales="pt-BR"
        transformTiming={{ duration: ms, easing: "cubic-bezier(0.33, 1, 0.68, 1)" }}
        spinTiming={{ duration: ms, easing: "cubic-bezier(0.33, 1, 0.68, 1)", delay: delay * 1000 } as never}
        willChange
      />
    </span>
  );
}
