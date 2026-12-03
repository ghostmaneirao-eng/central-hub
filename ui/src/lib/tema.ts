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

export function alternarTema() {
  const t: Tema = atual() === "light" ? "dark" : "light";
  const aplicar = () => {
    document.documentElement.dataset.theme = t;
    ouvintes.forEach((o) => o());
  };
  try {
    localStorage.setItem(CHAVE, t);
  } catch {}
  const doc = document as Document & { startViewTransition?: (f: () => void) => void };
  if (doc.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(aplicar);
  else aplicar();
}

export const useTema = () =>
  useSyncExternalStore((o) => {
    ouvintes.add(o);
    return () => ouvintes.delete(o);
  }, atual);
