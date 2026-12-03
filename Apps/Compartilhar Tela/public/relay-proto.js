// Formato dos pacotes da rota alternativa (anfitriao -> servidor -> espectador, WebSocket binario).
// Video: cabecalho de 14 bytes [1][flags][quadro u32][tempo ms u32][parte u16][partes u16] + pedaco.
//   flags bit0 = quadro-chave. Quadros grandes vao em partes de ate 60 KB.
// Som:   [2][0][tempo ms u32] + pacote Opus (<= 4 KB).
export const TIPO_VIDEO = 1;
export const TIPO_SOM = 2;
export const CABECALHO_VIDEO = 14;
export const PARTE_MAX = 60 * 1024;

export function packFrame(quadro, chave, tempoMs, dados) {
  const partes = Math.max(1, Math.ceil(dados.length / PARTE_MAX));
  const out = [];
  for (let i = 0; i < partes; i++) {
    const pedaco = dados.subarray(i * PARTE_MAX, Math.min(dados.length, (i + 1) * PARTE_MAX));
    const m = new Uint8Array(CABECALHO_VIDEO + pedaco.length);
    const dv = new DataView(m.buffer);
    m[0] = TIPO_VIDEO;
    m[1] = chave ? 1 : 0;
    dv.setUint32(2, quadro >>> 0);
    dv.setUint32(6, tempoMs >>> 0);
    dv.setUint16(10, i);
    dv.setUint16(12, partes);
    m.set(pedaco, CABECALHO_VIDEO);
    out.push(m);
  }
  return out;
}

export function packAudio(tempoMs, dados) {
  const m = new Uint8Array(6 + dados.length);
  m[0] = TIPO_SOM;
  new DataView(m.buffer).setUint32(2, tempoMs >>> 0);
  m.set(dados, 6);
  return m;
}

/** Le um pacote: {tipo:'video', quadro, chave, tempoMs, parte, partes, dados} | {tipo:'som', tempoMs, dados} | null. */
export function unpack(buf) {
  const m = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (m.length < 6) return null;
  const dv = new DataView(m.buffer, m.byteOffset, m.byteLength);
  if (m[0] === TIPO_SOM) return { tipo: 'som', tempoMs: dv.getUint32(2), dados: m.subarray(6) };
  if (m[0] !== TIPO_VIDEO || m.length < CABECALHO_VIDEO) return null;
  return { tipo: 'video', chave: (m[1] & 1) === 1, quadro: dv.getUint32(2), tempoMs: dv.getUint32(6), parte: dv.getUint16(10), partes: dv.getUint16(12), dados: m.subarray(CABECALHO_VIDEO) };
}

/** Junta as partes de cada quadro; devolve o quadro inteiro quando a ultima parte chega. */
export function criarMontador() {
  let atual = null;
  return (p) => {
    if (p.tipo !== 'video') return null;
    if (p.partes === 1) return { quadro: p.quadro, chave: p.chave, tempoMs: p.tempoMs, dados: p.dados };
    if (!atual || atual.quadro !== p.quadro) atual = { quadro: p.quadro, chave: p.chave, tempoMs: p.tempoMs, pedacos: new Array(p.partes), faltam: p.partes };
    if (!atual.pedacos[p.parte]) {
      atual.pedacos[p.parte] = p.dados;
      atual.faltam--;
    }
    if (atual.faltam > 0) return null;
    const total = atual.pedacos.reduce((n, x) => n + x.length, 0);
    const dados = new Uint8Array(total);
    let o = 0;
    for (const x of atual.pedacos) {
      dados.set(x, o);
      o += x.length;
    }
    const q = { quadro: atual.quadro, chave: atual.chave, tempoMs: atual.tempoMs, dados };
    atual = null;
    return q;
  };
}
