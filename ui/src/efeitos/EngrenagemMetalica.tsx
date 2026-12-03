// Engrenagem do cabecalho em metal liquido (`S_` + `gW`): a engrenagem da marca vira um PNG 256x256
// (uma vez so, guardado) e e pintada pela PinturaMetalica.
import { useEffect, useState } from "react";
import { useTema } from "../lib/tema";
import { ENGRENAGEM } from "../ui/Icones";
import { PinturaMetalica } from "./PinturaMetalica";

const SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24"><path d="${ENGRENAGEM}" fill="black" fill-rule="evenodd"/></svg>`);

let png: Promise<string> | null = null;
const engrenagemPng = () =>
  (png ??= new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 256;
        c.getContext("2d")!.drawImage(img, 0, 0, 256, 256);
        ok(c.toDataURL("image/png"));
      } catch {
        ok(SVG);
      }
    };
    img.onerror = () => ok(SVG);
    img.src = SVG;
  }));

export function EngrenagemMetalica({ className = "" }: { className?: string }) {
  const claro = useTema() === "light";
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    engrenagemPng().then((s) => vivo && setSrc(s));
    return () => {
      vivo = false;
    };
  }, []);
  return (
    <span className={`metal-gear ${className}`.trim()} aria-hidden="true">
      {src && <PinturaMetalica imageSrc={src} scale={0.92} edgeBend={0.8} density={2} speed={0.7} mouseTilt={0.6} lightMode={claro} />}
    </span>
  );
}
