/** Uma copia da miniatura sai da linha e "entra" no botao da pasta quando o download termina. */
export function voarAte(origem: Element | null | undefined, destino: Element | null | undefined) {
  if (!origem || !destino || !("animate" in origem) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const de = origem.getBoundingClientRect();
  const ate = destino.getBoundingClientRect();
  if (!de.width || !ate.width) return; // painel escondido
  const copia = document.createElement("div");
  copia.className = "bx-voo";
  copia.setAttribute("aria-hidden", "true");
  copia.style.cssText = `left:${de.left}px;top:${de.top}px;width:${de.width}px;height:${de.height}px`;
  copia.style.backgroundImage = (origem as HTMLElement).style.backgroundImage;
  document.body.append(copia);
  const dx = ate.left + ate.width / 2 - (de.left + de.width / 2);
  const dy = ate.top + ate.height / 2 - (de.top + de.height / 2);
  copia.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 60}px) scale(.8)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.2 },
    ],
    { duration: 750, easing: "cubic-bezier(.45,.05,.35,1)" },
  ).onfinish = () => {
    copia.remove();
    destino.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 280, easing: "ease-out" });
  };
}
