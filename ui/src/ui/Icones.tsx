// Icones de linha da interface (`Yt`), icones dos apps (`J1` + `TW`) e a engrenagem da marca (`B0`).
import type { ReactNode } from "react";

const svg = (filhos: ReactNode, tam = 18) => (
  <svg
    width={tam}
    height={tam}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {filhos}
  </svg>
);

export const Icone = {
  gear: svg(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>,
    22,
  ),
  search: svg(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>,
    15,
  ),
  pkgIn: svg(
    <>
      <path d="M21 8v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
      <path d="M23 4H1v4h22z" />
      <path d="M12 11v6" />
      <path d="m9 14 3 3 3-3" />
    </>,
    20,
  ),
  broom: svg(
    <>
      <path d="m14 4 6 6" />
      <path d="M13 5 4.5 13.5a2.1 2.1 0 0 0 0 3l3 3a2.1 2.1 0 0 0 3 0L19 11" />
      <path d="m8 12 4 4" />
    </>,
    20,
  ),
  play: svg(<path d="M7 5v14l12-7z" fill="currentColor" />, 16),
  stop: svg(<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />, 16),
  folder: svg(<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />, 20),
  pencil: svg(
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </>,
    20,
  ),
  trash: svg(
    <>
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </>,
    20,
  ),
  trashSm: svg(
    <>
      <path d="M3 6h18" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </>,
    14,
  ),
  x: svg(<path d="M6 6l12 12M18 6 6 18" />, 16),
  check: svg(<path d="m5 12 5 5L20 7" />, 14),
  warn: svg(
    <>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </>,
    30,
  ),
  shield: svg(<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />, 16),
  back: svg(<path d="m15 18-6-6 6-6" />, 20),
  window: svg(
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
    </>,
    18,
  ),
  clock: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>,
    16,
  ),
  full: svg(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />, 18),
  exitFull: svg(<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />, 18),
  code: svg(
    <>
      <path d="m8 7-5 5 5 5" />
      <path d="m16 7 5 5-5 5" />
      <path d="m14 4-4 16" />
    </>,
    20,
  ),
  grid: svg(
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>,
    24,
  ),
  more: svg(<path d="M5 12h.01M12 12h.01M19 12h.01" />, 18),
  eyeOpen: svg(
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>,
    20,
  ),
  eyeShut: svg(
    <>
      <path d="M2 8c3 7 17 7 20 0" />
      <path d="M12 15.5V19M6 14l-2 3M18 14l2 3" />
    </>,
    20,
  ),
};

const DESENHOS: Record<string, ReactNode> = {
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  down: <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  pad: (
    <>
      <path d="M17.3 5H6.7a4 4 0 0 0-4 3.6c0 .1 0 .1-.1.2C2.6 9.4 2 14.5 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.4-1.4A2 2 0 0 1 9.8 16h4.4a2 2 0 0 1 1.4.6L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.5-.6-6.600-.7-7.300 0-.1 0-.1-.1-.2A4 4 0 0 0 17.3 5z" />
      <path d="M6 11h4M8 9v4M15 12h.01M18 10h.01" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M18 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
  cut: (
    <>
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="6" cy="17" r="2.5" />
      <path d="M8 8.5 20 18M8 15.5 20 6" />
    </>
  ),
  chat: <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />,
  bolt: <path d="M13 3 5 13h6l-1 8 8-10h-6z" />,
  plug: <path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5" />,
  shuffle: <path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" />,
  signal: (
    <>
      <circle cx="12" cy="12" r="2" />
      <path d="M8 8a5.7 5.7 0 0 0 0 8M16 8a5.7 5.7 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" />
    </>
  ),
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  box: <path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10" />,
  file: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="m4 17 5-4 4 3 3-2 4 3" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="9" r="3" />
      <path d="M3 19a6 6 0 0 1 12 0M16 6.5a3 3 0 0 1 0 5M17 14a5 5 0 0 1 4 5" />
    </>
  ),
  music: (
    <>
      <circle cx="7" cy="17" r="2.5" />
      <circle cx="17" cy="15" r="2.5" />
      <path d="M9.5 17V6l10-2v11" />
    </>
  ),
  archive: <path d="M4 5h16v4H4zM5.5 9v9a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4" />,
  discord: (
    <>
      <path d="M7.5 6.3A15 15 0 0 1 12 5.5c1.5 0 3 .3 4.500.8 1.700 2.300 2.700 5 3 8.200a11 11 0 0 1-4.100 2l-.9-1.500M7.500 6.300C5.800 8.600 4.800 11.300 4.500 14.500a11 11 0 0 0 4.100 2l.9-1.500M8.200 15.700c2.500.6 5.100.6 7.600 0" />
      <circle cx="9.300" cy="11.800" r="1.200" />
      <circle cx="14.700" cy="11.800" r="1.200" />
    </>
  ),
  briefcase: <path d="M4 8h16a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1zM8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 13h18M12 11.5v3" />,
  pulse: <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />,
  refresh: <path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4" />,
};

/** Emoji do `central.json` -> desenho de linha (`TW`). */
const DO_EMOJI: Record<string, string> = {
  "🎙": "mic",
  "⬇": "down",
  "📥": "down",
  "🖥": "monitor",
  "💻": "monitor",
  "📱": "phone",
  "🎮": "pad",
  "🧹": "spark",
  "🤖": "chat",
  "✂": "cut",
  "⚡": "bolt",
  "🔌": "plug",
  "🔀": "shuffle",
  "📡": "signal",
  "🗑": "trash",
  "🧭": "compass",
  "📦": "box",
  "🎧": "discord",
  "💼": "briefcase",
  "🩺": "pulse",
};

interface PropsDesenho {
  size?: number;
  stroke?: number;
}

const linha = (filhos: ReactNode, { size = 24, stroke = 1.5 }: PropsDesenho) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {filhos}
  </svg>
);

/** Desenho por nome (`Ns`). */
export const Desenho = ({ name, ...p }: PropsDesenho & { name: string }) => linha(DESENHOS[name] ?? DESENHOS.box, p);

/** Icone de um app a partir do emoji (`u0`). */
export const IconeDoApp = ({ glyph, ...p }: PropsDesenho & { glyph: string }) =>
  linha(DESENHOS[DO_EMOJI[glyph.replace(/️/g, "")] ?? "box"], p);

/** Engrenagem da marca, em um caminho so (`E5`). */
export const ENGRENAGEM =
  "M19.016 9.349 L21.808 10.049 L21.808 13.951 L19.016 14.651 L18.988 14.724 L18.959 14.797 L18.929 14.870 L18.899 14.943 L18.867 15.015 L18.836 15.086 L20.315 17.556 L17.556 20.315 L15.086 18.836 L15.015 18.867 L14.943 18.899 L14.870 18.929 L14.797 18.959 L14.724 18.988 L14.651 19.016 L13.951 21.808 L10.049 21.808 L9.349 19.016 L9.276 18.988 L9.203 18.959 L9.130 18.929 L9.057 18.899 L8.985 18.867 L8.914 18.836 L6.444 20.315 L3.685 17.556 L5.164 15.086 L5.133 15.015 L5.101 14.943 L5.071 14.870 L5.041 14.797 L5.012 14.724 L4.984 14.651 L2.192 13.951 L2.192 10.049 L4.984 9.349 L5.012 9.276 L5.041 9.203 L5.071 9.130 L5.101 9.057 L5.133 8.985 L5.164 8.914 L3.685 6.444 L6.444 3.685 L8.914 5.164 L8.985 5.133 L9.057 5.101 L9.130 5.071 L9.203 5.041 L9.276 5.012 L9.349 4.984 L10.049 2.192 L13.951 2.192 L14.651 4.984 L14.724 5.012 L14.797 5.041 L14.870 5.071 L14.943 5.101 L15.015 5.133 L15.086 5.164 L17.556 3.685 L20.315 6.444 L18.836 8.914 L18.867 8.985 L18.899 9.057 L18.929 9.130 L18.959 9.203 L18.988 9.276 Z M15.300 12.000 L15.272 12.431 L15.188 12.854 L15.049 13.263 L14.858 13.650 L14.618 14.009 L14.333 14.333 L14.009 14.618 L13.650 14.858 L13.263 15.049 L12.854 15.188 L12.431 15.272 L12.000 15.300 L11.569 15.272 L11.146 15.188 L10.737 15.049 L10.350 14.858 L9.991 14.618 L9.667 14.333 L9.382 14.009 L9.142 13.650 L8.951 13.263 L8.812 12.854 L8.728 12.431 L8.700 12.000 L8.728 11.569 L8.812 11.146 L8.951 10.737 L9.142 10.350 L9.382 9.991 L9.667 9.667 L9.991 9.382 L10.350 9.142 L10.737 8.951 L11.146 8.812 L11.569 8.728 L12.000 8.700 L12.431 8.728 L12.854 8.812 L13.263 8.951 L13.650 9.142 L14.009 9.382 L14.333 9.667 L14.618 9.991 L14.858 10.350 L15.049 10.737 L15.188 11.146 L15.272 11.569 Z";

export const LogoEngrenagem = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={ENGRENAGEM} fill="currentColor" fillRule="evenodd" />
  </svg>
);
