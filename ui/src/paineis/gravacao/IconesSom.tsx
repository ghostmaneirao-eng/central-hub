// Icones do soundboard (`tr` e familia: `pN`, `mN`, `J4`, `W_`, `Q4`, `Gte`, `gN`, `Hte`, `$te`, `Wte`,
// `qte`, `Xte`, `Yte`, `Kte`, `Zte`).
import type { ReactNode, SVGProps } from "react";

const base: SVGProps<SVGSVGElement> = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
};
const Svg = ({ children, ...p }: { children: ReactNode } & SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    {children}
  </svg>
);

export const Lupa = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
export const AltoFalante = () => (
  <Svg>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 5.5a9 9 0 0 1 0 13" />
  </Svg>
);
export const Tocar = () => (
  <Svg fill="currentColor" stroke="none">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
  </Svg>
);
export const Parar = () => (
  <Svg fill="currentColor" stroke="none">
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </Svg>
);
export const Estrela = ({ cheia }: { cheia: boolean }) => (
  <Svg fill={cheia ? "currentColor" : "none"}>
    <path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5Z" />
  </Svg>
);
export const Lapis = () => (
  <Svg>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </Svg>
);
export const Mais = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const Xis = () => (
  <Svg>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const Seta = ({ aberta }: { aberta: boolean }) => (
  <Svg style={{ transform: aberta ? "none" : "rotate(-90deg)" }}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const Relogio = () => (
  <Svg>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);
export const Trofeu = () => (
  <Svg>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    <path d="M12 13v4M9 20h6" />
  </Svg>
);
export const Dado = () => (
  <Svg>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <circle cx="9" cy="9" r="1" fill="currentColor" />
    <circle cx="15" cy="15" r="1" fill="currentColor" />
    <circle cx="15" cy="9" r="1" fill="currentColor" />
    <circle cx="9" cy="15" r="1" fill="currentColor" />
  </Svg>
);
export const Gravar = () => (
  <Svg>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2.5" fill="currentColor" />
  </Svg>
);
export const Lixo = () => (
  <Svg>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" />
  </Svg>
);
/** Tres barrinhas animadas de "tocando". */
export const Barras = () => (
  <span className="sb2-barras" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);
