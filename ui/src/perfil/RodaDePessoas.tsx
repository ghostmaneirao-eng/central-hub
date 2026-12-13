// Circulo de boas-vindas: retratos ilustrados que se revezam no centro e orbitam em volta.
// Sao desenhados aqui (SVG), sem baixar fotos de banco de imagens.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const PESSOAS = [
  { fundo: ["#2F6FEB", "#7C5CFF"], pele: "#F1C7A5", cabelo: "#2B1D14", roupa: "#0F172A", estilo: 0 },
  { fundo: ["#E5484D", "#F76B15"], pele: "#8D5A3B", cabelo: "#111111", roupa: "#FFF4E6", estilo: 1 },
  { fundo: ["#30A46C", "#12A594"], pele: "#E8B48F", cabelo: "#B5651D", roupa: "#1E293B", estilo: 2 },
  { fundo: ["#D6409F", "#7C5CFF"], pele: "#5C3A21", cabelo: "#1A1A1A", roupa: "#FDE68A", estilo: 3 },
  { fundo: ["#FFB224", "#F76B15"], pele: "#FAD7BD", cabelo: "#E2C275", roupa: "#334155", estilo: 1 },
  { fundo: ["#12A594", "#2F6FEB"], pele: "#C68863", cabelo: "#3B2417", roupa: "#F8FAFC", estilo: 0 },
  { fundo: ["#7C5CFF", "#E5484D"], pele: "#F3D2B8", cabelo: "#6B3E26", roupa: "#0EA5E9", estilo: 2 },
  { fundo: ["#F76B15", "#D6409F"], pele: "#9A6440", cabelo: "#0B0B0B", roupa: "#A7F3D0", estilo: 3 },
];

export function Retrato({ i }: { i: number }) {
  const p = PESSOAS[i % PESSOAS.length]!;
  const id = `rp${i}`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.fundo[0]} />
          <stop offset="1" stopColor={p.fundo[1]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
      <path d="M18 100c2-20 16-30 32-30s30 10 32 30z" fill={p.roupa} />
      <rect x="44" y="58" width="12" height="12" rx="5" fill={p.pele} />
      {p.estilo === 1 && <path d="M28 48c0-22 44-22 44 0v26c-6 4-8-14-8-14H36s-2 18-8 14z" fill={p.cabelo} />}
      <ellipse cx="50" cy="44" rx="16" ry="18" fill={p.pele} />
      {p.estilo === 0 && <path d="M33 40c0-16 34-18 34 0-6-6-14-8-22-6-6 1-9 4-12 6z" fill={p.cabelo} />}
      {p.estilo === 1 && <path d="M34 38c2-14 30-14 32 0-8-5-24-5-32 0z" fill={p.cabelo} />}
      {p.estilo === 2 && <circle cx="50" cy="26" r="12" fill={p.cabelo} />}
      {p.estilo === 2 && <path d="M34 40c0-14 32-14 32 0-10-4-22-4-32 0z" fill={p.cabelo} />}
      {p.estilo === 3 && <path d="M30 44c-2-20 42-22 40 0-4-8-10-10-20-10s-16 2-20 10z" fill={p.cabelo} />}
      <circle cx="44" cy="45" r="1.6" fill="#1b1b1b" />
      <circle cx="56" cy="45" r="1.6" fill="#1b1b1b" />
      <path d="M45 52q5 4 10 0" stroke="#7a3b2e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function RodaDePessoas({ tamanho = 260 }: { tamanho?: number }) {
  const reduzir = useReducedMotion();
  const [atual, setAtual] = useState(0);
  useEffect(() => {
    if (reduzir) return;
    const t = window.setInterval(() => setAtual((a) => (a + 1) % PESSOAS.length), 2200);
    return () => window.clearInterval(t);
  }, [reduzir]);

  const raio = tamanho / 2 - 22;
  return (
    <div className="pf-roda" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <div className={`pf-roda-orbita${reduzir ? "" : " gira"}`}>
        {PESSOAS.map((_, i) => {
          const ang = (i / PESSOAS.length) * Math.PI * 2;
          return (
            <span
              key={i}
              className={`pf-roda-mini${i === atual ? " on" : ""}`}
              style={{ left: tamanho / 2 + Math.cos(ang) * raio - 18, top: tamanho / 2 + Math.sin(ang) * raio - 18 }}
            >
              <Retrato i={i} />
            </span>
          );
        })}
      </div>
      <div className="pf-roda-centro">
        <AnimatePresence initial={false}>
          <motion.span
            key={atual}
            className="pf-roda-foto"
            initial={{ opacity: 0, scale: 1.12, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.94, filter: "blur(6px)" }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <Retrato i={atual} />
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
