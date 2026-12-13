// Pecas de formulario do perfil, usadas no primeiro login e na folha Perfil.
import { useRef, useState, type ReactNode } from "react";
import { CORES, MOLDURAS, prepararImagem, type Perfil } from "../lib/perfil";
import { Avatar } from "./Avatar";

/** Area de soltar/escolher imagem. */
export function EscolherImagem({
  valor,
  onChange,
  largura,
  altura,
  formato,
  children,
}: {
  valor: string | null;
  onChange: (v: string | null) => void;
  largura: number;
  altura: number;
  formato: "redondo" | "banner";
  children?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState("");
  const [sobre, setSobre] = useState(false);
  const usar = async (f: File | undefined) => {
    if (!f) return;
    setErro("");
    try {
      onChange(await prepararImagem(f, largura, altura));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <div className="pf-img-campo">
      <button
        type="button"
        className={`pf-soltar pf-soltar-${formato}${sobre ? " sobre" : ""}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setSobre(true);
        }}
        onDragLeave={() => setSobre(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSobre(false);
          void usar(e.dataTransfer.files[0]);
        }}
      >
        {valor ? <img src={valor} alt="" draggable={false} /> : (children ?? <span>Clique ou solte uma imagem</span>)}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => void usar(e.target.files?.[0])} />
      <div className="pf-img-acoes">
        <span className="muted small">{erro || "PNG, JPG, WebP ou GIF animado"}</span>
        {valor && (
          <button type="button" className="pf-link" onClick={() => onChange(null)}>
            Remover
          </button>
        )}
      </div>
    </div>
  );
}

export function EscolherCor({ valor, onChange }: { valor: string; onChange: (c: string) => void }) {
  return (
    <div className="pf-cores" role="radiogroup" aria-label="Cor de destaque">
      {CORES.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={c === valor} aria-label={c} className={c === valor ? "on" : ""} style={{ background: c }} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

export function EscolherMoldura({ perfil, onChange }: { perfil: Perfil; onChange: (m: Perfil["moldura"]) => void }) {
  return (
    <div className="pf-molduras" role="radiogroup" aria-label="Moldura">
      {MOLDURAS.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={m.id === perfil.moldura} className={`pf-moldura-op${m.id === perfil.moldura ? " on" : ""}`} onClick={() => onChange(m.id)}>
          <Avatar nome={perfil.nome || "?"} foto={perfil.foto} cor={perfil.cor} moldura={m.id} tamanho={56} />
          <span>{m.rotulo}</span>
        </button>
      ))}
    </div>
  );
}
