// Avatar com moldura animada (aurora, pulso, orbita, neon) e bolinha de presenca.
import type { Moldura, Presenca } from "../lib/perfil";
import { iniciais } from "../lib/perfil";

interface Props {
  nome: string;
  foto: string | null;
  cor: string;
  moldura?: Moldura;
  presenca?: Presenca | null;
  tamanho?: number;
  className?: string;
}

export function Avatar({ nome, foto, cor, moldura = "nenhuma", presenca = null, tamanho = 40, className = "" }: Props) {
  return (
    <span
      className={`pf-av pf-mol-${moldura} ${className}`}
      style={{ width: tamanho, height: tamanho, ["--pf-cor" as string]: cor, fontSize: Math.round(tamanho * 0.38) }}
    >
      <span className="pf-av-anel" aria-hidden="true" />
      <span className="pf-av-img">{foto ? <img src={foto} alt="" draggable={false} /> : <span>{iniciais(nome)}</span>}</span>
      {presenca && presenca !== "invisivel" && <span className={`pf-pres pf-pres-${presenca}`} aria-label={presenca} />}
    </span>
  );
}
