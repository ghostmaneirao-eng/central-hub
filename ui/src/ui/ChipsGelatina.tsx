// Grupo de opcoes em chips com efeito de gelatina (`Zj`): o ativo incha, os vizinhos sao empurrados e encolhem,
// cada um com mola propria e atraso em cascata. Teclado: setas, Home, End, Enter/Espaco.
import { animate, motionValue, motion, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";

export interface Opcao {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

interface Mv {
  x: MotionValue<number>;
  sx: MotionValue<number>;
  sy: MotionValue<number>;
}

const TAMANHOS = { sm: [28, 12, 12], md: [36, 13, 16], lg: [44, 14, 20] } as const;
const molaDe = (stiffness: number, mass: number, bounce: number) => ({
  type: "spring" as const,
  stiffness,
  damping: 2 * Math.sqrt(stiffness * mass) * (1 - bounce),
  mass,
});

const Chip = forwardRef<HTMLButtonElement, ComponentProps<typeof motion.button> & { mv: Mv }>(function Chip({ mv, children, ...p }, ref) {
  const transform = useTransform(() => `translateX(${mv.x.get()}px) scale(${mv.sx.get()}, ${mv.sy.get()})`);
  return (
    <motion.button ref={ref} style={{ transform }} {...p}>
      {children}
    </motion.button>
  );
});

interface Props {
  items: (Opcao | string)[];
  value?: string;
  defaultValue?: string;
  onChange?: (v: string, i: number) => void;
  chipColor?: string;
  activeColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: keyof typeof TAMANHOS;
  gap?: number;
  radius?: number;
  swell?: number;
  barge?: number;
  shrink?: number;
  jelly?: number;
  bounce?: number;
  stagger?: number;
  stiffness?: number;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function ChipsGelatina({
  items,
  value,
  defaultValue,
  onChange,
  chipColor = "#27272a",
  activeColor = "#f5f5f5",
  textColor = "#f5f5f5",
  activeTextColor = "#18181b",
  size = "md",
  gap = 8,
  radius = 18,
  swell = 0.2,
  barge = 6,
  shrink = 0.05,
  jelly = 1,
  bounce = 0.25,
  stagger = 22,
  stiffness = 580,
  disabled = false,
  ariaLabel = "Options",
  className = "",
}: Props) {
  const opcoes: Opcao[] = items.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const [interno, setInterno] = useState(() => defaultValue ?? opcoes[0]?.value);
  const atual = value ?? interno;
  const ativo = Math.max(0, opcoes.findIndex((o) => o.value === atual));
  const reduzir = useReducedMotion();
  const raiz = useRef<HTMLDivElement>(null);
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const larguras = useRef<number[]>([]);
  const mvs = useRef<Mv[]>([]);
  const ultimo = useRef(ativo);
  const cfg = useRef({ swell, barge, shrink, jelly, bounce, stagger, stiffness, reduzir, n: opcoes.length });
  cfg.current = { swell, barge, shrink, jelly, bounce, stagger, stiffness, reduzir, n: opcoes.length };
  const [altura, fonte, padX] = TAMANHOS[size] ?? TAMANHOS.md;
  const chave = opcoes.map((o) => o.value).join("|");

  const mv = (i: number) => (mvs.current[i] ??= { x: motionValue(0), sx: motionValue(1), sy: motionValue(1) });

  const mover = (alvo: number, instantaneo: boolean) => {
    const c = cfg.current;
    const rtl = raiz.current ? getComputedStyle(raiz.current).direction === "rtl" : false;
    const empurrao = ((larguras.current[alvo] ?? 0) * c.swell) / 2 + c.barge;
    for (let i = 0; i < c.n; i++) {
      const m = mv(i);
      const dist = Math.abs(i - alvo);
      const x = Math.sign(i - alvo) * (rtl ? -1 : 1) * empurrao;
      const escala = i === alvo ? 1 + c.swell : 1 - c.shrink;
      if (instantaneo || c.reduzir) {
        m.x.jump(x);
        m.sx.jump(escala);
        m.sy.jump(escala);
        continue;
      }
      const k = c.stiffness * (1 - 0.12 * Math.min(dist, 3));
      const atraso = m.x.isAnimating() || m.sx.isAnimating() || m.sy.isAnimating() ? 0 : (dist * c.stagger) / 1000;
      animate(m.x, x, { ...molaDe(k, 0.9, c.bounce), delay: atraso });
      const j = c.jelly;
      animate(m.sx, escala, { ...molaDe(k * (1 + 0.24 * j), 0.9 - 0.1 * j, Math.min(0.85, c.bounce + 0.3 * j)), delay: atraso });
      animate(m.sy, escala, { ...molaDe(k * (1 - 0.14 * j), 0.9 + 0.05 * j, c.bounce), delay: atraso + 0.05 * j });
    }
  };

  const medir = () => {
    const el = raiz.current;
    if (!el) return;
    larguras.current = chips.current.map((c) => c?.offsetWidth ?? 0);
    const alt = chips.current[0]?.offsetHeight ?? 0;
    const maior = Math.max(0, ...larguras.current);
    el.style.setProperty("--jr-pad-x", `${Math.ceil((maior * swell * 1.3) / 2 + barge) + 2}px`);
    el.style.setProperty("--jr-pad-y", `${Math.ceil((alt * swell) / 2) + 2}px`);
  };

  useLayoutEffect(() => {
    const refazer = () => {
      medir();
      mover(ultimo.current, true);
    };
    refazer();
    const ro = new ResizeObserver(refazer);
    if (raiz.current) ro.observe(raiz.current);
    document.fonts?.ready.then(refazer);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, size, gap, swell, barge, shrink]);

  useEffect(() => {
    if (ultimo.current !== ativo) {
      ultimo.current = ativo;
      mover(ativo, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo]);

  useEffect(
    () => () =>
      mvs.current.forEach((m) => {
        m.x.destroy();
        m.sx.destroy();
        m.sy.destroy();
      }),
    [],
  );

  const escolher = (i: number, instantaneo: boolean) => {
    if (disabled || i === ativo || !opcoes[i] || opcoes[i].disabled) return;
    ultimo.current = i;
    mover(i, instantaneo);
    if (value === undefined) setInterno(opcoes[i].value);
    onChange?.(opcoes[i].value, i);
  };
  const proximo = (de: number, passo: number) => {
    const n = opcoes.length;
    let i = de;
    for (let k = 0; k < n; k++) {
      i = (i + passo + n) % n;
      if (!opcoes[i].disabled) return i;
    }
    return de;
  };
  const tecla = (e: React.KeyboardEvent, i: number) => {
    let alvo: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") alvo = proximo(i, 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") alvo = proximo(i, -1);
    else if (e.key === "Home") alvo = proximo(-1, 1);
    else if (e.key === "End") alvo = proximo(opcoes.length, -1);
    else if (e.key === " " || e.key === "Enter") alvo = i;
    if (alvo !== null) {
      e.preventDefault();
      escolher(alvo, true);
      chips.current[alvo]?.focus();
    }
  };

  return (
    <div
      ref={raiz}
      role="radiogroup"
      aria-label={ariaLabel}
      data-disabled={disabled ? "" : undefined}
      className={`jelly-radio${className ? ` ${className}` : ""}`}
      style={
        {
          "--jr-chip": chipColor,
          "--jr-active": activeColor,
          "--jr-text": textColor,
          "--jr-active-text": activeTextColor,
          "--jr-gap": `${gap}px`,
          "--jr-radius": `${radius}px`,
          "--jr-h": `${altura}px`,
          "--jr-font": `${fonte}px`,
          "--jr-px": `${padX}px`,
        } as CSSProperties
      }
    >
      {opcoes.map((o, i) => (
        <Chip
          key={o.value}
          mv={mv(i)}
          ref={(el) => {
            chips.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === ativo}
          tabIndex={i === ativo ? 0 : -1}
          disabled={disabled || !!o.disabled}
          className="jelly-radio__chip"
          data-on={i === ativo ? "true" : "false"}
          onClick={(e) => escolher(i, e.detail === 0)}
          onKeyDown={(e) => tecla(e, i)}
        >
          <span className="jelly-radio__skin">
            {o.icon ? <span className="jelly-radio__icon">{o.icon}</span> : null}
            <span className="jelly-radio__label">{o.label}</span>
          </span>
        </Chip>
      ))}
    </div>
  );
}
