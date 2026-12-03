// Linha que desliza para revelar acoes (`ste`), como no iOS: arraste com resistencia, gaveta de acoes,
// deslize ate o fim para a primeira acao (commit) e a linha recolhe. Teclado: setas, Enter, Delete.
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ME, type PointerEvent as PE, type KeyboardEvent as KE, type ReactNode } from "react";
import { HUGE, IconeHuge } from "../ui/IconesHuge";

const LIMIAR_ARRASTE = 10;
const VEL_RAPIDA = 110;
const ATRITO = 0.998;
const VEL_MAX = 1500;
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];
const MOLA = { type: "spring" as const, duration: 0.3, bounce: 0 };

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Elastico de borracha (para fora do curso) e seu inverso. */
const elastico = (d: number, dim: number, c: number) => (d * dim * c) / (dim + c * Math.abs(d));
const elasticoInv = (d: number, dim: number, c: number) => (d * dim) / (c * Math.max(1, dim - Math.abs(d)));
const projecao = (v: number) => ((v / 1000) * ATRITO) / (1 - ATRITO);
const velocidade = (h: [number, number][]) => {
  if (h.length < 2) return 0;
  const a = h[0];
  const b = h[h.length - 1];
  return ((b[1] - a[1]) / Math.max(1, b[0] - a[0])) * 1000;
};
const tintaSobre = (hex: string) => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? "#111111" : "#ffffff";
};

export interface AcaoDeslizante {
  id: string;
  label: string;
  icon?: ReactNode;
  color?: string;
  /** Ao tocar, recolhe a linha como o commit. */
  dismiss?: boolean;
  onSelect?: () => void;
}

export interface PropsLinhaDeslizante {
  children: ReactNode;
  actions?: AcaoDeslizante[];
  actionColor?: string;
  drawerColor?: string;
  rowColor?: string;
  textColor?: string;
  height?: number;
  radius?: number;
  actionWidth?: number;
  direction?: "left" | "right";
  snapBounce?: number;
  resistance?: number;
  collapseMs?: number;
  commitAt?: number;
  fullSwipe?: boolean;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  onAction?: (a: AcaoDeslizante) => void;
  onCommit?: (a: AcaoDeslizante) => void;
  closeOnAction?: boolean;
  haptic?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

export function LinhaDeslizante({
  children,
  actions = [{ id: "delete", label: "Delete" }],
  actionColor = "#e5484d",
  drawerColor = "#3f3f46",
  rowColor = "#27272a",
  textColor = "#f5f5f5",
  height = 64,
  radius = 16,
  actionWidth = 80,
  direction = "left",
  snapBounce = 0.2,
  resistance = 0.55,
  collapseMs = 200,
  commitAt = 0.6,
  fullSwipe = true,
  disabled = false,
  open,
  onOpenChange,
  onAction,
  onCommit,
  closeOnAction = true,
  haptic = true,
  label = "List item",
  className = "",
  style,
}: PropsLinhaDeslizante) {
  const id = useId();
  const reduzir = useReducedMotion();
  const lado = direction === "left" ? -1 : 1;
  const A = actionWidth;
  const n = actions.length;
  const gaveta = n * A;
  const resist = limitar(resistance, 0.05, 1);
  const principal = actions[0];
  const [abertoInterno, setAbertoInterno] = useState(false);
  const [fase, setFase] = useState<"idle" | "committing" | "collapsing">("idle");
  const [aviso, setAviso] = useState("");
  const aberto = open ?? abertoInterno;
  const raizRef = useRef<HTMLDivElement>(null);
  const superficieRef = useRef<HTMLDivElement>(null);
  const largura = useRef(360);
  const arraste = useRef<{ id: number; x0: number; y0: number; grab: number | null; moved: boolean; hist: [number, number][]; touch: boolean } | null>(null);
  const soltarJanela = useRef<(() => void) | null>(null);
  const maos = useRef({ move: (_: PointerEvent) => {}, up: (_: PointerEvent) => {} });
  const timer = useRef<number | undefined>(undefined);
  const destino = useRef<number | null>(null);

  const x = useMotionValue(0);
  const armado = useMotionValue(0);
  const recolhe = useMotionValue(0);
  const ponto = () => Math.max(commitAt * largura.current, gaveta + A / 2);
  const podeInteira = () => fullSwipe && n > 0 && ponto() <= largura.current;
  const desloc = useTransform(x, (v) => lado * v);
  const superficieT = useTransform(x, (v) => `translateX(${v}px)`);
  const trilhoT = useTransform(desloc, (v) => `translateX(${-lado * Math.max(0, gaveta - v)}px)`);
  const extra = useTransform([desloc, armado], ([v, a]: number[]) => a * Math.max(0, v - A));
  const blocoT = useTransform(extra, (v) => `translateX(${lado * v}px)`);
  const botaoT = useTransform([extra, recolhe], ([v, r]: number[]) => `translateX(${-lado * r * (v - (largura.current - A) / 2)}px)`);

  const comResistencia = (v: number) => {
    const w = largura.current;
    if (v < 0) return elastico(v, w, resist);
    if (v <= gaveta) return v;
    if (!podeInteira()) return gaveta + elastico(v - gaveta, w, resist);
    const p = ponto();
    const q = gaveta + (p - gaveta) / resist;
    return v <= q ? gaveta + resist * (v - gaveta) : p + elastico(v - q, w, resist);
  };
  const semResistencia = (v: number) => {
    const w = largura.current;
    if (v < 0) return elasticoInv(v, w, resist);
    if (v <= gaveta) return v;
    if (!podeInteira()) return gaveta + elasticoInv(v - gaveta, w, resist);
    const p = ponto();
    const q = gaveta + (p - gaveta) / resist;
    return v <= p ? gaveta + (v - gaveta) / resist : q + elasticoInv(v - p, w, resist);
  };

  useLayoutEffect(() => {
    const el = raizRef.current;
    if (!el) return;
    largura.current = el.offsetWidth || largura.current;
    const ro = new ResizeObserver((es) => {
      const w = es[0]?.contentRect.width;
      if (w) largura.current = w;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      soltarJanela.current?.();
    },
    [],
  );

  const mudarAberto = (o: boolean) => {
    if (o !== aberto) {
      setAbertoInterno(o);
      onOpenChange?.(o);
    }
  };
  const irPara = (alvo: number, v = 0) => {
    destino.current = alvo;
    if (reduzir) {
      animate(x, lado * alvo, { duration: 0.2, ease: EASE });
      return;
    }
    const rapido = Math.abs(v) >= VEL_RAPIDA;
    animate(x, lado * alvo, rapido ? { type: "spring", duration: 0.4, bounce: snapBounce, velocity: lado * limitar(v, -VEL_MAX, VEL_MAX) } : { ...MOLA, velocity: lado * v });
  };
  const armar = (on: boolean) => {
    if ((armado.get() === 1) === on) return;
    if (reduzir) armado.set(on ? 1 : 0);
    else animate(armado, on ? 1 : 0, MOLA);
    if (on && principal) {
      setAviso(`Release to ${principal.label}`);
      if (haptic && arraste.current?.touch) navigator.vibrate?.(8);
    }
  };
  const executar = (a: AcaoDeslizante, instantaneo: boolean, v = 0) => {
    const ehPrincipal = a === principal;
    setFase("committing");
    setAviso(a.label);
    mudarAberto(false);
    const recolher = () => {
      setFase("collapsing");
      timer.current = window.setTimeout(() => {
        onCommit?.(a);
        a.onSelect?.();
      }, collapseMs);
    };
    if (instantaneo || reduzir) {
      if (ehPrincipal) {
        armado.set(1);
        recolhe.set(1);
      }
      if (instantaneo) {
        x.set(lado * largura.current);
        recolher();
      } else animate(x, lado * largura.current, { duration: 0.2, ease: EASE }).then(recolher);
      return;
    }
    if (ehPrincipal) {
      if (armado.get() < 1) animate(armado, 1, MOLA);
      animate(recolhe, 1, MOLA);
    }
    animate(x, lado * largura.current, { ...MOLA, velocity: lado * v }).then(recolher);
  };

  // Controlado por fora (`open`).
  useEffect(() => {
    if (open === undefined || arraste.current || fase !== "idle") return;
    const alvo = aberto ? gaveta : 0;
    if (destino.current !== alvo && Math.abs(desloc.get() - alvo) > 0.5) irPara(alvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, gaveta]);

  const apertar = (e: PE<HTMLDivElement>) => {
    if (disabled || n === 0 || fase !== "idle" || arraste.current || e.button !== 0) return;
    if ((e.target as Element).closest?.('button, [role="slider"], input, a')) return;
    x.stop();
    destino.current = null;
    arraste.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, grab: null, moved: false, hist: [], touch: e.pointerType === "touch" };
    soltarJanela.current?.();
    const mover = (ev: PointerEvent) => ev.isTrusted && maos.current.move(ev);
    const soltar = (ev: PointerEvent) => ev.isTrusted && maos.current.up(ev);
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    soltarJanela.current = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
  };
  maos.current = {
    move: (e) => {
      const a = arraste.current;
      if (!a || a.id !== e.pointerId) return;
      if (a.grab === null) {
        const dx = e.clientX - a.x0;
        const dy = e.clientY - a.y0;
        if (Math.abs(dx) < LIMIAR_ARRASTE || Math.abs(dx) < Math.abs(dy)) return;
        a.grab = lado * (a.x0 + Math.sign(dx) * LIMIAR_ARRASTE) - semResistencia(desloc.get());
        a.moved = true;
        try {
          superficieRef.current?.setPointerCapture(e.pointerId);
        } catch {
          /* sem captura */
        }
        raizRef.current?.setAttribute("data-dragging", "");
      }
      const v = comResistencia(lado * e.clientX - a.grab);
      x.set(lado * v);
      a.hist.push([performance.now(), v]);
      if (a.hist.length > 4) a.hist.shift();
      armar(podeInteira() && v >= ponto());
    },
    up: (e) => {
      const a = arraste.current;
      if (!a || a.id !== e.pointerId) return;
      arraste.current = null;
      soltarJanela.current?.();
      soltarJanela.current = null;
      raizRef.current?.removeAttribute("data-dragging");
      try {
        superficieRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        /* sem captura */
      }
      const v = desloc.get();
      const vel = velocidade(a.hist);
      if (!a.moved) {
        if (aberto) {
          mudarAberto(false);
          irPara(0);
        }
        return;
      }
      if (principal && podeInteira() && v >= ponto()) {
        executar(principal, false, vel);
        return;
      }
      const alvo = Math.abs(vel) >= VEL_RAPIDA ? (vel > 0 ? gaveta : 0) : v + projecao(vel) > gaveta / 2 ? gaveta : 0;
      armar(false);
      mudarAberto(alvo === gaveta);
      irPara(alvo, vel);
    },
  };

  const tocar = (a: AcaoDeslizante, e: ME) => {
    if (fase !== "idle") return;
    onAction?.(a);
    if (a === principal || a.dismiss) {
      executar(a, e.detail === 0);
      return;
    }
    a.onSelect?.();
    if (closeOnAction) {
      mudarAberto(false);
      if (e.detail === 0) {
        destino.current = 0;
        x.set(0);
      } else irPara(0);
    }
  };
  const revelar = () => {
    destino.current = gaveta;
    x.set(lado * gaveta);
    mudarAberto(true);
    setAviso(`${n} actions revealed`);
  };
  const fechar = () => {
    destino.current = 0;
    x.set(0);
    mudarAberto(false);
  };
  const teclar = (e: KE) => {
    if (disabled || fase !== "idle" || n === 0) return;
    const abrir = lado < 0 ? "ArrowLeft" : "ArrowRight";
    const fecharK = lado < 0 ? "ArrowRight" : "ArrowLeft";
    const enter = e.key === "Enter" || e.key === " ";
    if (e.key === abrir || (enter && !aberto)) {
      e.preventDefault();
      revelar();
    } else if (e.key === fecharK || e.key === "Escape" || (enter && aberto)) {
      e.preventDefault();
      fechar();
    } else if ((e.key === "Delete" || e.key === "Backspace") && aberto && principal && podeInteira()) {
      e.preventDefault();
      executar(principal, true);
    }
  };
  const alternar = (e: ME) => {
    if (e.detail !== 0 || disabled || fase !== "idle" || n === 0) return;
    if (aberto) fechar();
    else revelar();
  };
  const trilhoId = `${id}-rail`;

  return (
    <div
      ref={raizRef}
      role="group"
      aria-label={label}
      className={`swipe-row${className ? ` ${className}` : ""}`}
      data-direction={direction}
      data-open={aberto ? "" : undefined}
      data-phase={fase}
      data-disabled={disabled ? "" : undefined}
      style={
        {
          "--sr-h": `${height}px`,
          "--sr-r": `${radius}px`,
          "--sr-a": `${A}px`,
          "--sr-row": rowColor,
          "--sr-text": textColor,
          "--sr-drawer": drawerColor,
          "--sr-on-drawer": tintaSobre(drawerColor),
          "--sr-action": actionColor,
          "--sr-on-action": tintaSobre(actionColor),
          "--sr-collapse": `${collapseMs}ms`,
          ...style,
        } as CSSProperties
      }
    >
      <div className="swipe-row__clip">
        <motion.div id={trilhoId} className="swipe-row__rail" style={{ transform: trilhoT }} inert={!aberto || undefined} aria-hidden={!aberto}>
          {actions.slice(1).map((a, i) => {
            const cor = a.color ?? drawerColor;
            const pos = (i + 1) * A;
            return (
              <button
                key={a.id}
                type="button"
                className="swipe-row__action"
                onClick={(e) => tocar(a, e)}
                style={lado < 0 ? { right: pos, background: cor, color: tintaSobre(cor) } : { left: pos, background: cor, color: tintaSobre(cor) }}
              >
                <span className="swipe-row__glyph">
                  {a.icon ? <span className="swipe-row__icon">{a.icon}</span> : null}
                  <span>{a.label}</span>
                </span>
              </button>
            );
          })}
          {principal ? (
            <motion.div className="swipe-row__block" style={{ transform: blocoT }}>
              <motion.button type="button" className="swipe-row__action swipe-row__action--commit" style={{ transform: botaoT }} onClick={(e) => tocar(principal, e)}>
                <span className="swipe-row__glyph">
                  <span className="swipe-row__icon">{principal.icon ?? <IconeHuge icon={HUGE.lixo} size={20} strokeWidth={2} />}</span>
                  <span>{principal.label}</span>
                </span>
              </motion.button>
            </motion.div>
          ) : null}
        </motion.div>
        <motion.div ref={superficieRef} className="swipe-row__surface" style={{ transform: superficieT }} onPointerDown={apertar}>
          {children}
          <button
            type="button"
            className="swipe-row__toggle"
            tabIndex={disabled ? -1 : 0}
            aria-expanded={aberto}
            aria-controls={trilhoId}
            aria-keyshortcuts={lado < 0 ? "ArrowLeft" : "ArrowRight"}
            onKeyDown={teclar}
            onClick={alternar}
          >
            {n} {n === 1 ? "action" : "actions"}
          </button>
        </motion.div>
      </div>
      <span className="swipe-row__sr" aria-live="polite">
        {aviso}
      </span>
    </div>
  );
}
