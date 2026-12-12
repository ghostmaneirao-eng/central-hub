// Formato do /api/estado do bot de faixas (Discord Faixas OBS).
import type { EstadoFatiar } from "./Fatiar";

export interface Pessoa {
  id: string;
  nome: string;
  db: number | null;
  mudo?: boolean;
  extra?: boolean;
  faixa?: number | null;
  canal?: "L" | "R" | "M";
  presente?: boolean;
  estado?: "ouvido" | "falando" | "alerta" | null;
}
export interface Vaga {
  faixa: number;
  canal: "L" | "R" | "M";
  pessoa: { id: string; nome: string; presente: boolean } | null;
}
export interface UltimaGravacao {
  fim: number;
  duracaoS: number;
  partes: number;
  videos: string[];
  pasta: string;
}
export interface Verificacao {
  estado: "rodando" | "ok" | "problemas" | "erro";
  progresso?: string;
  backup?: string;
  total?: number;
  pasta?: string;
  problemas?: string[];
  erro?: string;
}
export interface Duck {
  ativo: boolean;
  fontes: string[];
  threshold: number;
  ratio: number;
}
export interface EstadoBot {
  obs: boolean;
  discord?: boolean;
  gravacao?: { ativa: boolean; pausada?: boolean; duracaoMs?: number };
  partesAgora?: number;
  ultimaGravacao?: UltimaGravacao | null;
  alertas?: { chave: string; msg: string }[];
  fatiar?: EstadoFatiar;
  sessao?: { ativa: boolean; extras?: string[]; graves?: number };
  verificacao?: Verificacao | null;
  pessoas: Pessoa[];
  faixas?: { livres: unknown[]; total: number; semLivre?: boolean; mapa?: Vaga[] };
  duck: Duck;
}
