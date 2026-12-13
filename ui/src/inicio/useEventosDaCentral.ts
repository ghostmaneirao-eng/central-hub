// Eventos que chegam do Rust para a janela principal (saidos do App.tsx):
// - `novidades`: o que tem versao mais nova no GitHub;
// - `notch-abrir`: a barra do topo pediu para abrir um app;
// - `fechar-para-barra`: o X nativo (CloseRequested) pede a animacao de ir para a barra.
import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef, useState } from "react";

export function useEventosDaCentral(abrir: (id: string) => void, irParaBarra: () => void) {
  const [novidades, setNovidades] = useState<string[]>([]);
  const ref = useRef({ abrir, irParaBarra });
  ref.current = { abrir, irParaBarra };
  useEffect(() => {
    const fora = [
      listen<string[]>("novidades", ({ payload }) => setNovidades(payload)),
      listen<string>("notch-abrir", (e) => ref.current.abrir(e.payload)),
      listen("fechar-para-barra", () => ref.current.irParaBarra()),
    ];
    fora.forEach((p) => p.catch(() => {}));
    return () => fora.forEach((p) => p.then((f) => f()).catch(() => {}));
  }, []);
  return novidades;
}
