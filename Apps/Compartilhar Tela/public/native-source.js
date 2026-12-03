// Fonte nativa no painel: le o fluxo H.264 da captura pela placa (/api/native/stream), decodifica com WebCodecs
// e entrega uma MediaStreamTrack de video normal — P2P, rota alternativa e troca de tela funcionam igual.
// Blocos do fluxo: [tipo u8][tamanho u32][dados]; 0 = config, 1 = quadro-chave, 2 = quadro, 3 = fim.

export const fonteNativaSuportada = () => typeof VideoDecoder !== 'undefined' && typeof MediaStreamTrackGenerator !== 'undefined';

/** alvo = {monitor} ou {hwnd}; w/h pares; devolve {stream, parar, contadores}. Rejeita se a captura nao abrir. */
export async function abrirFonteNativa({ alvo, w, h, fps = 120, kbps = 40000, aoTerminar = () => {} }) {
  const qs = new URLSearchParams({ ...alvo, w, h, fps, kbps });
  const ctrl = new AbortController();
  const r = await fetch('/api/native/stream?' + qs, { signal: ctrl.signal });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error || 'a captura pela placa não abriu');
  }
  const ger = new MediaStreamTrackGenerator({ kind: 'video' });
  const escritor = ger.writable.getWriter();
  const cont = { recebidos: 0, decodificados: 0, descartados: 0 };
  let dec = null;
  let ativo = true;
  let esperandoChave = true;
  let pronta;
  const primeiraConfig = new Promise((res, rej) => (pronta = { res, rej }));

  const configurar = (cfg) => {
    dec?.close();
    dec = new VideoDecoder({
      output: (f) => {
        cont.decodificados++;
        // so entrega se o consumidor acompanha (latencia minima: quadro velho e descartado)
        if (ativo && escritor.desiredSize > 0) escritor.write(f).catch(() => f.close());
        else {
          cont.descartados++;
          f.close();
        }
      },
      error: (e) => {
        console.warn('decodificador da fonte nativa', e);
        esperandoChave = true;
      },
    });
    dec.configure({ codec: cfg.codec, optimizeForLatency: true, hardwareAcceleration: 'prefer-hardware' });
    esperandoChave = true;
    pronta.res(cfg);
  };

  const parar = (motivo = 'parado') => {
    if (!ativo) return;
    ativo = false;
    ctrl.abort();
    try {
      dec?.close();
    } catch {
      /* ja fechado */
    }
    escritor.close().catch(() => {});
    ger.stop();
    aoTerminar(motivo);
  };

  // le os blocos
  (async () => {
    const leitor = r.body.getReader();
    let buf = new Uint8Array(0);
    try {
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        const novo = new Uint8Array(buf.length + value.length);
        novo.set(buf);
        novo.set(value, buf.length);
        buf = novo;
        let o = 0;
        while (buf.length - o >= 5) {
          const tipo = buf[o];
          const n = new DataView(buf.buffer, buf.byteOffset + o + 1, 4).getUint32(0);
          if (buf.length - o - 5 < n) break;
          const dados = buf.subarray(o + 5, o + 5 + n);
          o += 5 + n;
          if (tipo === 0) configurar(JSON.parse(new TextDecoder().decode(dados)));
          else if (tipo === 3) return parar(JSON.parse(new TextDecoder().decode(dados)).motivo || 'a captura terminou');
          else if (dec?.state === 'configured') {
            cont.recebidos++;
            const chave = tipo === 1;
            if (esperandoChave && !chave) continue;
            esperandoChave = false;
            if (dec.decodeQueueSize > 3 && !chave) {
              cont.descartados++;
              esperandoChave = true;
              continue;
            }
            dec.decode(new EncodedVideoChunk({ type: chave ? 'key' : 'delta', timestamp: Math.round(performance.now() * 1000), data: dados.slice() }));
          }
        }
        buf = buf.slice(o);
      }
      parar('a captura terminou');
    } catch (e) {
      if (ativo) parar(e.name === 'AbortError' ? 'parado' : String(e.message || e));
      pronta.rej(e);
    }
  })();

  const cfg = await Promise.race([primeiraConfig, new Promise((_, rej) => setTimeout(() => rej(new Error('a captura pela placa não respondeu em 8 s')), 8000))]).catch((e) => {
    parar(e.message);
    throw e;
  });
  return { stream: new MediaStream([ger]), parar, contadores: cont, cfg };
}
