// Perfil da Central (2026-12-13): nome, @, foto, banner, cor, moldura animada, recado e redes.
// Fica neste PC (localStorage). Imagens viram data URL ja reduzidas; GIF entra como esta (ate 2 MB).
import { useSyncExternalStore } from "react";
import { apagarImagens, carregarImagens, daReferencia, gravarImagem, paraReferencia } from "./imagensPerfil";

export type Moldura = "nenhuma" | "aurora" | "pulso" | "orbita" | "neon";
export type Presenca = "online" | "ausente" | "ocupado" | "invisivel";

export interface Perfil {
  nome: string;
  usuario: string; // sem o @
  foto: string | null;
  banner: string | null;
  cor: string;
  moldura: Moldura;
  recado: string;
  presenca: Presenca;
  redes: { instagram: string; facebook: string; tiktok: string };
  criadoEm: number;
}

const CHAVE = "central.perfil";
const EVENTO = "central-perfil";

export const CORES = ["#2F6FEB", "#7C5CFF", "#E5484D", "#F76B15", "#FFB224", "#30A46C", "#12A594", "#D6409F"];
export const MOLDURAS: { id: Moldura; rotulo: string }[] = [
  { id: "nenhuma", rotulo: "Sem moldura" },
  { id: "aurora", rotulo: "Aurora" },
  { id: "pulso", rotulo: "Pulso" },
  { id: "orbita", rotulo: "Órbita" },
  { id: "neon", rotulo: "Neon" },
];
export const PRESENCAS: { id: Presenca; rotulo: string }[] = [
  { id: "online", rotulo: "Disponível" },
  { id: "ausente", rotulo: "Ausente" },
  { id: "ocupado", rotulo: "Não perturbe" },
  { id: "invisivel", rotulo: "Invisível" },
];

export const perfilVazio = (): Perfil => ({
  nome: "",
  usuario: "",
  foto: null,
  banner: null,
  cor: CORES[0],
  moldura: "aurora",
  recado: "",
  presenca: "online",
  redes: { instagram: "", facebook: "", tiktok: "" },
  criadoEm: Date.now(),
});

let cache: Perfil | null | undefined;
let imagens: "faltam" | "carregando" | "prontas" = "faltam";

export function lerPerfil(): Perfil | null {
  if (cache !== undefined) return cache;
  let salvo: Perfil | null = null;
  try {
    const t = localStorage.getItem(CHAVE);
    salvo = t ? { ...perfilVazio(), ...JSON.parse(t) } : null;
  } catch {
    salvo = null;
  }
  // fotos ficam no IndexedDB (imagensPerfil.ts); a primeira leitura as carrega e avisa a tela
  if (salvo && imagens === "faltam") {
    imagens = "carregando";
    const antigo = salvo;
    carregarImagens()
      .then(() => (antigo.foto?.startsWith("data:") || antigo.banner?.startsWith("data:") ? salvarPerfil(antigo) : undefined)) // perfil de antes da 1.13.16
      .finally(() => {
        imagens = "prontas";
        cache = undefined;
        window.dispatchEvent(new Event(EVENTO));
      });
  }
  // redes completas mesmo em perfil salvo com menos campos (perfil antigo ou incompleto derrubava o cartao)
  cache = salvo && { ...salvo, redes: { ...perfilVazio().redes, ...salvo.redes }, foto: daReferencia(salvo.foto), banner: daReferencia(salvo.banner) };
  return cache;
}

/** Grava; devolve false se nao coube (imagem grande demais para o armazenamento). */
export function salvarPerfil(p: Perfil): boolean {
  try {
    // a imagem vai para o IndexedDB; no localStorage fica so a referencia
    // (antes das imagens carregarem, "sem foto" pode ser so "ainda nao leu": nao apaga nada)
    if (p.foto?.startsWith("data:") || (!p.foto && imagens === "prontas")) void gravarImagem("foto", p.foto).catch(() => {});
    if (p.banner?.startsWith("data:") || (!p.banner && imagens === "prontas")) void gravarImagem("banner", p.banner).catch(() => {});
    localStorage.setItem(CHAVE, JSON.stringify({ ...p, foto: paraReferencia("foto", p.foto), banner: paraReferencia("banner", p.banner) }));
  } catch {
    return false;
  }
  cache = p;
  window.dispatchEvent(new Event(EVENTO));
  return true;
}

export function apagarPerfil() {
  try {
    localStorage.removeItem(CHAVE);
  } catch {}
  void apagarImagens();
  cache = null;
  window.dispatchEvent(new Event(EVENTO));
}

const assinar = (f: () => void) => {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
};

export const usePerfil = () => useSyncExternalStore(assinar, lerPerfil, () => null);

/** "Ana Souza" -> "ana.souza" (sugestao de @). */
export function sugerirUsuario(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 20);
}

/** null = valido; senao, o motivo. */
export function validarUsuario(u: string): string | null {
  if (u.length < 3) return "Use pelo menos 3 caracteres.";
  if (u.length > 20) return "Use no máximo 20 caracteres.";
  if (!/^[a-z0-9._]+$/.test(u)) return "Só letras minúsculas, números, ponto e _.";
  if (/^[._]|[._]$/.test(u)) return "Não comece nem termine com ponto ou _.";
  if (/[._]{2}/.test(u)) return "Sem dois símbolos seguidos.";
  return null;
}

export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** Le a imagem e reduz para caber (cover). GIF passa direto para continuar animado. */
export async function prepararImagem(arquivo: File, largura: number, altura: number): Promise<string> {
  if (!/^image\/(png|jpe?g|gif|webp)$/.test(arquivo.type)) throw new Error("Use PNG, JPG, GIF ou WebP.");
  const url = await new Promise<string>((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => erro(new Error("Não deu para ler a imagem."));
    r.readAsDataURL(arquivo);
  });
  if (arquivo.type === "image/gif") {
    if (arquivo.size > 2 * 1024 * 1024) throw new Error("GIF de até 2 MB.");
    return url;
  }
  const img = await new Promise<HTMLImageElement>((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => erro(new Error("Imagem inválida."));
    i.src = url;
  });
  const c = document.createElement("canvas");
  c.width = largura;
  c.height = altura;
  const ctx = c.getContext("2d")!;
  const esc = Math.max(largura / img.width, altura / img.height);
  const w = img.width * esc;
  const h = img.height * esc;
  ctx.drawImage(img, (largura - w) / 2, (altura - h) / 2, w, h);
  return c.toDataURL("image/jpeg", 0.88);
}

/** Link da rede a partir do @ ou do link colado. */
export function linkDaRede(rede: keyof Perfil["redes"], valor: string) {
  const v = valor.trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  const u = v.replace(/^@/, "");
  return { instagram: `https://instagram.com/${u}`, facebook: `https://facebook.com/${u}`, tiktok: `https://www.tiktok.com/@${u}` }[rede];
}
