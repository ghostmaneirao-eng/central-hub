// Toca o PCM que chega do bot, fora da thread da pagina (substitui o ScriptProcessor, obsoleto).
class Faixa extends AudioWorkletProcessor {
  constructor(opcoes) {
    super();
    const { canal, agc } = opcoes.processorOptions;
    this.canal = canal;
    this.agc = agc;
    this.fila = [];
    this.lidos = 0;
    this.ganho = 1;
    this.soma = 0;
    this.n = 0;
    this.nivel = 0;
    this.port.onmessage = (m) => {
      this.fila.push(m.data);
      // nunca acumula atraso (> ~0,5 s)
      let total = this.fila.reduce((s, b) => s + b.length, 0);
      while (this.fila.length > 1 && total > 48000) {
        total -= this.fila.shift().length;
        this.lidos = 0;
      }
    };
  }
  process(_entradas, saidas) {
    const [L, R] = saidas[0];
    for (let i = 0; i < L.length; i++) {
      let l = 0;
      let r = 0;
      if (this.fila.length) {
        const b = this.fila[0];
        l = b[this.lidos] * this.ganho;
        r = b[this.lidos + 1] * this.ganho;
        this.lidos += 2;
        if (this.lidos >= b.length) {
          this.fila.shift();
          this.lidos = 0;
        }
      }
      if (this.canal === "L") { L[i] = (l + r) / 2; R[i] = 0; }
      else if (this.canal === "R") { L[i] = 0; R[i] = (l + r) / 2; }
      else { L[i] = l; R[i] = r; }
      this.soma += l * l;
    }
    this.n += L.length;
    if (this.n >= 2048) {
      this.nivel = Math.sqrt(this.soma / this.n);
      this.soma = 0;
      this.n = 0;
      if (this.agc && this.nivel > 0.001) this.ganho = Math.min(4, Math.max(0.5, this.ganho + (0.12 / this.nivel - this.ganho) * 0.02));
      this.port.postMessage(this.nivel);
    }
    return true;
  }
}
registerProcessor("faixa", Faixa);
