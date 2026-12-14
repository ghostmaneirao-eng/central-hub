// Icones da Central: biblioteca Lucide (ISC, traco de linha 24px) para tudo, mais o Discord desenhado
// a mao (Lucide nao tem marcas). Design system v2, 2026-12-09: um traco so em toda a interface.
import {
  Activity, AppWindow, ArrowLeft, AudioLines, Archive, Box, Briefcase, BrushCleaning, Check, Clock, Code, Compass,
  Download, Ellipsis, Eye, EyeOff, File, Folder, Gamepad2, Globe, Image, LayoutGrid, Maximize2, MessageCircle, Mic,
  Minimize2, Monitor, PackagePlus, Pencil, Play, Plug, Radio, RefreshCw, Scissors, Search, Settings, ShieldCheck,
  Shuffle, Smartphone, Sparkles, Square, Trash, TriangleExclamationPoint, Users, X, Zap, type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

const ui = (I: LucideIcon, tam = 18) => <I size={tam} strokeWidth={1.8} aria-hidden="true" />;

export const Icone = {
  gear: ui(Settings, 22),
  search: ui(Search),
  pkgIn: ui(PackagePlus),
  broom: ui(BrushCleaning),
  play: ui(Play),
  // parar = quadrado CHEIO (o vazado parecia uma caixa de marcar)
  stop: <Square size={14} strokeWidth={1.8} fill="currentColor" aria-hidden="true" />,
  folder: ui(Folder),
  pencil: ui(Pencil),
  trash: ui(Trash),
  trashSm: ui(Trash, 15),
  x: ui(X),
  check: ui(Check),
  warn: ui(TriangleExclamationPoint),
  shield: ui(ShieldCheck),
  back: ui(ArrowLeft),
  window: ui(AppWindow),
  clock: ui(Clock),
  full: ui(Maximize2),
  exitFull: ui(Minimize2),
  code: ui(Code),
  grid: ui(LayoutGrid),
  more: ui(Ellipsis),
  eyeOpen: ui(Eye),
  eyeShut: ui(EyeOff),
};

const Discord = ({ size, strokeWidth }: { size: number; strokeWidth: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <>
      <path d="M8.5 4.5l1.1 1.9q2.4-.4 4.8 0l1.1-1.9q2.5.5 4.5 1.8 2 4.2 2 10.2-1.7 1.9-4.5 3l-1.5-1.9q-4 1-8 0l-1.5 1.9q-2.8-1.1-4.5-3 0-6 2-10.2 2-1.3 4.5-1.8z" />
      <path d="M6.8 8.6q5.2-1.8 10.4 0M5.8 15.2q6.2 3 12.4 0" />
      <ellipse cx="9" cy="12.2" rx="1.2" ry="1.5" />
      <ellipse cx="15" cy="12.2" rx="1.2" ry="1.5" />
    </>
  </svg>
);

const DESENHOS: Record<string, LucideIcon | typeof Discord> = {
  mic: Mic, down: Download, monitor: Monitor, phone: Smartphone, pad: Gamepad2, spark: Sparkles, cut: Scissors,
  chat: MessageCircle, bolt: Zap, plug: Plug, shuffle: Shuffle, signal: Radio, trash: Trash, compass: Compass, box: Box,
  file: File, folder: Folder, image: Image, globe: Globe, users: Users, music: AudioLines, archive: Archive,
  discord: Discord, briefcase: Briefcase, pulse: Activity, refresh: RefreshCw,
};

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
const linha = (I: LucideIcon | typeof Discord, { size = 24, stroke = 1.5 }: PropsDesenho): ReactNode => <I size={size} strokeWidth={stroke} aria-hidden="true" />;

/** Desenho por nome (`Ns`). */
export const Desenho = ({ name, ...p }: PropsDesenho & { name: string }) => linha(DESENHOS[name] ?? Box, p);

/** Icone de um app a partir do emoji (`u0`). */
export const IconeDoApp = ({ glyph, ...p }: PropsDesenho & { glyph: string }) =>
  linha(DESENHOS[DO_EMOJI[glyph.replace(/️/g, "")]] ?? Box, p);

/** Engrenagem da marca, em um caminho so (`E5`). */
export const ENGRENAGEM =
  "M19.016 9.349 L21.808 10.049 L21.808 13.951 L19.016 14.651 L18.988 14.724 L18.959 14.797 L18.929 14.870 L18.899 14.943 L18.867 15.015 L18.836 15.086 L20.315 17.556 L17.556 20.315 L15.086 18.836 L15.015 18.867 L14.943 18.899 L14.870 18.929 L14.797 18.959 L14.724 18.988 L14.651 19.016 L13.951 21.808 L10.049 21.808 L9.349 19.016 L9.276 18.988 L9.203 18.959 L9.130 18.929 L9.057 18.899 L8.985 18.867 L8.914 18.836 L6.444 20.315 L3.685 17.556 L5.164 15.086 L5.133 15.015 L5.101 14.943 L5.071 14.870 L5.041 14.797 L5.012 14.724 L4.984 14.651 L2.192 13.951 L2.192 10.049 L4.984 9.349 L5.012 9.276 L5.041 9.203 L5.071 9.130 L5.101 9.057 L5.133 8.985 L5.164 8.914 L3.685 6.444 L6.444 3.685 L8.914 5.164 L8.985 5.133 L9.057 5.101 L9.130 5.071 L9.203 5.041 L9.276 5.012 L9.349 4.984 L10.049 2.192 L13.951 2.192 L14.651 4.984 L14.724 5.012 L14.797 5.041 L14.870 5.071 L14.943 5.101 L15.015 5.133 L15.086 5.164 L17.556 3.685 L20.315 6.444 L18.836 8.914 L18.867 8.985 L18.899 9.057 L18.929 9.130 L18.959 9.203 L18.988 9.276 Z M15.300 12.000 L15.272 12.431 L15.188 12.854 L15.049 13.263 L14.858 13.650 L14.618 14.009 L14.333 14.333 L14.009 14.618 L13.650 14.858 L13.263 15.049 L12.854 15.188 L12.431 15.272 L12.000 15.300 L11.569 15.272 L11.146 15.188 L10.737 15.049 L10.350 14.858 L9.991 14.618 L9.667 14.333 L9.382 14.009 L9.142 13.650 L8.951 13.263 L8.812 12.854 L8.728 12.431 L8.700 12.000 L8.728 11.569 L8.812 11.146 L8.951 10.737 L9.142 10.350 L9.382 9.991 L9.667 9.667 L9.991 9.382 L10.350 9.142 L10.737 8.951 L11.146 8.812 L11.569 8.728 L12.000 8.700 L12.431 8.728 L12.854 8.812 L13.263 8.951 L13.650 9.142 L14.009 9.382 L14.333 9.667 L14.618 9.991 L14.858 10.350 L15.049 10.737 L15.188 11.146 L15.272 11.569 Z";

export const LogoEngrenagem = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={ENGRENAGEM} fill="currentColor" fillRule="evenodd" />
  </svg>
);
