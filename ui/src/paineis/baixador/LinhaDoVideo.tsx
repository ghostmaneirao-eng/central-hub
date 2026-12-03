// Uma linha da lista do Download Media Tool (`zm`): miniatura com anel de progresso, titulo, botoes e barra.
// Pedido do usuario (2026-11-26): ao passar o mouse no video, abrem ao lado Baixar, Arquivar e Excluir; ao
// tirar o mouse, somem. Sai o "clique e baixe" com a seta (DeslizarParaConfirmar) e o deslizar para o lado.
// Pelo teclado os botoes aparecem com o foco (:focus-within); em tela de toque ficam sempre visiveis.
import { motion } from "motion/react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Desenho, Icone } from "../../ui/Icones";
import { DESENHO_DO_TIPO } from "./formato";

export type EstadoLinha = "novo" | "lendo" | "erro" | "fila" | "baixando" | "pronto" | "gone";

/** Mola sem quique: o progresso chega em saltos e a barra desliza de um ate o outro. */
const CONTINUO = { type: "spring", stiffness: 45, damping: 16, mass: 1 } as const;
const R = 20;
const VOLTA = 2 * Math.PI * R;

export interface PropsLinhaDoVideo {
  thumb?: string;
  cor: string;
  kind?: string;
  estado: EstadoLinha;
  pct?: number;
  titulo: string;
  linha: string;
  erro?: boolean;
  /** Botoes que ficam sempre visiveis (abrir pasta, tentar de novo...). */
  children?: ReactNode;
  /** Mostra "Baixar" no hover (itens novos). Resolve quando o download termina. */
  baixar?: () => Promise<unknown>;
  aoApagar?: () => void;
  aoArquivar?: () => void;
  cancelar?: () => void;
  /** Id do download desta linha (para a animacao de "foi para a pasta"). */
  marca?: string;
}

export function LinhaDoVideo({ thumb, cor, kind, estado, pct, titulo, linha, erro, children, baixar, aoApagar, aoArquivar, cancelar, marca }: PropsLinhaDoVideo) {
  const [pedindo, setPedindo] = useState(false);
  const emAndamento = pedindo || estado === "baixando" || estado === "fila";
  const podeBaixar = !!baixar && !emAndamento && (estado === "novo" || estado === "erro");

  async function clicarBaixar() {
    if (!baixar) return;
    setPedindo(true);
    try {
      await baixar();
    } catch {
      /* o erro aparece na propria linha */
    } finally {
      setPedindo(false);
    }
  }

  const temAcoes = podeBaixar || (emAndamento && !!cancelar) || (!!aoArquivar && !emAndamento) || !!aoApagar;

  return (
    <div className="vr-wrap" data-marca={marca}>
      <div className={`vrow ${emAndamento && estado === "novo" ? "baixando" : estado}`} style={{ "--pc": cor } as CSSProperties}>
        {thumb && <span className="vr-back" style={{ backgroundImage: `url("${thumb}")` }} aria-hidden="true" />}
        <div className="vr-thumb" style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined}>
          {!thumb && (
            <span className="ph">
              <Desenho name={estado === "lendo" ? "refresh" : (DESENHO_DO_TIPO[kind ?? "video"] ?? "monitor")} size={24} />
            </span>
          )}
          {emAndamento && (
            <svg className="vr-ring" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r={R} stroke="rgba(255,255,255,.22)" strokeWidth="4" fill="none" />
              <motion.circle
                cx="24"
                cy="24"
                r={R}
                stroke={cor}
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={VOLTA}
                initial={false}
                animate={{ strokeDashoffset: VOLTA * (1 - Math.max(0.04, (pct ?? 0) / 100)) }}
                transition={CONTINUO}
                transform="rotate(-90 24 24)"
              />
            </svg>
          )}
          {estado === "pronto" && (
            <motion.span className="okb" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
              {Icone.check}
            </motion.span>
          )}
        </div>
        <div className="vr-info">
          <strong title={titulo}>{titulo}</strong>
          <small className={erro ? "err-t" : ""} title={linha}>
            {linha}
          </small>
        </div>
        <div className="vr-act">{children}</div>
        {temAcoes && (
          <div className="vr-hover" role="group" aria-label={`Ações para ${titulo}`}>
            {podeBaixar && (
              <button className="vr-btn principal" onClick={clicarBaixar}>
                <Desenho name="down" size={16} stroke={2} />
                {estado === "erro" ? "Tentar de novo" : "Baixar"}
              </button>
            )}
            {emAndamento && cancelar && (
              <button className="vr-btn" onClick={cancelar}>
                <span aria-hidden="true">✕</span>
                Cancelar
              </button>
            )}
            {aoArquivar && !emAndamento && (
              <button className="vr-btn" onClick={aoArquivar}>
                <Desenho name="archive" size={16} stroke={1.8} />
                Arquivar
              </button>
            )}
            {aoApagar && (
              <button className="vr-btn perigo" onClick={aoApagar}>
                <Desenho name="trash" size={16} stroke={1.8} />
                Excluir
              </button>
            )}
          </div>
        )}
        {emAndamento && (
          <div className="vr-bar">
            <motion.span initial={false} animate={{ scaleX: (pct ?? 0) / 100 }} transition={CONTINUO} style={{ background: cor }} />
          </div>
        )}
      </div>
    </div>
  );
}
