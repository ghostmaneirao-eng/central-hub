// Liga a classe `cursor-texto` no <html> quando o mouse esta sobre texto e nao sobre algo clicavel (`P4`).
import { useEffect } from "react";

const CLICAVEL = 'button, a[href], [role="tab"], [role="menuitem"], input, select, label, .sqr, .inst-pasta-campo';
const TEXTO = ".variable-proximity, p, h1, h2, h3, h4, li, small, .inst-sub, .inst-mut";

export function useCursorTexto() {
  useEffect(() => {
    const html = document.documentElement;
    const over = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      html.classList.toggle("cursor-texto", !!el?.closest?.(TEXTO) && !el.closest(CLICAVEL));
    };
    const sair = () => html.classList.remove("cursor-texto");
    window.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerleave", sair);
    return () => {
      window.removeEventListener("pointerover", over);
      document.removeEventListener("pointerleave", sair);
      html.classList.remove("cursor-texto");
    };
  }, []);
}
