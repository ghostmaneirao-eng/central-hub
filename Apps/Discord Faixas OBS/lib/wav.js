// WAV PCM 16-bit 48 kHz estereo, gravado em fluxo e com cabecalho corrigido no fim.
import fs from "node:fs";

export const TAXA = 48000, CANAIS = 2, BYTES_POR_AMOSTRA = 4; // 2 canais x 16 bits

// o formato WAV guarda o tamanho em 32 bits: acima de ~6 h o cabecalho para no maximo
const tamanhoDados = (n) => Math.min(n, 0xffffffff - 36);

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
    this.noCabecalho = 0;
  }
  /** Mantem o cabecalho em dia (a cada ~1 s de audio): se o bot for morto, o WAV continua legivel. */
  atualizarCabecalho(forcar = false) {
    if (!forcar && this.amostras - this.noCabecalho < TAXA) return;
    fs.writeSync(this.fd, cabecalho(tamanhoDados(this.amostras * BYTES_POR_AMOSTRA)), 0, 44, 0);
    this.noCabecalho = this.amostras;
  }
  /** Completa com silencio ate o instante atual (descontando pausas). */
  alinhar(agoraMs = Date.now()) {
    const alvo = Math.floor(((agoraMs - this.inicioMs - this.pausadoMs) / 1000) * TAXA);
    let falta = alvo - this.amostras;
    const bloco = Buffer.alloc(TAXA * BYTES_POR_AMOSTRA); // 1 s
    while (falta > 0) {
      const n = Math.min(falta, TAXA);
      fs.writeSync(this.fd, bloco, 0, n * BYTES_POR_AMOSTRA, 44 + this.amostras * BYTES_POR_AMOSTRA);
      this.amostras += n; falta -= n;
    }
  }
  escrever(pcm) {
    if (this.fd === null) return;
    // pacote chega no fim do trecho falado: alinha o inicio dele
    this.alinhar(Date.now() - (pcm.length / BYTES_POR_AMOSTRA / TAXA) * 1000);
    fs.writeSync(this.fd, pcm, 0, pcm.length, 44 + this.amostras * BYTES_POR_AMOSTRA);
    this.amostras += pcm.length / BYTES_POR_AMOSTRA;
    this.atualizarCabecalho();
  }
  fechar() {
    if (this.fd === null) return;
    this.alinhar();
    this.atualizarCabecalho(true);
    fs.closeSync(this.fd);
    this.fd = null;
  }
}

/** Conserta o cabecalho de um WAV que ficou aberto (bot fechado a forca). Devolve true se mudou. */
export function recuperarWav(caminho) {
  const dados = tamanhoDados(fs.statSync(caminho).size - 44);
  if (dados <= 0) return false;
  const fd = fs.openSync(caminho, "r+");
  try {
    const atual = Buffer.alloc(44);
    fs.readSync(fd, atual, 0, 44, 0);
    if (atual.toString("latin1", 0, 4) !== "RIFF" || atual.readUInt32LE(40) === dados) return false;
    fs.writeSync(fd, cabecalho(dados), 0, 44, 0);
    return true;
  } finally {
    fs.closeSync(fd);
  }
}

/** Pico do trecho s16le como 0..1 numa escala de -60 a 0 dBFS (para o medidor do painel). */
export function nivelDoPcm(pcm) {
  let pico = 0;
  for (let i = 0; i + 1 < pcm.length; i += 16) { const v = Math.abs(pcm.readInt16LE(i)); if (v > pico) pico = v; }
  return pico ? Math.max(0, Math.min(1, 1 + (20 * Math.log10(pico / 32768)) / 60)) : 0;
}
