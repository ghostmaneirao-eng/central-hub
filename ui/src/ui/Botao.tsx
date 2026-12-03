// Botao padrao (`yt`): variantes, tamanhos, carregando e "segure para confirmar" (prop `hold` em ms).
import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

type Props = Omit<HTMLMotionProps<"button">, "children"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: boolean;
  loading?: boolean;
  hold?: number;
  children?: ReactNode;
  "data-tip"?: string;
};

export const Botao = forwardRef<HTMLButtonElement, Props>(function Botao(
  { variant = "secondary", size = "md", icon, loading, hold, className, children, onClick, disabled, onPointerDown, onPointerUp, onPointerLeave, onKeyDown, onKeyUp, ...resto },
  ref,
) {
  const [segurando, setSegurando] = useState(false);
  const timer = useRef(0);
  const acao = useRef<(() => void) | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const comecar = (e: PointerEvent<HTMLButtonElement> | KeyboardEvent<HTMLButtonElement>) => {
    if (!hold || disabled || loading) return;
    setSegurando(true);
    acao.current = () => onClick?.(e as never);
    timer.current = window.setTimeout(() => {
      setSegurando(false);
      acao.current?.();
      acao.current = null;
    }, hold);
  };
  const cancelar = () => {
    clearTimeout(timer.current);
    acao.current = null;
    setSegurando(false);
  };

  const classe = ["btn", `btn-${variant}`, `btn-${size}`, icon ? "btn-icon" : "", loading ? "is-loading" : "", segurando ? "is-holding" : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <motion.button
      ref={ref}
      type="button"
      className={classe}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={hold ? ({ "--hold-ms": `${hold}ms` } as CSSProperties) : undefined}
      onClick={hold ? undefined : onClick}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        comecar(e);
      }}
      onPointerUp={(e) => {
        onPointerUp?.(e);
        cancelar();
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        cancelar();
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (hold && !e.repeat && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          comecar(e);
        }
      }}
      onKeyUp={(e) => {
        onKeyUp?.(e);
        if (hold && (e.key === "Enter" || e.key === " ")) cancelar();
      }}
      {...resto}
    >
      <span className="btn-label" aria-hidden={loading || undefined}>
        {segurando ? "Segure para confirmar" : children}
      </span>
      {loading && (
        <span className="btn-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
      {hold && <span className="btn-hold" aria-hidden="true" />}
    </motion.button>
  );
});
