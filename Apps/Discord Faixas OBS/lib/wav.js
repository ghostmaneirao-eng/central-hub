// WAV PCM 16-bit 48 kHz estereo, gravado em fluxo e com cabecalho corrigido no fim.
import fs from "node:fs";

export const TAXA = 48000, CANAIS = 2, BYTES_POR_AMOSTRA = 4; // 2 canais x 16 bits

function cabecalho(bytesDados) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + bytesDados, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(CANAIS, 22);
  h.writeUInt32LE(TAXA, 24); h.writeUInt32LE(TAXA * BYTES_POR_AMOSTRA, 28); h.writeUInt16LE(BYTES_POR_AMOSTRA, 32);
  h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(bytesDados, 40);
  return h;
}

/** Grava a voz alinhada ao zero da gravacao: buracos viram silencio. */
export class WavAlinhado {
  constructor(caminho, inicioMs) {
    this.caminho = caminho;
    this.inicioMs = inicioMs;
    this.fd = fs.openSync(caminho, "w");
    fs.writeSync(this.fd, cabecalho(0));
    this.amostras = 0;
    this.pausadoMs = 0;
  }
  /** Completa com silencio ate o instante atual (descontando pausas). */
  alinhar(agoraMs = Date.now()) {
    const alvo = Math.floor(((agoraMs - this.inicioMs - this.pausadoMs) / 1000) * TAXA);
    let falta = alvo - this.amostras;
    const bloco = Buffer.alloc(TAXA * BYTES_POR_AMOSTRA); // 1 s
    while (falta > 0) {
      const n = Math.min(falta, TAXA);
      fs.writeSync(this.fd, bloco, 0, n * BYTES_POR_AMOSTRA);
      this.amostras += n; falta -= n;
    }
  }
  escrever(pcm) {
    // pacote chega no fim do trecho falado: alinha o inicio dele
    this.alinhar(Date.now() - (pcm.length / BYTES_POR_AMOSTRA / TAXA) * 1000);
    fs.writeSync(this.fd, pcm);
    this.amostras += pcm.length / BYTES_POR_AMOSTRA;
  }
  fechar() {
    if (this.fd === null) return;
    this.alinhar();
    fs.writeSync(this.fd, cabecalho(this.amostras * BYTES_POR_AMOSTRA), 0, 44, 0);
    fs.closeSync(this.fd);
    this.fd = null;
  }
}

