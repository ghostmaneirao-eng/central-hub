// Entrada sem React dos Fios, para as paginas proprias dos apps (Compartilhar Tela, Controle Remoto).
// Empacotada pelo rolldown em `Apps/<app>/.../fios.js` (ferramentas/gerar-fios-apps.mjs). Mesmo motor da Central.
import { iniciarFios, normalizarFios, type OpcoesFios } from "./fiosMotor";

/** Padrao do fundo dos programas (igual ao FundoDoPrograma da Central). */
export const PADRAO_PROGRAMA: OpcoesFios = {
  color: "#ffffff",
  lineCount: 56,
  thickness: 0.5,
  softness: 1.3,
  amplitude: 1.3,
  distance: 0.4,
  waves: 1.05,
  speed: 0.35,
  split: 0.04,
  fray: 0.5,
  angle: 25,
  taper: 0.85,
  brightness: 1.3,
  fade: 0.4,
  opacity: 0.42,
  enableMouseInteraction: false,
};

/** Poe os fios dentro de `alvo` (ocupando ele todo). Devolve {atualizar, destruir}. */
export function montarFios(alvo: HTMLElement, opcoes: OpcoesFios = PADRAO_PROGRAMA) {
  const caixa = document.createElement("div");
  caixa.className = "threads-container";
  caixa.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  const tela = document.createElement("canvas");
  tela.className = "threads-canvas";
  tela.setAttribute("aria-hidden", "true");
  tela.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%";
  caixa.append(tela);
  alvo.append(caixa);
  let cfg = normalizarFios({ ...PADRAO_PROGRAMA, ...opcoes });
  const m = iniciarFios(caixa, tela, () => cfg);
  return {
    atualizar(o: OpcoesFios) {
      cfg = normalizarFios({ ...PADRAO_PROGRAMA, ...o });
      m?.redesenhar();
    },
    destruir() {
      m?.destruir();
      caixa.remove();
    },
  };
}
