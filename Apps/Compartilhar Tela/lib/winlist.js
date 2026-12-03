// Lista de janelas e monitores (Windows) para o recorte da tela inteira. Roda o ajudante nativo tools/WinList.cs
// (compilado na primeira vez com o csc do .NET Framework, igual ao capturador de áudio) e devolve JSON limpo.
import { execFile } from 'node:child_process';
import { usarPronto } from './prebuilt.js';
import fs from 'node:fs';
import path from 'node:path';

const CSC = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const int = v => (Number.isFinite(+v) ? Math.round(+v) : 0);

export function createWinList({ root, log = () => {}, platform = process.platform, execImpl = execFile, helper } = {}) {
  const src = path.join(root, 'tools', 'WinList.cs');
  const exe = helper?.cmd || path.join(root, 'bin', 'winlist.exe');
  const state = { status: platform === 'win32' || helper ? 'off' : 'unsupported', error: '' };   // off | compiling | ok | error | unsupported
  let inflight = null;

  function prepare() {
    if (helper) { state.status = 'ok'; return Promise.resolve(state); }
    if (platform !== 'win32') return Promise.resolve(state);
    try {
      if (fs.existsSync(exe) && fs.existsSync(src) && fs.statSync(exe).mtimeMs >= fs.statSync(src).mtimeMs) { state.status = 'ok'; return Promise.resolve(state); }
    } catch { /* recompila */ }
    if (!fs.existsSync(CSC) || !fs.existsSync(src)) { if (usarPronto(root, 'winlist.exe', exe, log)) { state.status = 'ok'; return Promise.resolve(state); } state.status = 'error'; state.error = 'compilador do .NET Framework não encontrado'; log('Lista de janelas indisponível: ' + state.error, 'warn'); return Promise.resolve(state); }
    state.status = 'compiling';
    fs.mkdirSync(path.dirname(exe), { recursive: true });
    return new Promise(resolve => {
      execFile(CSC, ['/nologo', '/optimize', '/platform:x64', '/out:' + exe, src], { windowsHide: true, timeout: 60_000 }, (e, out, err) => {
        if (e && !usarPronto(root, 'winlist.exe', exe, log)) { state.status = 'error'; state.error = String(err || out || e.message).slice(0, 200); log('Lista de janelas: falha ao compilar: ' + state.error, 'warn'); }
        else { state.status = 'ok'; log('Lista de janelas pronta.', 'ok'); }
        resolve(state);
      });
    });
  }

  /** Resposta do ajudante -> { monitors, windows } só com números e textos curtos. */
  const clean = j => ({
    monitors: (Array.isArray(j.monitors) ? j.monitors : []).slice(0, 8).map(m => ({ x: int(m.x), y: int(m.y), w: int(m.w), h: int(m.h), primary: m.primary === true })).filter(m => m.w > 0 && m.h > 0),
    windows: (Array.isArray(j.windows) ? j.windows : []).slice(0, 80).map(w => ({ hwnd: int(w.hwnd), title: String(w.title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120), x: int(w.x), y: int(w.y), w: int(w.w), h: int(w.h) })).filter(w => w.hwnd && w.w > 0 && w.h > 0),
  });

  function list() {
    if (inflight) return inflight;          // várias chamadas ao mesmo tempo dividem uma execução só
    const vazio = error => ({ ok: false, error, monitors: [], windows: [] });
    if (state.status !== 'ok') return Promise.resolve(vazio(state.status === 'compiling' ? 'preparando a lista de janelas; tente de novo em alguns segundos' : (state.error || 'não disponível neste computador')));
    inflight = new Promise(resolve => {
      execImpl(exe, helper?.args || [], { windowsHide: true, timeout: 4000, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8' }, (e, out) => {
        inflight = null;
        if (e) return resolve(vazio('não consegui listar as janelas: ' + String(e.message).slice(0, 100)));
        try { resolve({ ok: true, ...clean(JSON.parse(String(out).replace(/^\uFEFF/, ''))) }); }
        catch { resolve(vazio('resposta inválida do ajudante')); }
      });
    });
    return inflight;
  }

  return { state, prepare, list };
}
