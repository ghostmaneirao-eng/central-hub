// Sombras de rolagem (`$j`): devolve ref e classe `scroll-shadow` com `sh-top`/`sh-bottom` conforme ha
// conteudo escondido em cima/embaixo. O CSS desenha as sombras. Base para o fade do trilho.
import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

export function useSombraDeRolagem<T extends HTMLElement = HTMLDivElement>(...deps: DependencyList) {
  const ref = useRef<T>(null);
  const [s, setS] = useState({ top: false, bottom: false });
  const medir = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const top = el.scrollTop > 0;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setS((a) => (a.top === top && a.bottom === bottom ? a : { top, bottom }));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", medir, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      ro?.disconnect();
    };
  }, [medir]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(medir, deps);
  return { ref, className: `scroll-shadow${s.top ? " sh-top" : ""}${s.bottom ? " sh-bottom" : ""}` };
}
