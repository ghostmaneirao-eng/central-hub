// Rota alternativa, lado do anfitrião: quando alguém não consegue a conexão direta (CGNAT, sem TURN),
// a faixa enviada é codificada aqui (WebCodecs, H.264 ou VP8) e vai pelo servidor, em partes. Um vídeo só, para todos que usam a rota.
import { packFrame, packAudio } from './relay-proto.js';

export const relayHostSupported = () => typeof VideoEncoder !== 'undefined' && typeof MediaStreamTrackProcessor !== 'undefined';

const TRIES = [
// Nível 4.2 (0x2A): o 3.1 (0x1F) só vale até 1280×720 e a 1920 o navegador recusava o H.264 e caía no VP8 por software (1 fps).
  { codec: 'avc1.42E02A', avc: { format: 'annexb' }, hardwareAcceleration: 'prefer-hardware' },
  { codec: 'avc1.42E02A', avc: { format: 'annexb' } },
  { codec: 'vp8' },
];

const audioSupported = () => typeof AudioEncoder !== 'undefined' && typeof MediaStreamTrackProcessor !== 'undefined';

// Quem assiste de outra rede (atrás de CGNAT) recebe por aqui. Antes o teto era fixo (1280 px, 3 Mbps, 30 fps): parecia 720p e caía quadros.
// Agora o bitrate sobe e desce sozinho conforme o que o WebSocket consegue escoar (fila do envio), entre minKbps e maxKbps.
export function createRelayHost({ getTrack, getAudioTrack = () => null, audioOn = () => true, sendJson, sendBin, buffered, paused = () => false, kbps = 4000, maxKbps = 12000, minKbps = 1200, fps = 60, maxW = 1920, log = () => {} }) {
  let running = false, reader = null, enc = null, fid = 0, wantKey = true, sinceKey = 0, lastEnc = 0, srcKey = '';
  let cfg = null, canvas = null, ctx = null, tw = 0, th = 0;
  let curCfg = null, curKbps = kbps, ema = 0, drops = 0, lastTune = 0, calmo = 0;

  function ajustar(now) {   // a cada 1 s: fila grande ou quadros pulados = desce 25%; fila vazia por 4 s = sobe 20%
    const b = buffered(); ema = ema * 0.8 + b * 0.2;
    if (now - lastTune < 1000 || !enc || !curCfg) return;
    lastTune = now;
    let novo = curKbps;
    if (drops > 0 || ema > 500_000) { novo = Math.max(minKbps, Math.round(curKbps * 0.75)); calmo = 0; }
    else if (ema < 150_000 && ++calmo >= 4) { novo = Math.min(maxKbps, Math.round(curKbps * 1.2)); calmo = 0; }
    drops = 0;
    if (novo === curKbps) return;
    curKbps = novo;
    try { enc.configure({ ...curCfg, bitrate: curKbps * 1000 }); wantKey = true; log('relay-bitrate', { kbps: curKbps, fila: Math.round(ema) }); }
    catch (e) { log('relay-bitrate-erro', { msg: String(e.message || e) }); }
  }

  let aReader = null, aEnc = null, aCfg = null;
  const announce = () => cfg && sendJson({ t: 'relaycfg', codec: cfg.codec, w: tw, h: th, fps, audio: aCfg });

  // Som: Opus pelo mesmo caminho do vídeo (quem assiste de outra rede, atrás de CGNAT, só recebe por aqui).
  async function setupAudio(d) {
    const c = { codec: 'opus', sampleRate: d.sampleRate, numberOfChannels: Math.min(2, d.numberOfChannels), bitrate: 96_000 };
    let ok = false; try { ok = (await AudioEncoder.isConfigSupported(c)).supported; } catch {}
    if (!ok) { log('relay-audio-sem-codec', { sr: d.sampleRate, ch: d.numberOfChannels }); return false; }
    try { aEnc?.close(); } catch {}
    aEnc = new AudioEncoder({
      output: chunk => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); if (buffered() < 1_500_000) sendBin(packAudio(Math.round(chunk.timestamp / 1000), data)); },
      error: e => log('relay-audio-encoder', { msg: String(e.message || e) }),
    });
    aEnc.configure(c); aCfg = { sr: c.sampleRate, ch: c.numberOfChannels };
    log('relay-audio', aCfg); announce();
    return true;
  }
  async function audioPump(track) {
    const r = new MediaStreamTrackProcessor({ track: track.clone() }).readable.getReader(); aReader = r;
    while (running && aReader === r) {
      const x = await r.read(); if (x.done) break;
      const d = x.value;
      try {
        if (!aEnc && !(await setupAudio(d))) return;
        if (paused() || !audioOn()) continue;                  // o clone da faixa não acompanha o interruptor de som: confere aqui
        aEnc.encode(d);
      } catch (e) { log('relay-audio-erro', { msg: String(e.message || e) }); } finally { d.close(); }
    }
  }

  async function setup(frame) {   // dimensões de saída (até maxW, pares) e codificador
    const scale = Math.min(1, maxW / frame.displayWidth);
    tw = Math.max(2, Math.round(frame.displayWidth * scale) & ~1); th = Math.max(2, Math.round(frame.displayHeight * scale) & ~1);
    if (frame.displayWidth !== tw) { canvas = canvas || new OffscreenCanvas(tw, th); canvas.width = tw; canvas.height = th; ctx = canvas.getContext('2d'); }
    for (const t of TRIES) {
      const c = { ...t, width: tw, height: th, bitrate: curKbps * 1000, framerate: fps, latencyMode: 'realtime' };
      let ok = false; try { ok = (await VideoEncoder.isConfigSupported(c)).supported; } catch {}
      if (!ok) continue;
      try { enc?.close(); } catch {}
      enc = new VideoEncoder({
        output: chunk => {
          const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
          for (const m of packFrame(fid++, chunk.type === 'key', Math.round(chunk.timestamp / 1000), data)) sendBin(m);
        },
        error: e => { log('relay-encoder', { msg: String(e.message || e) }); wantKey = true; },
      });
      enc.configure(c); curCfg = c;
      cfg = { codec: c.codec, hw: c.hardwareAcceleration || 'auto' }; wantKey = true;
      log('relay-config', { codec: c.codec, hw: cfg.hw, w: tw, h: th, kbps, fps });
      announce();
      return true;
    }
    return false;
  }

  async function pump() {
    while (running) {
      const r = await reader.read(); if (r.done) break;
      const frame = r.value;
      try {
        const key = frame.displayWidth + 'x' + frame.displayHeight;
        if (key !== srcKey) { srcKey = key; if (!(await setup(frame))) { log('relay-sem-codec', {}); stop(); sendJson({ t: 'relaycfg', codec: 'none' }); return; } }
        if (paused()) continue;                                                // pausado: nada é codificado
        const now = performance.now();
        ajustar(now);
        if (now - lastEnc < 1000 / fps - 3) continue;                          // limita a taxa (a rota alternativa é TCP)
        if (enc.encodeQueueSize > 3 || buffered() > 1_500_000) { wantKey = true; drops++; continue; }   // atrasado: pula e refaz a referência depois
        lastEnc = now;
        let src = frame, scaled = null;
        if (ctx) { ctx.drawImage(frame, 0, 0, tw, th); scaled = new VideoFrame(canvas, { timestamp: frame.timestamp }); src = scaled; }
        const k = wantKey || ++sinceKey >= fps * 2;
        enc.encode(src, { keyFrame: k }); if (k) { sinceKey = 0; wantKey = false; }
        scaled?.close();
      } finally { frame.close(); }
    }
  }

  function start() {
    if (running) return true;
    const t = getTrack(); if (!t) return false;
    running = true; srcKey = ''; cfg = null;
    reader = new MediaStreamTrackProcessor({ track: t.clone() }).readable.getReader();   // clone: parar a rota não para a transmissão
    pump().catch(e => { log('relay-erro', { msg: String(e.message || e) }); stop(); });
    const at = audioSupported() ? getAudioTrack() : null;
    if (at) audioPump(at).catch(e => log('relay-audio-erro', { msg: String(e.message || e) }));
    return true;
  }
  function stop() {
    running = false;
    try { reader?.cancel(); } catch {} reader = null;
    try { enc?.close(); } catch {} enc = null; cfg = null;
    try { aReader?.cancel(); } catch {} aReader = null; try { aEnc?.close(); } catch {} aEnc = null; aCfg = null;
  }
  return { start, stop, forceKey() { wantKey = true; announce(); }, announce, get running() { return running; }, restart() { if (running) { stop(); start(); } } };
}
