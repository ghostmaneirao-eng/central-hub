// Atalhos da janela principal (saidos do App.tsx): Ctrl+K paleta, Ctrl+1..9 abre o app daquela posicao,
// F11 tela cheia, Esc volta um nivel (embutida -> folha -> app aberto).
import { useEffect, useRef } from "react";

type Acoes = {
  alternarPaleta: () => void;
  lista: () => { id: string }[] | undefined | null;
  abrirApp: (id: string) => void;
  alternarTelaCheia: () => void;
  voltar: () => void;
};

export function useAtalhos(acoes: Acoes) {
  const ref = useRef(acoes);
  ref.current = acoes;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const a = ref.current;
      // Fase 3: Ctrl+K abre a paleta; Ctrl+1..9 abre o app daquela posicao da grade.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        a.alternarPaleta();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        const p = a.lista()?.[Number(e.key) - 1];
        if (p) {
          e.preventDefault();
          a.abrirApp(p.id);
        }
        return;
      }
      if (e.key === "F11") {
        e.preventDefault();
        a.alternarTelaCheia();
        return;
      }
      if (e.key === "Escape" && !document.fullscreenElement) {
        a.voltar();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
}
