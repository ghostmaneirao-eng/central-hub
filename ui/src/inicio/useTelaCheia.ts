// Tela cheia e a pagina de outro app por cima da Central (saidos do App.tsx).
// "max" na embutida tambem poe a janela em tela cheia, e fechar a embutida desfaz so o que ela fez.
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useRef, useState } from "react";

export type Embutida = { url: string; title: string; max: boolean };

export function useTelaCheia() {
  const [embutida, setEmbutida] = useState<Embutida | null>(null);
  const [, setTelaCheia] = useState(false);
  const cheiaPelaEmbutida = useRef(false);
  // pagina de outro app por cima da Central; "max" tambem poe a janela em tela cheia
  const abrirEmbutida = useCallback(async (url: string, title: string, max: boolean) => {
    setEmbutida({ url, title, max });
    if (!max) return;
    try {
      const w = getCurrentWindow();
      if (!(await w.isFullscreen())) {
        await w.setFullscreen(true);
        setTelaCheia(true);
        cheiaPelaEmbutida.current = true;
      }
    } catch {}
  }, []);
  const fecharEmbutida = useCallback(async () => {
    setEmbutida(null);
    if (!cheiaPelaEmbutida.current) return;
    cheiaPelaEmbutida.current = false;
    try {
      await getCurrentWindow().setFullscreen(false);
      setTelaCheia(false);
    } catch {}
  }, []);

  const alternarTelaCheia = useCallback(async () => {
    try {
      const w = getCurrentWindow();
      const cheia = !(await w.isFullscreen());
      await w.setFullscreen(cheia);
      setTelaCheia(cheia);
    } catch {}
  }, []);

  return { embutida, abrirEmbutida, fecharEmbutida, alternarTelaCheia };
}
