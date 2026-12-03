// Carregamento de um app: o icone do app e o nome, parados. A animacao 3D (engrenagem orbitando) foi
// retirada a pedido do usuario (2026-11-26). Estilos em melhorias.css (.app-load*).
import type { CSSProperties } from "react";
import { IconeDoApp } from "../ui/Icones";
import { NomeAnimado } from "../ui/Tematizado";

interface Props {
  nome: string;
  texto?: string;
  glyph?: string;
  hue?: number;
}

export function EsqueletoApp({ nome, texto = "preparando", glyph = "🖥️", hue = 215 }: Props) {
  return (
    <div className="app-load" role="status" aria-live="polite" aria-label={`Carregando ${nome}`} style={{ "--app-load-h": hue } as CSSProperties}>
      <span className="app-load-icone" aria-hidden="true">
        <IconeDoApp glyph={glyph} size={40} stroke={1.4} />
      </span>
      <p className="app-load-txt">
        <b>
          <NomeAnimado texto={nome} />
        </b>
        <span className="mut">{texto}…</span>
      </p>
    </div>
  );
}
