// Soltar arquivos na janela (saido do App.tsx): videos vao para quem recebe (legendas); o resto tenta instalar.
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useEffect, useState } from "react";
import { entregarVideos } from "../lib/soltarVideos";

export function useSoltarArquivos(instalar: (arquivos: string[]) => void) {
  const [soltando, setSoltando] = useState(false);
  // soltar pacote ou pasta na janela
  useEffect(() => {
    let vivo = true;
    let fora: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((e) => {
        const t = e.payload.type;
        if (t === "enter" || t === "over") setSoltando(true);
        else if (t === "leave") setSoltando(false);
        else if (t === "drop") {
          setSoltando(false);
          const resto = entregarVideos(e.payload.paths);
          if (resto.length) instalar(resto);
        }
      })
      .then((f) => {
        fora = f;
        if (!vivo) f();
      })
      .catch(() => {});
    return () => {
      vivo = false;
      fora?.();
    };
  }, [instalar]);
  return soltando;
}
