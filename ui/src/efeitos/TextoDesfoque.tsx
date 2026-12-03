// Texto que entra letra a letra saindo do desfoque.
// Portado so o que a Central usa: disparo ao aparecer na tela, letras ou palavras, uma direcao, sem
// loop/hover/clique. Cada letra: filtro e opacidade em 0,7 s linear; o deslocamento vem por mola
// (bounce 0,35), com `delay` ms entre letras. O texto inteiro fica escondido para leitores de tela.
// Melhoria sobre o original: o container e um <span>. O original usava <p> dentro do <h1> do splash, o que e
// HTML invalido e fazia a regra `.splash p { font-size: 15px }` encolher o titulo "Central".
import { motion, MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

const DIRECOES = { top: ["y", -1], bottom: ["y", 1], left: ["x", -1], right: ["x", 1] } as const;
const SO_LEITOR: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
  userSelect: "none",
};
const PECA: CSSProperties = { display: "inline-block", willChange: "transform, filter, opacity" };
const PALAVRA: CSSProperties = { display: "inline-flex" };
const desfoque = (px: number) => `blur(${Math.max(0, px)}px)`;

interface Props {
  text: string;
  delay?: number;
  className?: string;
  animateBy?: "words" | "letters";
  direction?: keyof typeof DIRECOES;
  threshold?: number;
  stepDuration?: number;
  blur?: number;
  distance?: number;
}

export function TextoDesfoque({ text, delay = 200, className = "", animateBy = "words", direction = "top", threshold = 0.1, stepDuration = 0.35, blur = 10, distance = 50 }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [entrou, setEntrou] = useState(false);
  const [eixo, sinal] = DIRECOES[direction] ?? DIRECOES.top;
  const b = Math.max(0, blur);
  const de = { filter: desfoque(b), opacity: 0, [eixo]: sinal * distance };
  const para = { filter: [desfoque(b), desfoque(0)], opacity: [0, 1], [eixo]: [sinal * distance, 0] };
  const duracao = stepDuration * 2;
  const passo = Math.max(0, delay) / 1000;

  const pecas = useMemo(() => {
    const palavras = text.split(" ");
    const lista: { palavra: number; conteudo: string; chave: string }[] = [];
    palavras.forEach((p, i) => {
      const ultima = i === palavras.length - 1;
      if (animateBy === "words") {
        lista.push({ palavra: i, conteudo: ultima ? p : `${p} `, chave: `word-${i}` });
        return;
      }
      Array.from(p).forEach((c, j) => lista.push({ palavra: i, conteudo: c, chave: `char-${i}-${j}` }));
      if (!ultima) lista.push({ palavra: i, conteudo: " ", chave: `space-${i}` });
    });
    return { palavras, lista };
  }, [text, animateBy]);

  useEffect(() => {
    const el = ref.current;
    if (!el || entrou) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setEntrou(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [entrou, threshold]);

  const porPalavra = pecas.palavras.map((_, i) => pecas.lista.map((p, k) => ({ ...p, k })).filter((p) => p.palavra === i));

  return (
    <MotionConfig reducedMotion="user">
      <span ref={ref} className={className} style={{ display: "flex", flexWrap: "wrap" }}>
        <span style={SO_LEITOR}>{text}</span>
        {porPalavra.map((grupo, i) => (
          <span key={`word-${i}`} style={PALAVRA}>
            {grupo.map((p) => (
              <motion.span
                key={p.chave}
                aria-hidden="true"
                style={PECA}
                initial={de}
                animate={entrou ? para : de}
                transition={{
                  duration: duracao,
                  delay: p.k * passo,
                  ease: "linear",
                  [eixo]: { type: "spring", visualDuration: duracao * 0.5, bounce: 0.35, delay: p.k * passo },
                }}
              >
                {p.conteudo}
              </motion.span>
            ))}
          </span>
        ))}
      </span>
    </MotionConfig>
  );
}
