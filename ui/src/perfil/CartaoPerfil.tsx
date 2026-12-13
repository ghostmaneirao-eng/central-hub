// Cartao de perfil (estilo Discord/Steam): banner, avatar com moldura, nome, @, recado e redes.
import { motion, useReducedMotion } from "motion/react";
import type { Perfil } from "../lib/perfil";
import { linkDaRede } from "../lib/perfil";
import { Avatar } from "./Avatar";

const REDES: { id: keyof Perfil["redes"]; rotulo: string }[] = [
  { id: "instagram", rotulo: "Instagram" },
  { id: "facebook", rotulo: "Facebook" },
  { id: "tiktok", rotulo: "TikTok" },
];

export function CartaoPerfil({ perfil, apps, compacto }: { perfil: Perfil; apps?: number; compacto?: boolean }) {
  const reduzir = useReducedMotion();
  const redes = REDES.filter((r) => perfil.redes[r.id].trim());
  return (
    <motion.div
      className={`pf-cartao${compacto ? " compacto" : ""}`}
      style={{ ["--pf-cor" as string]: perfil.cor }}
      layout={!reduzir}
      // inclina de leve seguindo o mouse (so desktop)
      onPointerMove={(e) => {
        if (reduzir) return;
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -6}deg`);
        e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
      }}
    >
      <div className="pf-banner">{perfil.banner ? <img src={perfil.banner} alt="" draggable={false} /> : <span className="pf-banner-vazio" />}</div>
      <div className="pf-corpo">
        <Avatar nome={perfil.nome || "?"} foto={perfil.foto} cor={perfil.cor} moldura={perfil.moldura} presenca={perfil.presenca} tamanho={compacto ? 72 : 88} className="pf-cartao-av" />
        <div className="pf-nomes">
          <b>{perfil.nome || "Seu nome"}</b>
          <span className="muted">@{perfil.usuario || "usuario"}</span>
        </div>
        {perfil.recado && <p className="pf-recado">{perfil.recado}</p>}
        {(apps !== undefined || redes.length > 0) && (
          <div className="pf-rodape">
            {apps !== undefined && <span className="pf-chip">{apps} apps na Central</span>}
            {redes.map((r) => (
              <a key={r.id} className="pf-chip pf-rede" href={linkDaRede(r.id, perfil.redes[r.id])} target="_blank" rel="noreferrer">
                {r.rotulo}
              </a>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
