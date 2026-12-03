// "Detalhes tecnicos" ligados ou nao (`lee`/`oee`, localStorage "central-avancado") e a traducao de
// erros para quem nao liga os detalhes (`B3`).
import { useSyncExternalStore } from "react";

const CHAVE = "central-avancado";
const ouvintes = new Set<() => void>();

const ler = () => {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
};

export function definirAvancado(v: boolean) {
  try {
    localStorage.setItem(CHAVE, v ? "1" : "0");
  } catch {}
  ouvintes.forEach((o) => o());
}

export const useAvancado = () =>
  useSyncExternalStore((o) => {
    ouvintes.add(o);
    return () => ouvintes.delete(o);
  }, ler);

/** Com detalhes tecnicos, o erro como veio; sem, uma frase que qualquer pessoa entende. */
export function explicarErro(erro: string, avancado: boolean) {
  if (avancado) return erro;
  const e = erro.toLowerCase();
  if (/reconhecido|not recognized|enoent|cannot find/.test(e)) return "Falta um programa que este app precisa. Reinstale o app: a Central traz tudo sozinha.";
  if (/eaddrinuse|already in use|porta .*ocupada|port .*in use/.test(e)) return "Este app já está aberto em outro lugar. Feche-o e tente de novo.";
  if (/não iniciou|nao iniciou|did not start|timeout|demorou/.test(e)) return "O app demorou para abrir. Tente de novo; se continuar, reinstale o app.";
  return "Não consegui abrir este app. Tente de novo.";
}
