// Captura nativa de janela (sem o limite de ~10 fps do navegador): o ffmpeg do PC captura a janela pela API Windows Graphics Capture
// (filtro gfxcapture) e codifica em H.264 pela placa de vídeo (NVENC/AMF/QuickSync). O servidor entrega os quadros ao painel em um fluxo
// local; o painel os decodifica e os usa como a "tela" compartilhada (P2P, rota alternativa, SFU e recorte funcionam como antes).
// Só usa o que já está instalado: não baixa nada. Sem ffmpeg com gfxcapture + um codificador de placa, fica indisponível.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ENCODERS = ['h264_nvenc', 'h264_amf', 'h264_qsv'];   // só por hardware: codificar em software pesaria o Windows inteiro
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/** Argumentos do ffmpeg. hwnd/w/h/fps/kbps já limpos aqui; w e h pares (o recorte fixo evita mudar o tamanho no meio do fluxo). */
export function ffmpegArgs({ hwnd, monitor, w, h, fps, kbps, encoder }) {
  const isMon = monitor !== undefined && monitor !== null && monitor !== '';
  const H = int(hwnd, 1, 2 ** 53, 0), M = Number.isInteger(Number(monitor)) && Number(monitor) >= 0 && Number(monitor) <= 15 ? Number(monitor) : -1;
  if (isMon ? M < 0 : !H) throw new Error(isMon ? 'monitor inválido' : 'janela inválida');
  const fonte = isMon ? `monitor_idx=${M}` : `hwnd=${H}`;
  const W = int(w, 64, 7680, 1280) & ~1, HH = int(h, 64, 4320, 720) & ~1, F = int(fps, 1, 240, 60), K = int(kbps, 500, 100000, 20000);
  // NVENC recebe a textura da placa direto: a própria captura já redimensiona (resize_mode=scale_aspect) e nada passa pelo processador.
  // Medido neste PC (2560x1080 a 75 fps): o caminho antigo (hwdownload + scale + format=nv12) ocupava ~2 núcleos inteiros; este, ~0,1.
  // AMF e QuickSync continuam no caminho antigo (não testados com a textura direta).
  const filtro = encoder === 'h264_nvenc'
    ? `gfxcapture=${fonte}:max_framerate=${F}:capture_cursor=1:width=${W}:height=${HH}:resize_mode=scale_aspect`
    : `gfxcapture=${fonte}:max_framerate=${F}:capture_cursor=1,hwdownload,format=bgra,scale=${W}:${HH}:force_original_aspect_ratio=decrease,pad=${W}:${HH}:(ow-iw)/2:(oh-ih)/2,format=nv12`;
  const enc = encoder === 'h264_nvenc'
    ? ['-c:v', 'h264_nvenc', '-preset', 'p1', '-tune', 'll', '-rc', 'cbr', '-bf', '0', '-aud', '1', '-forced-idr', '1', '-zerolatency', '1', '-rc-lookahead', '0', '-delay', '0']
    : encoder === 'h264_amf' ? ['-c:v', 'h264_amf', '-usage', 'ultralowlatency', '-quality', 'speed', '-rc', 'cbr', '-bf', '0', '-aud', '1']
      : ['-c:v', 'h264_qsv', '-preset', 'veryfast', '-look_ahead', '0', '-bf', '0', '-aud', '1'];
  return ['-hide_banner', '-loglevel', 'error', '-filter_complex', filtro, '-fps_mode', 'passthrough', ...enc,
    '-profile:v', 'high', '-b:v', K + 'k', '-maxrate', K + 'k', '-bufsize', Math.round(K / 30) + 'k', '-g', '60', '-flush_packets', '1', '-f', 'h264', 'pipe:1'];
}

/** Separa o fluxo H.264 (Annex B) em quadros completos. Cada quadro começa com um AUD; um tempo de silêncio fecha o último quadro. */
export function createAuParser(onAu, idleMs = 4) {
  let buf = Buffer.alloc(0), cur = [], timer = null;
  const nalType = n => { const i = n[2] === 1 ? 3 : 4; return n[i] & 0x1f; };
  function emit() {
    if (!cur.length) return;
    const nals = cur; cur = [];
    onAu({ key: nals.some(n => nalType(n) === 5), data: Buffer.concat(nals), nals });
  }
  function starts(b) {   // posições (do primeiro 00) de cada código de início 00 00 01
    const out = [];
    for (let i = 0; i + 2 < b.length; i++) if (b[i] === 0 && b[i + 1] === 0 && b[i + 2] === 1) { out.push(i > 0 && b[i - 1] === 0 ? i - 1 : i); i += 2; }
    return out;
  }
  function addNal(n) {
    if (n.length < 5) return;
    if (nalType(n) === 9) emit();        // AUD: começa um quadro novo
    cur.push(n);
  }
  return {
    push(chunk) {
      clearTimeout(timer);
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      const s = starts(buf);
      for (let i = 0; i + 1 < s.length; i++) addNal(buf.subarray(s[i], s[i + 1]));
      buf = s.length ? buf.subarray(s[s.length - 1]) : buf.subarray(Math.max(0, buf.length - 3));
      timer = setTimeout(() => { if (buf.length) { addNal(buf); buf = Buffer.alloc(0); } emit(); }, idleMs);
    },
    close() { clearTimeout(timer); buf = Buffer.alloc(0); cur = []; },
  };
}

/** "avc1.PPCCLL" a partir do SPS do quadro. */
export function codecFromNals(nals) {
  for (const n of nals) {
    const i = n[2] === 1 ? 3 : 4;
    if ((n[i] & 0x1f) === 7 && n.length >= i + 4) return 'avc1.' + [n[i + 1], n[i + 2], n[i + 3]].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  return '';
}

/** Argumentos para uma miniatura JPEG (um quadro, largura 360) de uma janela ou monitor. */
export function thumbArgs({ hwnd, monitor }) {
  const isMon = monitor !== undefined && monitor !== null && monitor !== '';
  const M = Number.isInteger(Number(monitor)) && Number(monitor) >= 0 && Number(monitor) <= 15 ? Number(monitor) : -1, H = int(hwnd, 1, 2 ** 53, 0);
  if (isMon ? M < 0 : !H) throw new Error(isMon ? 'monitor inválido' : 'janela inválida');
  return ['-hide_banner', '-loglevel', 'error', '-filter_complex', `gfxcapture=${isMon ? 'monitor_idx=' + M : 'hwnd=' + H}:max_framerate=2:capture_cursor=0,hwdownload,format=bgra,scale=360:-2,format=yuvj420p`,
    '-frames:v', '1', '-c:v', 'mjpeg', '-q:v', '5', '-f', 'image2pipe', 'pipe:1'];
}

export function createNative({ log = () => {}, env = process.env, platform = process.platform, spawnImpl = spawn, execImpl = execFile, candidates } = {}) {
  const state = { status: platform === 'win32' ? 'off' : 'unsupported', ffmpeg: '', encoder: '', error: '' };   // off | ok | unavailable | unsupported
  let ready = null, proc = null, stopCurrent = () => {};

  const list = candidates || [env.FFMPEG_PATH, 'C:\\ffmpeg\\bin\\ffmpeg.exe', path.join(env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin', 'ffmpeg.exe'), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'), 'ffmpeg'].filter(Boolean);
  const run = (exe, args) => new Promise(res => execImpl(exe, args, { windowsHide: true, timeout: 8000, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' }, (e, out) => res(e ? '' : String(out))));

  function prepare() {
    if (state.status === 'unsupported') return Promise.resolve(state);
    if (ready) return ready;
    ready = (async () => {
      for (const exe of list) {
        if (exe.includes('\\') && !fs.existsSync(exe)) continue;
        const [filters, encoders] = [await run(exe, ['-hide_banner', '-filters']), await run(exe, ['-hide_banner', '-encoders'])];
        if (!/\bgfxcapture\b/.test(filters)) continue;
        const enc = ENCODERS.find(e => new RegExp('\\b' + e + '\\b').test(encoders));
        if (!enc) continue;
        Object.assign(state, { status: 'ok', ffmpeg: exe, encoder: enc, error: '' });
        log(`Captura nativa de janela pronta (${enc}).`, 'ok');
        return state;
      }
      Object.assign(state, { status: 'unavailable', error: 'precisa do ffmpeg com gfxcapture e codificador da placa (NVENC, AMF ou QuickSync)' });
      return state;
    })();
    return ready;
  }

  /** Inicia a captura. onFrame({key,data}) por quadro; onConfig({codec,w,h}) no primeiro quadro-chave; onEnd(motivo) quando o ffmpeg termina. */
  async function start({ hwnd, monitor, w, h, fps, kbps, onFrame, onConfig, onEnd }) {
    await prepare();
    if (state.status !== 'ok') throw new Error(state.error || 'captura nativa indisponível');
    stop();
    const args = ffmpegArgs({ hwnd, monitor, w, h, fps, kbps, encoder: state.encoder });
    const child = spawnImpl(state.ffmpeg, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    proc = child;
    let announced = false, errTxt = '', ended = false;
    const parser = createAuParser(au => {
      if (!announced && au.key) { const codec = codecFromNals(au.nals); if (codec) { announced = true; onConfig({ codec, w: int(w, 64, 7680, 1280) & ~1, h: int(h, 64, 4320, 720) & ~1, encoder: state.encoder }); } }
      if (announced) onFrame({ key: au.key, data: au.data });
    });
    child.stdout.on('data', c => parser.push(c));
    child.stderr.on('data', c => { errTxt = (errTxt + c).slice(-400); });
    const done = why => { if (ended) return; ended = true; parser.close(); if (proc === child) proc = null; onEnd?.(why); };
    child.on('error', e => done(String(e.message)));
    child.on('close', code => done(code === 0 || code === null ? 'encerrado' : (errTxt.trim().split('\n').pop() || 'ffmpeg saiu com código ' + code)));
    stopCurrent = () => { try { child.kill('SIGKILL'); } catch { /* já saiu */ } };
    log(`Captura nativa iniciada (${monitor != null && monitor !== '' ? 'monitor ' + monitor : 'janela ' + hwnd}, ${w}x${h}, ${kbps} kbps).`, 'info');
    return { stop() { try { child.kill('SIGKILL'); } catch { /* já saiu */ } } };   // encerra só esta captura (uma nova pode já ter começado)
  }
  function stop() { stopCurrent(); stopCurrent = () => {}; proc = null; }

  // Miniaturas das telas para escolher/trocar: um quadro por janela/monitor, no máximo 3 ao mesmo tempo e guardado por 10 s.
  const thumbs = new Map(), inflight = new Map(), queue = []; let busy = 0;
  const pump = () => {
    while (busy < 3 && queue.length) {
      const job = queue.shift(); busy++;
      execImpl(state.ffmpeg, job.args, { windowsHide: true, timeout: 5000, maxBuffer: 2 * 1024 * 1024, encoding: 'buffer', killSignal: 'SIGKILL' }, (e, out) => {
        busy--; job.done(!e && out && out.length > 200 ? out : null); pump();
      });
    }
  };
  async function thumb({ hwnd, monitor }) {
    await prepare();
    if (state.status !== 'ok') return null;
    const key = monitor !== undefined && monitor !== null && monitor !== '' ? 'm' + monitor : 'w' + hwnd;
    const hit = thumbs.get(key);
    if (hit && Date.now() - hit.at < (hit.buf ? 10_000 : 4_000)) return hit.buf;
    if (inflight.has(key)) return inflight.get(key);
    const args = thumbArgs({ hwnd, monitor });
    const p = new Promise(res => { queue.push({ args, done: buf => { thumbs.set(key, { at: Date.now(), buf }); if (thumbs.size > 60) thumbs.delete(thumbs.keys().next().value); inflight.delete(key); res(buf); } }); pump(); });
    inflight.set(key, p);
    return p;
  }

  return { state, prepare, start, stop, thumb, get running() { return !!proc; } };
}
