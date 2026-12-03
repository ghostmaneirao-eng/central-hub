// AudioWorklet: toca o PCM que chega do winaudio (via porta) com fila curta. Fila vazia = silencio;
// fila longa (> 200 ms) = descarta o excesso para a latencia nao crescer.
class PcmPlayer extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.ch = opts.processorOptions?.ch || 2;
    this.fila = []; // blocos Float32Array por canal: [[c0, c1], ...]
    this.pos = 0;
    this.total = 0;
    this.max = Math.round(sampleRate * 0.2);
    this.port.onmessage = (e) => {
      this.fila.push(e.data);
      this.total += e.data[0].length;
      while (this.total > this.max && this.fila.length > 1) {
        this.total -= this.fila[0][0].length - this.pos;
        this.fila.shift();
        this.pos = 0;
      }
    };
  }
  process(_entradas, saidas) {
    const out = saidas[0];
    const n = out[0].length;
    for (let i = 0; i < n; i++) {
      const bloco = this.fila[0];
      for (let c = 0; c < out.length; c++) out[c][i] = bloco ? bloco[Math.min(c, bloco.length - 1)][this.pos] : 0;
      if (!bloco) continue;
      this.total--;
      if (++this.pos >= bloco[0].length) {
        this.fila.shift();
        this.pos = 0;
      }
    }
    return true;
  }
}
registerProcessor('pcm-player', PcmPlayer);
