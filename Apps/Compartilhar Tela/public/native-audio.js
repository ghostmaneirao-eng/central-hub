// Som da captura pela placa: le /api/audio (cabecalho JSON + PCM do winaudio), converte para float por canal
// e toca num AudioWorklet ligado a um MediaStreamAudioDestinationNode -> uma trilha de audio normal,
// que entra na transmissao como a do seletor do navegador. O AudioContext tem que nascer num clique.

/** alvo = {modo:'sistema'} ou {hwnd}. Devolve {track, parar}. */
export async function abrirSomNativo(ctx, alvo) {
  await ctx.audioWorklet.addModule('/pcm-worklet.js').catch(() => {}); // repetir e inofensivo
  const ctrl = new AbortController();
  const r = await fetch('/api/audio?' + new URLSearchParams(alvo), { signal: ctrl.signal });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error || 'o som não abriu');
  }
  const leitor = r.body.getReader();
  let buf = new Uint8Array(0);
  let cab = null;
  // cabecalho: primeira linha
  while (!cab) {
    const { value, done } = await leitor.read();
    if (done) throw new Error('o som terminou antes de começar');
    const novo = new Uint8Array(buf.length + value.length);
    novo.set(buf);
    novo.set(value, buf.length);
    buf = novo;
    const i = buf.indexOf(10);
    if (i >= 0) {
      cab = JSON.parse(new TextDecoder().decode(buf.subarray(0, i)));
      buf = buf.slice(i + 1);
    }
  }
  const ch = cab.ch;
  const bytes = cab.fmt === 'f32' ? 4 : 2;
  const quadro = ch * bytes;
  const no = new AudioWorkletNode(ctx, 'pcm-player', { outputChannelCount: [Math.min(2, ch)], processorOptions: { ch } });
  const destino = ctx.createMediaStreamDestination();
  no.connect(destino);
  let ativo = true;

  const entregar = (b) => {
    const n = Math.floor(b.length / quadro);
    if (!n) return b;
    const dv = new DataView(b.buffer, b.byteOffset, n * quadro);
    const canais = Array.from({ length: Math.min(2, ch) }, () => new Float32Array(n));
    for (let i = 0; i < n; i++)
      for (let c = 0; c < canais.length; c++) canais[c][i] = bytes === 4 ? dv.getFloat32(i * quadro + c * 4, true) : dv.getInt16(i * quadro + c * 2, true) / 32768;
    no.port.postMessage(canais, canais.map((x) => x.buffer));
    return b.slice(n * quadro);
  };
  buf = entregar(buf);

  (async () => {
    try {
      for (;;) {
        const { value, done } = await leitor.read();
        if (done || !ativo) break;
        const novo = new Uint8Array(buf.length + value.length);
        novo.set(buf);
        novo.set(value, buf.length);
        buf = entregar(novo);
      }
    } catch {
      /* parado */
    }
  })();

  const track = destino.stream.getAudioTracks()[0];
  return {
    track,
    cab,
    parar() {
      if (!ativo) return;
      ativo = false;
      ctrl.abort();
      no.disconnect();
      track.stop();
    },
  };
}
