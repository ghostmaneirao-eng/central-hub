// Som para a captura pela placa: roda o tools/WinAudio.cs (bin/winaudio.exe) e entrega o PCM ao painel.
// GET /api/audio?modo=sistema  -> tudo o que toca no PC
// GET /api/audio?hwnd=N        -> so o programa daquela janela (Windows 10 2004+)
// Resposta: uma linha JSON {sr,ch,fmt} e depois o PCM. Fechar a conexao encerra o winaudio.
import { spawn } from 'node:child_process';
import { criarAjudante } from './prebuilt.js';

export function createWinAudio({ root, log = () => {}, spawnImpl = spawn, ajudante } = {}) {
  const h = ajudante || criarAjudante({ root, fonte: 'WinAudio.cs', exe: 'winaudio.exe', log });

  /** Argumentos do winaudio a partir da busca (so numeros; nada da URL vai cru para a linha de comando). */
  function argumentos(q) {
    if (q.get('modo') === 'sistema') return ['--system'];
    const hwnd = Number(q.get('hwnd'));
    if (!Number.isSafeInteger(hwnd) || hwnd <= 0) return null;
    return ['--hwnd', String(hwnd)];
  }

  async function servir(req, res, q) {
    const args = argumentos(q);
    if (!args) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'diga modo=sistema ou hwnd=N' }));
    }
    const p = await h.prepare();
    if (!p.ok) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'som indisponível: ' + p.error }));
    }
    const filho = spawnImpl(p.exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let erro = '';
    let comecou = false;
    filho.stderr.on('data', (c) => (erro = (erro + c).slice(-300)));
    filho.stdout.once('data', () => {
      comecou = true;
      log(`Som ${args[0] === '--system' ? 'do sistema' : 'da janela'} ligado.`, 'info');
    });
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
    filho.stdout.pipe(res);
    filho.on('close', (code) => {
      if (!comecou || code) log(`Som parou: ${erro.trim() || 'código ' + code}`, comecou ? 'info' : 'warn');
      res.end();
    });
    filho.on('error', (e) => {
      log('Som: ' + e.message, 'warn');
      res.end();
    });
    req.on('close', () => filho.kill());
  }

  return { servir, argumentos, prepare: h.prepare };
}
