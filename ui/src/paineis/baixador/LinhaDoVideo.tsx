// Uma linha da lista do Baixar Midia: miniatura com anel de progresso, titulo, botoes e barra.
// Pedido do usuario (2026-11-26): ao passar o mouse no video, abrem ao lado Baixar, Arquivar e Excluir.
// Pedido (2026-12-10): o Baixar abre uma arvore de opcoes flutuantes (melhor qualidade primeiro); enquanto o
// link e lido a linha tem um brilho correndo (skeleton) e um link que acabou de chegar brilha uma vez.
// Pelo teclado os botoes aparecem com o foco (:focus-within); em tela de toque ficam sempre visiveis.
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { mola } from "../../lib/movimento";
import { Desenho, Icone } from "../../ui/Icones";
import { DESENHO_DO_TIPO } from "./formato";
import type { Formato } from "./loja";

export type EstadoLinha = "novo" | "lendo" | "erro" | "fila" | "baixando" | "pronto" | "gone";

/** Mola sem quique: o progresso chega em saltos e a barra desliza de um ate o outro. */
const CONTINUO = { type: "spring", stiffness: 45, damping: 16, mass: 1 } as const;
const R = 20;
const VOLTA = 2 * Math.PI * R;

export interface OpcaoDeFormato {
  formato: Formato;
  rotulo: string;
  dica: string;
}

/** Opcoes da arvore do Baixar para cada tipo de link. Uma opcao so = baixa direto. */
export function opcoesDe(kind?: string, duracao?: number): OpcaoDeFormato[] {
  if (kind === "audio") return [{ formato: "audio", rotulo: "Áudio", dica: "MP3 na melhor qualidade" }];
  if (kind === "image") return [{ formato: "image", rotulo: "Imagem", dica: "Resolução original" }];
  if (kind === "gif") return [{ formato: "gif", rotulo: "GIF", dica: "Do jeito que está" }];
  const o: OpcaoDeFormato[] = [
    { formato: "video", rotulo: "Melhor qualidade", dica: "MP4 H.264 · abre em tudo, até no Premiere" },
    { formato: "video-max", rotulo: "Máxima resolução", dica: "Até 4K/8K · pode não abrir no Premiere" },
    { formato: "audio", rotulo: "Só o áudio", dica: "MP3 na melhor qualidade" },
  ];
  if (duracao && duracao <= 30) o.push({ formato: "gif", rotulo: "GIF", dica: "Vídeo curto em GIF" });
  return o;
}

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
  baixar?: (formato?: Formato) => Promise<unknown>;
  opcoes?: OpcaoDeFormato[];
  aoApagar?: () => void;
  aoArquivar?: () => void;
  cancelar?: () => void;
  /** Id do download desta linha (para a animacao de "foi para a pasta"). */
  marca?: string;
  /** Acabou de chegar: brilha uma vez. */
  recente?: boolean;
}

export function LinhaDoVideo({ thumb, cor, kind, estado, pct, titulo, linha, erro, children, baixar, opcoes, aoApagar, aoArquivar, cancelar, marca, recente }: PropsLinhaDoVideo) {
  const [pedindo, setPedindo] = useState(false);
  const [arvore, setArvore] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const raiz = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const emAndamento = pedindo || estado === "baixando" || estado === "fila";
  const podeBaixar = !!baixar && !emAndamento && (estado === "novo" || estado === "erro");
  const lendo = estado === "lendo";

  // fecha a arvore ao clicar fora ou com Esc
  useEffect(() => {
    if (!arvore) return;
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node) && setArvore(false);
    const rolou = () => setArvore(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), setArvore(false));
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", rolou, true);
    window.addEventListener("resize", rolou);
    return () => {
      window.removeEventListener("scroll", rolou, true);
      window.removeEventListener("resize", rolou);
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc, true);
    };
  }, [arvore]);

  async function clicarBaixar(formato?: Formato) {
    if (!baixar) return;
    setArvore(false);
    setPedindo(true);
    try {
      await baixar(formato);
    } catch {
      /* o erro aparece na propria linha */
    } finally {
      setPedindo(false);
    }
  }
  /** A arvore vai para o <body> (a lista rola e cortaria) e abre para cima se nao couber embaixo. */
  function abrirArvore() {
    const r = raiz.current?.getBoundingClientRect();
    if (r) {
      const alto = (opcoes?.length ?? 0) * 58 + 16;
      const direita = Math.max(8, window.innerWidth - r.right + 12);
      setPos(r.bottom + alto < window.innerHeight ? { top: r.bottom - 8, right: direita } : { bottom: window.innerHeight - r.top - 8, right: direita });
    }
    setArvore((a) => !a);
  }

  const temAcoes = podeBaixar || (emAndamento && !!cancelar) || (!!aoArquivar && !emAndamento) || !!aoApagar;

  return (
    <div className="vr-wrap" data-marca={marca} ref={raiz}>
      <div className={`vrow ${emAndamento && estado === "novo" ? "baixando" : estado}${recente ? " recente" : ""}${arvore ? " com-arvore" : ""}`} style={{ "--pc": cor } as CSSProperties}>
        {thumb && <span className="vr-back" style={{ backgroundImage: `url("${thumb}")` }} aria-hidden="true" />}
        <div className={`vr-thumb${lendo ? " sk" : ""}`} style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined}>
          {!thumb && !lendo && estado !== "pronto" && !emAndamento && (
            <span className="ph">
              <Desenho name={DESENHO_DO_TIPO[kind ?? "video"] ?? "monitor"} size={24} />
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
          {lendo ? (
            <>
              <span className="sk line" aria-hidden="true" />
              <span className="sk line short" aria-hidden="true" />
              <span className="sr-only">Lendo o link…</span>
            </>
          ) : (
            <>
              <strong title={titulo}>{titulo}</strong>
              <small className={erro ? "err-t" : ""} title={linha}>
                {linha}
              </small>
            </>
          )}
        </div>
        <div className="vr-act">{children}</div>
        {temAcoes && (
          <div className="vr-hover" role="group" aria-label={`Ações para ${titulo}`}>
            {podeBaixar && (
              // botao dividido: o clique baixa ja na melhor qualidade (1 clique); a seta abre os outros formatos
              <span className="vr-split">
                <button className="vr-btn principal" onClick={() => clicarBaixar(opcoes?.[0]?.formato)} title={opcoes?.[0]?.dica}>
                  <Desenho name={estado === "erro" ? "refresh" : "down"} size={16} stroke={1.8} />
                  {estado === "erro" ? "Tentar de novo" : "Baixar"}
                </button>
                {(opcoes?.length ?? 0) > 1 && estado !== "erro" && (
                  <button className="vr-btn principal seta" onClick={abrirArvore} aria-label="Outros formatos" title="Outros formatos" aria-expanded={arvore} aria-haspopup="menu">
                    <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                )}
              </span>
            )}
            {emAndamento && cancelar && (
              <button className="vr-btn" onClick={cancelar}>
                {Icone.x}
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
        {createPortal(
        <AnimatePresence>
          {arvore && opcoes && (
            <motion.div ref={menu} style={{ "--pc": cor, ...pos } as CSSProperties} className="vr-arvore" role="menu" aria-label="Como baixar" initial="fora" animate="dentro" exit="fora" variants={{ dentro: { transition: { staggerChildren: 0.045 } }, fora: { transition: { staggerChildren: 0.02, staggerDirection: -1 } } }}>
              {opcoes.map((o, i) => (
                <motion.button
                  key={o.formato}
                  role="menuitem"
                  className={`vr-opcao${i === 0 ? " melhor" : ""}`}
                  autoFocus={i === 0}
                  onClick={() => clicarBaixar(o.formato)}
                  variants={{ fora: { opacity: 0, x: 14, scale: 0.94 }, dentro: { opacity: 1, x: 0, scale: 1, transition: mola.snappy } }}
                >
                  <b>{o.rotulo}</b>
                  <small>{o.dica}</small>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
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
