// fade nas pontas de uma area com rolagem, o mesmo da lista do Download Media Tool (`MASCARA_FADE`).
// Mantem `--al-fade-top`/`--al-fade-bottom` iguais ao quanto da pra rolar (ate `tamanho`), entao o fade
// so aparece do lado que tem conteudo escondido e cresce suave conforme rola.
import { useEffect, useRef, type DependencyList } from "react";
import { MASCARA_FADE } from "../ui/ListaAnimada";

export const ESTILO_FADE = { maskImage: MASCARA_FADE, WebkitMaskImage: MASCARA_FADE } as const;

export function useFadeDeRolagem<T extends HTMLElement = HTMLDivElement>(tamanho: number, ...deps: DependencyList) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let antes = "";
    const medir = () => {
      const cima = Math.min(tamanho, Math.max(0, el.scrollTop));
      const baixo = Math.min(tamanho, Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop));
      const agora = `${cima.toFixed(1)}|${baixo.toFixed(1)}`;
      if (agora === antes) return;
      antes = agora;
      el.style.setProperty("--al-fade-top", `${cima.toFixed(1)}px`);
      el.style.setProperty("--al-fade-bottom", `${baixo.toFixed(1)}px`);
    };
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tamanho, ...deps]);
  return ref;
}
