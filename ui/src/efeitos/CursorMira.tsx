// Cursor de mira: quatro cantos que seguem o mouse por molas; sobre um alvo eles se abrem
// e enquadram o elemento. O motor fica em miraMotor.ts (o mesmo das paginas dos apps); aqui e so o embrulho
// React. Nao monta se o cursor completo da Central ja estiver na pagina (injetado pelo Tauri).
import { useEffect } from "react";
import { montarMira, type OpcoesMira } from "./miraMotor";

export type PropsCursor = OpcoesMira;

export function CursorMira(props: PropsCursor) {
  const chave = JSON.stringify(props);
  useEffect(() => {
    if ((window as Window & { __cursorCentral?: boolean }).__cursorCentral) return;
    const mq = matchMedia("(hover: hover) and (pointer: fine)");
    let desmontar: (() => void) | null = null;
    const ver = () => {
      if (mq.matches && !desmontar) desmontar = montarMira(JSON.parse(chave) as OpcoesMira);
      else if (!mq.matches && desmontar) {
        desmontar();
        desmontar = null;
      }
    };
    ver();
    mq.addEventListener("change", ver);
    return () => {
      mq.removeEventListener("change", ver);
      desmontar?.();
    };
  }, [chave]);
  return null;
}
