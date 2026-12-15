// Tema claro/escuro (`Bj`, `jj`, `Il`). Guardado em localStorage "central.theme"; padrao escuro.
import { useSyncExternalStore } from "react";

const CHAVE = "central.theme";
const ouvintes = new Set<() => void>();
export type Tema = "light" | "dark";

const atual = (): Tema => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export function aplicarTemaSalvo() {
  let t: Tema = "dark";
  try {
    if (localStorage.getItem(CHAVE) === "light") t = "light";
  } catch {}
  document.documentElement.dataset.theme = t;
}

/**
 * Troca o tema. Com `origem` (o centro do botao clicado), o tema novo se abre num circulo que cresce
 * a partir dali ate cobrir a janela (estilo "animated theme toggler" do Magic UI).
 */
export function alternarTema(origem?: { x: number; y: number }) {
  const t: Tema = atual() === "light" ? "dark" : "light";
  const aplicar = () => {
    document.documentElement.dataset.theme = t;
    ouvintes.forEach((o) => o());
  };
  try {
    localStorage.setItem(CHAVE, t);
  } catch {}
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return aplicar();
  const raiz = document.documentElement;
  if (origem) raiz.classList.add("troca-circular");
  const vt = doc.startViewTransition(aplicar);
  if (!origem) return;
  const raio = Math.hypot(Math.max(origem.x, innerWidth - origem.x), Math.max(origem.y, innerHeight - origem.y));
  vt.ready
    .then(() =>
      raiz.animate(
        { clipPath: [`circle(0px at ${origem.x}px ${origem.y}px)`, `circle(${raio}px at ${origem.x}px ${origem.y}px)`] },
        { duration: 650, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
      ).finished,
    )
    .catch(() => {})
    .finally(() => raiz.classList.remove("troca-circular"));
}

export const useTema = () =>
  useSyncExternalStore((o) => {
    ouvintes.add(o);
    return () => ouvintes.delete(o);
  }, atual);
