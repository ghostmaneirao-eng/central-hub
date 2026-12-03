// Cartao quadrado de um app na grade (`CW`). Clique abre; arrastar ate a lixeira desinstala com um
// arremesso em duas fases (sobe e entorta, depois cai encolhendo ate o centro da lixeira).
import { animate, motion, useMotionValue } from "motion/react";
import { useRef, useState } from "react";
import type { Projeto } from "../lib/projetos";
import { EASE_PAGINA, atrasoEmCascata, mola } from "../lib/movimento";
import { BotaoDoCartao } from "../ui/Tematizado";
import { IconeDoApp } from "../ui/Icones";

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
}

export function CartaoApp({ p, i, live, reduzir, onAbrir, onArmar, onSobre, onArremessar, onSolto }: Props) {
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
      layout
      className={`sqr${live ? " on" : ""}`}
      style={{ x, y, rotate, scale, clipPath, opacity }}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1, transition: { ...mola.entrance, delay: atrasoEmCascata(i) } }}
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
          clipPath.set(RETO);
          animate(rotate, 0, mola.snappy);
        }
      }}
    >
      <BotaoDoCartao
        className="sqr-btn"
        live={live}
        data-cursor-label="Abrir"
        data-tip={p.name}
        data-tip-letras=""
        aria-label={`${p.name}${live ? " (ativo)" : ""}`}
        onClick={() => {
          if (!arrastou.current) onAbrir();
        }}
      >
        <motion.span layoutId={`tile-${p.id}`} className="ico">
          <IconeDoApp glyph={p.glyph} size={44} stroke={1.25} />
        </motion.span>
      </BotaoDoCartao>
      {live && <motion.i className="live-dot" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={mola.pulse} />}
    </motion.div>
  );
}
