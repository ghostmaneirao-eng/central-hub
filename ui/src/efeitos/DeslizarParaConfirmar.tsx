// "Deslize para confirmar" (`Qee`): capsula que se estica ate o fim, espera a promessa de onConfirm
// (girando) e mostra feito ou erro (com tremida). No Baixador e usado em modo clique ("clique e baixe").
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE, type KeyboardEvent as KE, type ReactNode } from "react";
import { HUGE, IconeHuge } from "../ui/IconesHuge";

const PAD = 4;
const ACHATAR = 0.08;
const ACHATAR_EM = 110;
const CRESCER_NO_HOVER = 1.03;
const MINIMO_GIRANDO_MS = 300;
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];
const TREMIDA = [0, -5, 5, -3, 3, -1, 0];

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Tinta legivel sobre uma cor (preto ou branco). */
const tintaSobre = (hex: string) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6), 16);
  if (Number.isNaN(n)) return "#ffffff";
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 >= 128 ? "#111111" : "#ffffff";
};

const velocidade = (h: [number, number][]) => {
  if (h.length < 2) return 0;
  const [t0, x0] = h[0];
  const [t1, x1] = h[h.length - 1];
  return ((x1 - x0) / Math.max(1, t1 - t0)) * 1000;
};

const temMouseFino = () => typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

const Girando = ({ size }: { size: number }) => (
  <svg className="slide-commit__spinner" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeOpacity="0.25" />
    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

type Fase = "idle" | "pending" | "done" | "error";

export interface PropsDeslizar {
  label?: ReactNode;
  doneLabel?: ReactNode;
  errorLabel?: ReactNode;
  onConfirm?: () => unknown;
  onDone?: () => void;
  onError?: (e: unknown) => void;
  trackColor?: string;
  handleColor?: string;
  successColor?: string;
  dangerColor?: string;
  width?: number;
  height?: number;
  radius?: number;
  speed?: number;
  returnBounce?: number;
  landingDip?: number;
  holdMs?: number;
  disabled?: boolean;
  icon?: ReactNode;
  clickMode?: boolean;
  pendingLabel?: ReactNode;
  className?: string;
}

export function DeslizarParaConfirmar({
  label = "Slide to pay",
  doneLabel = "Paid",
  errorLabel = "Payment failed",
  onConfirm,
  onDone,
  onError,
  trackColor = "#262626",
  handleColor = "#f5f5f5",
  successColor = "#22c55e",
  dangerColor = "#e5484d",
  width = 280,
  height = 56,
  radius = 28,
  speed = 50,
  returnBounce = 0.38,
  landingDip = 0.026,
  holdMs = 1500,
  disabled = false,
  icon,
  clickMode = false,
  pendingLabel,
  className = "",
}: PropsDeslizar) {
  const reduzir = useReducedMotion();
  const [fase, setFase] = useState<Fase>("idle");
  const [segurando, setSegurando] = useState(false);
  const [hover, setHover] = useState(false);
  const trilhoRef = useRef<HTMLDivElement>(null);
  const capsulaRef = useRef<HTMLDivElement>(null);
  const arraste = useRef<{ id: number; grab: number | null; moved: boolean; hist: [number, number][] } | null>(null);
  const timer = useRef(0);
  const timerVolta = useRef(0);
  const geracao = useRef(0);
  const soltarJanela = useRef<(() => void) | null>(null);
  const maos = useRef({ move: (_: PointerEvent) => {}, up: (_: { pointerId: number }) => {} });
  const ultimoPct = useRef(0);

  const pad = clickMode ? 0 : PAD;
  const alca = height - pad * 2;
  const interno = width - pad * 2;
  const curso = Math.max(1, interno - alca);
  const raio = limitar(radius, 0, height / 2);
  const raioAlca = Math.max(0, raio - pad);
  const rigidez = 260 + (limitar(speed, 0, 100) / 100) * 640;
  const massa = 0.9;
  const amort = 2 * Math.sqrt(rigidez * massa);
  const mola = { type: "spring" as const, stiffness: rigidez, damping: amort, mass: massa };
  const molaVolta = { ...mola, damping: amort * (1 - limitar(returnBounce, 0, 0.5)) };

  const x = useMotionValue(0);
  const cauda = useMotionValue(0);
  const setaVisivel = useMotionValue(1);
  const giro = useMotionValue(0);
  const escala = useMotionValue(1);
  const tremor = useMotionValue(0);
  const xl = useTransform(x, (v) => limitar(v, 0, curso));
  const borda = useTransform([xl, cauda], ([a, c]: number[]) => a + alca + limitar(c - a, 0, curso));
  const recorte = useTransform(borda, (b) => `inset(0 ${interno - b}px 0 0 round ${raioAlca}px)`);
  const conteudoX = useTransform([xl, borda, setaVisivel], ([a, b, s]: number[]) =>
    clickMode ? `translateX(${s * (a + alca / 2 - interno / 2)}px)` : `translateX(${(a + b) / 2 - interno / 2}px)`,
  );
  const cresce = hover && !segurando && fase === "idle" && !reduzir ? CRESCER_NO_HOVER : 1;
  const achatar = useTransform(x, (v) => {
    const k = 1 - Math.min(ACHATAR, Math.max(0, -v) / ACHATAR_EM);
    return `scale(${k * cresce}, ${cresce / k})`;
  });
  const origem = useTransform(xl, (v) => `${v}px 50%`);
  const rotuloOp = useTransform(xl, [0, curso * 0.55], [1, 0]);
  const setaOp = useTransform([xl, setaVisivel], ([a, s]: number[]) => s * limitar(1 - (a - curso * 0.55) / (curso * 0.4), 0, 1));
  const trilhoT = useTransform([tremor, escala], ([t, e]: number[]) => `translateX(${t}px) scale(${e})`);
  const nome = typeof label === "string" ? label : "Slide to confirm";

  useMotionValueEvent(xl, "change", (v) => {
    const pct = Math.round((v / curso) * 100);
    if (pct === ultimoPct.current || !capsulaRef.current) return;
    ultimoPct.current = pct;
    capsulaRef.current.setAttribute("aria-valuenow", String(pct));
    capsulaRef.current.setAttribute("aria-valuetext", `${nome}, ${pct}%`);
  });

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(timerVolta.current);
      soltarJanela.current?.();
      geracao.current += 1;
    },
    [],
  );

  const posX = (cx: number) => {
    const r = trilhoRef.current?.getBoundingClientRect();
    return r ? (cx - r.left) / (r.width / width || 1) : 0;
  };
  const voltar = (v: number) => {
    if (reduzir) animate(x, 0, { duration: 0.2, ease: EASE });
    else animate(x, 0, { ...molaVolta, velocity: Math.min(0, v) });
  };
  const ocioso = () => {
    setFase("idle");
    animate(setaVisivel, 1, { duration: 0.2, delay: 0.12 });
    if (reduzir) cauda.set(0);
    else animate(cauda, 0, { type: "spring", duration: 0.3, bounce: 0 });
  };
  const feito = (teclado: boolean) => {
    setFase("done");
    cauda.set(x.get());
    animate(giro, 0, { duration: 0.12 });
    if (reduzir) x.set(0);
    else {
      animate(x, 0, mola);
      if (!teclado && landingDip > 0) animate(escala, [1, 1 - landingDip, 1], { duration: 0.46, times: [0, 0.62, 1], ease: EASE, delay: 0.1 });
    }
    onDone?.();
    if (holdMs > 0) timer.current = window.setTimeout(ocioso, holdMs);
  };
  const falhou = (e: unknown) => {
    setFase("error");
    if (clickMode) animate(cauda, 0, { type: "spring", duration: 0.3, bounce: 0 });
    onError?.(e);
    animate(giro, 0, { duration: 0.12 });
    animate(setaVisivel, 1, { duration: 0.2, delay: 0.12 });
    if (reduzir) voltar(0);
    else {
      animate(tremor, TREMIDA, { duration: 0.45, ease: EASE });
      timerVolta.current = window.setTimeout(() => {
        if (!arraste.current) voltar(0);
      }, 300);
    }
    timer.current = window.setTimeout(() => setFase("idle"), Math.max(holdMs, 1500));
  };
  const confirmar = (teclado: boolean) => {
    clearTimeout(timer.current);
    const g = ++geracao.current;
    x.set(curso);
    let r: unknown;
    try {
      r = onConfirm?.();
    } catch (e) {
      falhou(e);
      return;
    }
    const p = r && typeof (r as Promise<unknown>).then === "function" ? (r as Promise<unknown>) : null;
    if (!p) {
      animate(setaVisivel, 0, { duration: 0.12 });
      feito(teclado);
      return;
    }
    setFase("pending");
    animate(setaVisivel, 0, { duration: 0.2 });
    animate(giro, 1, { duration: 0.2 });
    const t0 = performance.now();
    const depois = (f: () => void) =>
      setTimeout(() => {
        if (g === geracao.current) f();
      }, Math.max(0, MINIMO_GIRANDO_MS - (performance.now() - t0)));
    p.then(
      () => depois(() => feito(teclado)),
      (e) => depois(() => falhou(e)),
    );
  };

  const apertar = (e: PE<HTMLDivElement>) => {
    if (disabled || arraste.current || fase === "pending" || fase === "done" || e.button !== 0) return;
    if (clickMode) {
      x.stop();
      if (reduzir) {
        cauda.set(curso);
        confirmar(false);
      } else {
        animate(cauda, curso, { type: "spring", stiffness: 220, damping: 26 });
        animate(x, curso, mola).then(() => confirmar(false));
      }
      return;
    }
    x.stop();
    arraste.current = { id: e.pointerId, grab: null, moved: false, hist: [] };
    setSegurando(true);
    try {
      trilhoRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* sem captura */
    }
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
      soltarJanela.current = null;
    };
  };
  maos.current = {
    move: (e) => {
      const a = arraste.current;
      if (!a || a.id !== e.pointerId) return;
      const p = posX(e.clientX);
      if (a.grab === null) {
        a.grab = p - x.get();
        return;
      }
      const v = limitar(p - a.grab, 0, curso);
      if (Math.abs(v - x.get()) > 0.5) a.moved = true;
      a.hist.push([e.timeStamp, v]);
      if (a.hist.length > 4) a.hist.shift();
      x.set(v);
    },
    up: (e) => {
      const a = arraste.current;
      if (!a || a.id !== e.pointerId) return;
      arraste.current = null;
      soltarJanela.current?.();
      try {
        trilhoRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        /* sem captura */
      }
      setSegurando(false);
      if (x.get() >= curso) confirmar(false);
      else if (a.moved) voltar(velocidade(a.hist));
    },
  };

  const teclar = (e: KE<HTMLDivElement>) => {
    if (disabled || fase === "pending" || fase === "done") return;
    const passo = curso / 10;
    if (e.key === "End") {
      e.preventDefault();
      confirmar(true);
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      const v = Math.min(curso, x.get() + passo);
      x.set(v);
      if (v >= curso) confirmar(true);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      x.set(Math.max(0, x.get() - passo));
    } else if (e.key === "Home" || e.key === "Escape") {
      e.preventDefault();
      if (arraste.current) maos.current.up({ pointerId: arraste.current.id });
      else x.set(0);
    }
  };

  const fonte = limitar(Math.round(height * 0.25), 13, 17);
  const tamIcone = Math.round(alca * 0.42);
  const pronto = fase === "done";

  return (
    <div
      className={`slide-commit${className ? ` ${className}` : ""}`}
      data-phase={fase}
      data-click={clickMode ? "" : undefined}
      data-held={segurando ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      style={
        {
          width,
          height,
          "--sc-track": trackColor,
          "--sc-ink": handleColor,
          "--sc-ok": successColor,
          "--sc-no": dangerColor,
          "--sc-on-ink": tintaSobre(handleColor),
          "--sc-on-ok": tintaSobre(successColor),
          "--sc-on-no": tintaSobre(dangerColor),
          "--sc-radius": `${raio}px`,
          "--sc-grip-r": `${raioAlca}px`,
          "--sc-pad": `${pad}px`,
          "--sc-font": `${fonte}px`,
        } as CSSProperties
      }
    >
      <motion.div ref={trilhoRef} className="slide-commit__track" style={{ transform: trilhoT }} onPointerDown={apertar}>
        <motion.span className="slide-commit__label" style={{ opacity: rotuloOp }} aria-hidden="true">
          <span className="slide-commit__text slide-commit__text--plain">{label}</span>
          <span className="slide-commit__text slide-commit__text--error">{errorLabel}</span>
        </motion.span>
        <motion.div
          ref={capsulaRef}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={nome}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          aria-busy={fase === "pending" || undefined}
          aria-disabled={disabled || undefined}
          className="slide-commit__capsule"
          style={{ clipPath: recorte, transform: achatar, transformOrigin: origem }}
          onPointerEnter={(e) => e.pointerType === "mouse" && temMouseFino() && setHover(true)}
          onPointerLeave={() => setHover(false)}
          onKeyDown={teclar}
        >
          <motion.div className="slide-commit__content" style={{ transform: conteudoX }}>
            <motion.span className="slide-commit__arrow" style={{ opacity: setaOp }} aria-hidden="true">
              {icon ?? <IconeHuge icon={HUGE.seta} size={tamIcone} strokeWidth={2} />}
            </motion.span>
            <motion.span className="slide-commit__spin" style={{ opacity: giro }} aria-hidden="true">
              <Girando size={tamIcone} />
              {pendingLabel ? <span className="slide-commit__pending">{pendingLabel}</span> : null}
            </motion.span>
            <motion.span
              className="slide-commit__done"
              aria-hidden="true"
              initial={false}
              animate={{ opacity: pronto ? 1 : 0, scale: pronto || reduzir ? 1 : 0.95 }}
              transition={{ duration: 0.2, ease: EASE }}
            >
              <IconeHuge icon={HUGE.check} size={Math.round(alca * 0.38)} strokeWidth={2.5} />
              {doneLabel}
            </motion.span>
          </motion.div>
        </motion.div>
        <span className="slide-commit__sr" aria-live="polite">
          {fase === "pending" ? "Working" : fase === "done" ? doneLabel : fase === "error" ? errorLabel : ""}
        </span>
      </motion.div>
    </div>
  );
}
