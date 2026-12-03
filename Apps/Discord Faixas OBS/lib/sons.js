// Soundboard: biblioteca de sons (soundboard.json + pasta sons/), analise de volume e onda.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFile } from "node:child_process";

const PICO_MAX_DB = -12;

/** Duracao em segundos (0 se o arquivo estiver incompleto ou o ffprobe faltar). */
export function ffprobeDuracao(arq) {
  return new Promise((ok) => execFile("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq],
    (e, out) => ok(e ? 0 : Number(String(out).trim()) || 0)));
}

function picoDb(arq, inicio, fim) {
  return new Promise((ok) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-nostats", "-ss", String(inicio), "-to", String(fim), "-i", arq, "-af", "volumedetect", "-f", "null", "-"]);
    let err = ""; p.stderr.on("data", (d) => { err += d; });
    p.on("error", () => ok(0));
    p.on("close", () => { const m = err.match(/max_volume:\s*(-?[\d.]+) dB/); ok(m ? Number(m[1]) : 0); });
  });
}

/** PCM s16le 48 kHz estereo do trecho, com volume e limitador (nada passa de -12 dBFS). */
export function pcmDoSom(som, pasta, previa) {
  const s = { ...som, ...(previa || {}) };
  const ganho = (s.ganhoAuto || 0) + (s.volumeDb || 0);
  return spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-ss", String(s.inicio), "-to", String(s.fim),
    "-i", path.join(pasta, som.arquivo), "-af", `volume=${ganho}dB,alimiter=limit=${Math.pow(10, PICO_MAX_DB / 20).toFixed(4)}`,
    "-f", "s16le", "-ar", "48000", "-ac", "2", "pipe:1"]);
}

export class Sons {
  constructor(raiz) {
    this.pasta = path.join(raiz, "sons");
    this.arq = path.join(raiz, "soundboard.json");
    fs.mkdirSync(this.pasta, { recursive: true });
    this.dados = { sons: [], destino: { discord: true, obs: true } };
    try { this.dados = { ...this.dados, ...JSON.parse(fs.readFileSync(this.arq, "utf8")) }; }
    catch (e) {
      // arquivo estragado: guarda uma copia antes de comecar uma biblioteca nova por cima
      if (e.code !== "ENOENT") fs.copyFileSync(this.arq, this.arq + ".bak");
    }
  }
  salvar() { fs.writeFileSync(this.arq + ".tmp", JSON.stringify(this.dados, null, 2)); fs.renameSync(this.arq + ".tmp", this.arq); }
  achar(id) { const s = this.dados.sons.find((x) => x.id === id); if (!s) throw new Error("Som nao encontrado."); return s; }

  async adicionar(origem, nome) {
    const id = crypto.randomUUID().slice(0, 8);
    const ext = path.extname(origem).toLowerCase() || ".mp3";
    const arquivo = `${id}${ext}`;
    fs.copyFileSync(origem, path.join(this.pasta, arquivo));
    const duracao = await ffprobeDuracao(path.join(this.pasta, arquivo));
    if (!duracao) { fs.rmSync(path.join(this.pasta, arquivo), { force: true }); throw new Error("Nao consegui ler esse audio."); }
    const fim = Math.min(duracao, 15);
    const som = { id, nome: (nome || path.basename(origem, ext)).slice(0, 24), emoji: "🔊", arquivo, duracao, inicio: 0, fim,
      volumeDb: 0, ganhoAuto: 0, favorito: false, favoritoDe: [], usos: 0 };
    som.ganhoAuto = PICO_MAX_DB - (await picoDb(path.join(this.pasta, arquivo), 0, fim));
    this.dados.sons.push(som); this.salvar();
    return som;
  }

  async atualizar(id, campos) {
    const s = this.achar(id);
    const trechoMudou = (campos.inicio !== undefined && campos.inicio !== s.inicio) || (campos.fim !== undefined && campos.fim !== s.fim);
    for (const k of ["nome", "emoji", "inicio", "fim", "volumeDb"]) if (campos[k] !== undefined) s[k] = campos[k];
    s.inicio = Math.max(0, Math.min(s.inicio, s.duracao)); s.fim = Math.max(s.inicio + 0.1, Math.min(s.fim, s.duracao));
    if (trechoMudou) s.ganhoAuto = PICO_MAX_DB - (await picoDb(path.join(this.pasta, s.arquivo), s.inicio, s.fim));
    this.salvar(); return s;
  }

  apagar(id) {
    const s = this.achar(id);
    fs.rmSync(path.join(this.pasta, s.arquivo), { force: true });
    this.dados.sons = this.dados.sons.filter((x) => x.id !== id); this.salvar();
  }

  onda(id, n = 240) {
    const s = this.achar(id);
    return new Promise((ok, falha) => {
      const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", path.join(this.pasta, s.arquivo), "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"]);
      const partes = []; p.stdout.on("data", (d) => partes.push(d));
      p.on("error", () => falha(new Error("Nao achei o ffmpeg.")));
      p.on("close", () => {
        const buf = Buffer.concat(partes), total = Math.floor(buf.length / 2), passo = Math.max(1, Math.floor(total / n)), picos = [];
        for (let i = 0; i < n && i * passo < total; i++) {
          let m = 0; for (let j = i * passo; j < Math.min(total, (i + 1) * passo); j++) m = Math.max(m, Math.abs(buf.readInt16LE(j * 2)));
          picos.push(Math.round((m / 32768) * 1000) / 1000);
        }
        ok(picos);
      });
    });
  }
}

