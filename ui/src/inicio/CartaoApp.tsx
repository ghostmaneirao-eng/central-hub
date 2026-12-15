// Cartao quadrado de um app na grade (`CW`). Clique abre; arrastar ate a lixeira desinstala com um
// arremesso em duas fases (sobe e entorta, depois cai encolhendo ate o centro da lixeira).
import { animate, motion, useMotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Projeto } from "../lib/projetos";
import { EASE_PAGINA, atrasoEmCascata, mola } from "../lib/movimento";
import { BotaoDoCartao } from "../ui/Tematizado";
import { IconeDoApp } from "../ui/Icones";
import { NomeAnimado } from "../ui/Tematizado";

const RETO = "polygon(0% 0%, 33% 0%, 66% 0%, 100% 0%, 100% 33%, 100% 66%, 100% 100%, 66% 100%, 33% 100%, 0% 100%, 0% 66%, 0% 33%)";
const AMASSADO = "polygon(7% 4%, 30% 0%, 58% 7%, 82% 1%, 98% 12%, 93% 38%, 100% 64%, 91% 96%, 64% 100%, 38% 93%, 11% 99%, 2% 68%)";

const sobreALixeira = (x: number, y: number) =>
  document.elementsFromPoint(x - window.scrollX, y - window.scrollY).some((n) => n.closest("[data-lixeira]"));

interface Props {
  p: Projeto;
  i: number;
  live: boolean;
  reduzir: boolean;
  onAbrir: () => void;
  onArmar: (arrastando: boolean) => void;
  onSobre: (sobre: boolean) => void;
  /** Chamado depois do arremesso; recebe a funcao que devolve o cartao ao lugar se falhar. */
  onArremessar: (voltar: () => void) => void;
  onSolto: () => void;
  /** Fase 4: soltar em cima de outro cartao troca a posicao. */
  onReordenar: (alvoId: string) => void;
  /** Fase 4: segurar (ou botao direito) abre o menu rapido no ponto. */
  onMenu: (x: number, y: number) => void;
  /** Este cartao foi clicado e esta abrindo (os outros balancam). */
  escolhido?: boolean;
}

const cartaoNoPonto = (x: number, y: number, meu: string) =>
  document
    .elementsFromPoint(x - window.scrollX, y - window.scrollY)
    .map((n) => n.closest<HTMLElement>("[data-cartao]")?.dataset.cartao)
    .find((id) => id && id !== meu);

export function CartaoApp({ p, i, live, reduzir, onAbrir, onArmar, onSobre, onArremessar, onSolto, onReordenar, onMenu, escolhido }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const arrastou = useRef(false);
  const [sobre, setSobre] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const scale = useMotionValue(1);
  const clipPath = useMotionValue(RETO);
  const opacity = useMotionValue(0);
  const ritmo = reduzir ? 0.01 : 1;
  const segurar = useRef<number | undefined>(undefined);
  const soltarSegurar = () => clearTimeout(segurar.current);
  const [focado, setFocado] = useState(0);

  // Icone se desenha em linhas ao surgir: cada traco do SVG ganha pathLength=1 e o CSS anima o tracejado.
  useEffect(() => {
    ref.current?.querySelectorAll(".ico svg :is(path,line,polyline,polygon,circle,rect,ellipse)").forEach((n) => n.setAttribute("pathLength", "1"));
  }, [p.glyph]);

  const voltar = () => {
    animate(x, 0, mola.snappy);
    animate(y, 0, mola.snappy);
    animate(rotate, 0, mola.snappy);
    animate(scale, 1, mola.snappy);
    animate(clipPath, RETO, { duration: 0.2 });
    animate(opacity, 1, { duration: 0.2 });
  };

  async function arremessar() {
    const lx = document.querySelector("[data-lixeira]")?.getBoundingClientRect();
    const eu = ref.current?.getBoundingClientRect();
    if (!lx || !eu) return onArremessar(voltar);
    const dx = lx.left + lx.width / 2 - (eu.left + eu.width / 2);
    const dy = lx.top + lx.height / 2 - (eu.top + eu.height / 2);
    const x0 = x.get();
    const y0 = y.get();
    await Promise.all([
      animate(y, y0 - 150, { duration: 0.34 * ritmo, ease: "easeOut" }),
      animate(x, x0 + dx * 0.3, { duration: 0.34 * ritmo, ease: "easeOut" }),
      animate(scale, 0.78, { duration: 0.34 * ritmo }),
      animate(rotate, -16, { duration: 0.34 * ritmo }),
      animate(clipPath, AMASSADO, { duration: 0.34 * ritmo }),
    ]);
    await Promise.all([
      animate(x, x0 + dx, { duration: 0.44 * ritmo, ease: [0.5, 0, 1, 0.6] }),
      animate(y, y0 + dy, { duration: 0.44 * ritmo, ease: [0.5, 0, 1, 0.6] }),
      animate(scale, 0.16, { duration: 0.44 * ritmo, ease: "easeIn" }),
      animate(rotate, 40, { duration: 0.44 * ritmo }),
    ]);
    await animate(opacity, 0, { duration: 0.12 * ritmo });
    onArremessar(voltar);
  }

  return (
    <motion.div
      ref={ref}
      data-cartao={p.id}
      layout
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const { clientX, clientY } = e;
        soltarSegurar();
        segurar.current = window.setTimeout(() => {
          if (arrastou.current) return;
          arrastou.current = true; // o clique que vem ao soltar nao abre o app
          onMenu(clientX, clientY);
          setTimeout(() => (arrastou.current = false), 400);
        }, 550);
      }}
      onPointerUp={soltarSegurar}
      onPointerLeave={soltarSegurar}
      onContextMenu={(e) => {
        e.preventDefault();
        soltarSegurar();
        onMenu(e.clientX, e.clientY);
      }}
      className={`sqr${live ? " on" : ""}${escolhido ? " escolhido" : ""}`}
      style={{ x, y, rotate, scale, clipPath, opacity, ["--i" as string]: i }}
      onHoverStart={() => setFocado((n) => n + 1)}
      // Entrada (pedido 2026-12-08): caixinhas sobem de baixo com leve balanco de mola, uma apos a outra.
      initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: reduzir ? { duration: 0.2 } : { type: "spring", duration: 0.7, bounce: 0.38, delay: 0.12 + atrasoEmCascata(i, 0.07) } }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15, ease: EASE_PAGINA } }}
      whileHover={{ scale: 1.03, transition: mola.snappy }}
      whileTap={{ scale: 0.96, transition: mola.snappy }}
      drag
      dragSnapToOrigin={!sobre}
      dragMomentum={false}
      dragElastic={0.15}
      whileDrag={reduzir ? { scale: 0.92, zIndex: 60 } : { scale: 0.88, zIndex: 60, transition: { duration: 0.28, ease: EASE_PAGINA } }}
      onDragStart={() => {
        arrastou.current = true;
        soltarSegurar();
        onArmar(true);
        if (!reduzir) animate(rotate, -5, { duration: 0.28, ease: EASE_PAGINA });
      }}
      onDrag={(_, info) => {
        const s = sobreALixeira(info.point.x, info.point.y);
        setSobre(s);
        onSobre(s);
      }}
      onDragEnd={(_, info) => {
        const s = sobreALixeira(info.point.x, info.point.y);
        if (s) onSolto();
        onArmar(false);
        onSobre(false);
        setSobre(false);
        setTimeout(() => {
          arrastou.current = false;
        }, 60);
        if (s) arremessar();
        else {
          const alvo = cartaoNoPonto(info.point.x, info.point.y, p.id);
          if (alvo) onReordenar(alvo);
          clipPath.set(RETO);
          animate(rotate, 0, mola.snappy);
        }
      }}
    >
      <BotaoDoCartao
        className="sqr-btn"
        live={live}
        data-cursor-label="Abrir"
        aria-label={`${p.name}${live ? " (ativo)" : ""}`}
        onClick={() => {
          if (!arrastou.current) onAbrir();
        }}
      >
        <span className="sqr-conteudo">
          <motion.span layoutId={`tile-${p.id}`} className="ico">
            <IconeDoApp glyph={p.glyph} size={44} stroke={1.25} />
          </motion.span>
          <span className="sqr-nome">{focado ? <NomeAnimado key={focado} texto={p.name} /> : p.name}</span>
          {live && <span className="sqr-estado">rodando</span>}
        </span>
      </BotaoDoCartao>
      {live && !reduzir && <span className="feixe-borda" aria-hidden="true" />}
      {live && <motion.i className="live-dot" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={mola.pulse} />}
    </motion.div>
  );
}
