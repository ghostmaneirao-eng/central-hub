// Checkbox com mola (`a1`): a caixa enche com mola, o check se desenha e o texto apaga riscado.
// Usado nas opcoes do fim do instalador (abrir agora, atalho, fixar na barra).
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { HUGE } from "../ui/IconesHuge";

const DURACAO_VISUAL = 0.2;
const RISCO_ATE = 0.84;
const CRESCE = 0.35;
const CAMINHO_CHECK = HUGE.check[0][1].d;
const ORIGEM: Record<string, string> = { left: "left center", center: "center", right: "right center", none: "left center" };
const um = (v: number) => Math.min(1, Math.max(0, v));
/** Converte "bounce" em amortecimento da mola. */
const amortecimento = (b: number) => (b <= 0 ? 1 : -Math.log(b) / Math.sqrt(Math.PI ** 2 + Math.log(b) ** 2));

/** Estado visual para o progresso p (0 = desmarcado, 1 = marcado; passa de 1 na mola). */
function visual(p: number, opacidadeFeito: number, atrasoRisco: number) {
  const i = um(p);
  return {
    fill: `scale(${Math.max(p, 0)})`,
    box: `scale(${1 + CRESCE * Math.max(0, p - 1)})`,
    tick: 1 - i,
    word: 1 - (1 - opacidadeFeito) * i,
    rule: `scaleX(${um((i - atrasoRisco) / (RISCO_ATE - atrasoRisco))})`,
  };
}

export interface PropsCheckMola {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  color?: string;
  fillColor?: string;
  checkColor?: string;
  boxSize?: number;
  boxRadius?: number;
  fontSize?: number;
  bounce?: number;
  strikeLag?: number;
  doneOpacity?: number;
  strike?: "left" | "center" | "right" | "none";
}

export function CheckMola({
  label,
  checked,
  onChange,
  disabled = false,
  color = "#ffffff",
  fillColor = "#ffffff",
  checkColor = "#0b0b0f",
  boxSize = 28,
  boxRadius = 9,
  fontSize = 18,
  bounce = 0.2,
  strikeLag = 0.12,
  doneOpacity = 0.42,
  strike = "left",
}: PropsCheckMola) {
  const reduzir = useReducedMotion();
  const p = useMotionValue(checked ? 1 : 0);
  const porMouse = useRef(false);
  const pularAnimacao = useRef(false);
  const botao = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const tick = useRef<SVGPathElement>(null);
  const palavra = useRef<HTMLSpanElement>(null);
  const risco = useRef<HTMLSpanElement>(null);

  const aplicar = (v: number) => {
    const s = visual(v, doneOpacity, strikeLag);
    if (fill.current) fill.current.style.transform = s.fill;
    if (caixa.current) caixa.current.style.transform = s.box;
    if (tick.current) tick.current.style.strokeDashoffset = String(s.tick);
    if (palavra.current) palavra.current.style.opacity = String(s.word);
    if (risco.current) risco.current.style.transform = s.rule;
  };
  useMotionValueEvent(p, "change", aplicar);
  useLayoutEffect(() => aplicar(p.get()));
  useEffect(() => {
    const alvo = checked ? 1 : 0;
    // Pelo teclado (sem mouse) ou com movimento reduzido, troca sem animar.
    if (reduzir || pularAnimacao.current) {
      pularAnimacao.current = false;
      p.jump(alvo);
      return;
    }
    if (p.get() === alvo && p.getVelocity() === 0) return;
    const a = animate(p, alvo, { type: "spring", visualDuration: DURACAO_VISUAL, bounce: 1 - amortecimento(bounce) });
    return () => a.stop();
  }, [checked, reduzir, bounce, p]);

  const soltarVisual = () => {
    if (botao.current) delete botao.current.dataset.pressed;
  };
  const apertar = (e: PointerEvent) => {
    if (e.button !== 0 || disabled) return;
    porMouse.current = true;
    if (!reduzir && botao.current) botao.current.dataset.pressed = "";
  };
  const cancelar = () => {
    porMouse.current = false;
    soltarVisual();
  };
  const s = visual(p.get(), doneOpacity, strikeLag);

  return (
    <button
      ref={botao}
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      className="spring-check"
      style={
        {
          "--sc-ink": color,
          "--sc-fill": fillColor,
          "--sc-check": checkColor,
          "--sc-box": `${boxSize}px`,
          "--sc-radius": `${boxRadius}px`,
          "--sc-font": `${fontSize}px`,
          "--sc-ring": `${boxSize >= 24 ? 2 : 1.5}px`,
          "--sc-gap": `${Math.min(16, Math.max(8, Math.round(boxSize * 0.43)))}px`,
          "--sc-row": `${Math.max(44, boxSize + 16)}px`,
          "--sc-rule": `${Math.max(1.5, Math.round(fontSize / 6) / 2)}px`,
          "--sc-origin": ORIGEM[strike] ?? ORIGEM.left,
        } as CSSProperties
      }
      onPointerDown={apertar}
      onPointerUp={soltarVisual}
      onPointerCancel={cancelar}
      onPointerLeave={cancelar}
      onClick={() => {
        if (disabled) return;
        pularAnimacao.current = !porMouse.current;
        porMouse.current = false;
        onChange(!checked);
      }}
    >
      <span className="spring-check__press">
        <span ref={caixa} className="spring-check__box" style={{ transform: s.box }}>
          <span className="spring-check__ring" aria-hidden="true" />
          <span ref={fill} className="spring-check__fill" style={{ transform: s.fill }} />
          <svg className="spring-check__tick" viewBox="0 0 24 24" aria-hidden="true">
            <path ref={tick} d={CAMINHO_CHECK} pathLength={1} strokeDasharray={1} style={{ strokeDashoffset: s.tick }} />
          </svg>
        </span>
      </span>
      <span className="spring-check__label">
        <span ref={palavra} className="spring-check__word" style={{ opacity: s.word }}>
          {label}
        </span>
        {strike !== "none" ? <span ref={risco} className="spring-check__rule" aria-hidden="true" style={{ transform: s.rule }} /> : null}
      </span>
    </button>
  );
}
