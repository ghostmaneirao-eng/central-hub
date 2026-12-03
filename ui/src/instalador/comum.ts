// Partes comuns do instalador e do desinstalador.
import { useEffect } from "react";

/** As janelas do instalador usam o tema "inst" no <html> (fundo, fontes e tamanhos proprios). */
export function useClasseInst() {
  useEffect(() => {
    document.documentElement.classList.add("inst");
    return () => document.documentElement.classList.remove("inst");
  }, []);
}
