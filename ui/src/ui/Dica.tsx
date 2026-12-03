// Dica flutuante unica para todo elemento com `data-tip` (`Xj`). 450 ms de espera na primeira; as seguintes sao imediatas.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NomeAnimado } from "./Tematizado";

interface Estado {
  text: string;
  /** nome de programa: surge letra por letra */
  letras: boolean;
  side: "right" | "bottom";
  x: number;
  y: number;
}

export function Dica() {
  const [dica, setDica] = useState<Estado | null>(null);

  useEffect(() => {
    let timer = 0;
    let aberta = false;
    let alvo: HTMLElement | null = null;
    const comDica = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>("[data-tip]") ?? null;
    const fechar = () => {
      clearTimeout(timer);
      aberta = false;
      alvo?.removeAttribute("aria-describedby");
      alvo = null;
      setDica(null);
    };
    const mostrar = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const side = el.dataset.tipSide === "right" ? "right" : "bottom";
      aberta = true;
      alvo = el;
      el.setAttribute("aria-describedby", "central-tip");
      setDica({
        text: el.dataset.tip ?? "",
        letras: el.dataset.tipLetras !== undefined,
        side,
        x: side === "right" ? r.right + 10 : r.left + r.width / 2,
        y: side === "right" ? r.top + r.height / 2 : r.bottom + 8,
      });
    };
    const over = (e: PointerEvent) => {
      const el = comDica(e.target);
      if (!el) return;
      clearTimeout(timer);
      if (aberta) mostrar(el);
      else timer = window.setTimeout(() => mostrar(el), 450);
    };
    const out = (e: PointerEvent) => {
      if (comDica(e.target) && !comDica(e.relatedTarget)) fechar();
    };
    const focoEntra = (e: FocusEvent) => {
      const el = comDica(e.target);
      if (el && el.matches(":focus-visible")) {
        clearTimeout(timer);
        mostrar(el);
      }
    };
    const focoSai = (e: FocusEvent) => {
      if (comDica(e.target)) fechar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && aberta) {
        e.stopImmediatePropagation();
        fechar();
      }
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("pointerdown", fechar);
    document.addEventListener("focusin", focoEntra);
    document.addEventListener("focusout", focoSai);
    window.addEventListener("keydown", tecla, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("pointerdown", fechar);
      document.removeEventListener("focusin", focoEntra);
      document.removeEventListener("focusout", focoSai);
      window.removeEventListener("keydown", tecla, true);
    };
  }, []);

  return createPortal(
    <AnimatePresence>
      {dica && (
        <motion.div
          key={dica.side}
          id="central-tip"
          className={`ttip glass-overlay ${dica.side}`}
          role="tooltip"
          style={{ left: dica.x, top: dica.y }}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1, transition: { duration: 0.15, ease: "easeOut" } }}
          exit={{ opacity: 0, transition: { duration: 0 } }}
        >
          {dica.letras ? <NomeAnimado key={dica.text} texto={dica.text} /> : dica.text}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
