// Rota alternativa, lado de quem assiste: recebe os pacotes (relay-proto.js) pelo WebSocket, decodifica
// com WebCodecs e desenha num <canvas>; o som (Opus) toca por um AudioContext criado no clique do usuario.
// Contadores por etapa (recebidos, decodificados, desenhados) para achar onde o video se perde.
import { criarMontador, unpack } from './relay-proto.js';

export const relayViewSupported = () => typeof VideoDecoder !== 'undefined';

export function createRelayView({ canvas, pedirChave = () => {}, log = () => {} }) {
  const g = canvas.getContext('2d');
  const juntar = criarMontador();
  const cont = { recebidos: 0, decodificados: 0, desenhados: 0, descartados: 0, bytes: 0 };
  let dec = null;
  let cfgAtual = '';
  let esperandoChave = true;
  let ultimoQuadro = -1;
  let audio = null; // {ctx, dec, proximo}
  let audioCfg = null;
  let somLigado = false;

  function configurar(cfg) {
    if (cfg.codec === 'none') return log('relay-sem-codec-no-anfitriao');
    const chave = `${cfg.codec}|${cfg.w}x${cfg.h}`;
    if (chave !== cfgAtual) {
      cfgAtual = chave;
      try {
        dec?.close();
      } catch {
        /* ja fechado */
      }
      dec = new VideoDecoder({
        output: (f) => {
          cont.decodificados++;
          if (canvas.width !== f.displayWidth || canvas.height !== f.displayHeight) {
            canvas.width = f.displayWidth;
            canvas.height = f.displayHeight;
          }
          g.drawImage(f, 0, 0);
          cont.desenhados++;
          f.close();
        },
        error: (e) => {
          log('relay-decoder', { msg: String(e.message || e) });
          esperandoChave = true;
          cfgAtual = '';
          pedirChave();
        },
      });
      dec.configure({ codec: cfg.codec, optimizeForLatency: true, hardwareAcceleration: 'prefer-hardware' });
      esperandoChave = true;
      pedirChave();
    }
    if (cfg.audio && JSON.stringify(cfg.audio) !== JSON.stringify(audioCfg)) {
      audioCfg = cfg.audio;
      if (somLigado) iniciarSom();
    }
  }

  function iniciarSom() {
    if (!audioCfg || typeof AudioDecoder === 'undefined') return;
    try {
      audio?.dec.close();
    } catch {
      /* ja fechado */
    }
    const ctx = audio?.ctx || new AudioContext({ sampleRate: audioCfg.sr, latencyHint: 'interactive' });
    const a = { ctx, proximo: 0, dec: null };
    a.dec = new AudioDecoder({
      output: (d) => {
        const buf = ctx.createBuffer(d.numberOfChannels, d.numberOfFrames, d.sampleRate);
        for (let c = 0; c < d.numberOfChannels; c++) d.copyTo(buf.getChannelData(c), { planeIndex: c, format: 'f32-planar' });
        d.close();
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        const agora = ctx.currentTime;
        if (a.proximo < agora || a.proximo > agora + 0.3) a.proximo = agora + 0.05; // atrasou demais: recomeca perto do agora
        src.start(a.proximo);
        a.proximo += buf.duration;
      },
      error: (e) => log('relay-audio-decoder', { msg: String(e.message || e) }),
    });
    a.dec.configure({ codec: 'opus', sampleRate: audioCfg.sr, numberOfChannels: audioCfg.ch });
    audio = a;
  }

  /** Chamar dentro de um clique (o navegador so libera o som com gesto do usuario). */
  function ligarSom(on) {
    somLigado = on;
    if (on) {
      if (!audio) iniciarSom();
      audio?.ctx.resume();
    } else audio?.ctx.suspend();
  }

  function receber(buf) {
    const p = unpack(buf);
    if (!p) return;
    cont.bytes += p.dados.length;
    if (p.tipo === 'som') {
      if (somLigado && audio?.dec.state === 'configured') audio.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: p.tempoMs * 1000, data: p.dados }));
      return;
    }
    const q = juntar(p);
    if (!q) return;
    cont.recebidos++;
    if (!dec || dec.state !== 'configured') return;
    if (esperandoChave && !q.chave) {
      cont.descartados++;
      return;
    }
    if (ultimoQuadro >= 0 && q.quadro !== ultimoQuadro + 1 && !q.chave) {
      // perdeu um quadro no meio (o servidor descartou por atraso): espera o proximo quadro-chave
      esperandoChave = true;
      cont.descartados++;
      pedirChave();
      return;
    }
    ultimoQuadro = q.quadro;
    esperandoChave = false;
    if (dec.decodeQueueSize > 4) {
      esperandoChave = true; // decodificador atrasado: pula ate o proximo quadro-chave
      cont.descartados++;
      return;
    }
    dec.decode(new EncodedVideoChunk({ type: q.chave ? 'key' : 'delta', timestamp: q.tempoMs * 1000, data: q.dados }));
  }

  function parar() {
    try {
      dec?.close();
    } catch {
      /* ja fechado */
    }
    try {
      audio?.dec.close();
      audio?.ctx.close();
    } catch {
      /* ja fechado */
    }
    dec = null;
    audio = null;
    cfgAtual = '';
  }

  return { configurar, receber, ligarSom, parar, contadores: cont };
}
