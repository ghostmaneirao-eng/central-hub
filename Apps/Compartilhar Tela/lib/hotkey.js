// Atalhos globais: roda o tools/HotKey.cs (bin/hotkey.exe) enquanto houver um painel ouvindo em
// GET /api/hotkeys (SSE, so neste PC) e repassa cada tecla: {"acao":"prev"|"next"|"n","n":3}.
import { spawn } from 'node:child_process';
import { criarAjudante } from './prebuilt.js';

/** "n:3" -> {acao:'n', n:3}; "prev"/"next" -> {acao}; "ocupado:X" -> {acao:'ocupado', tecla}; resto -> null. */
export function lerLinha(l) {
  const t = String(l).trim();
  if (t === 'prev' || t === 'next' || t === 'pronto' || t === 'pause') return { acao: t };
  const n = /^n:([1-9])$/.exec(t);
  if (n) return { acao: 'n', n: +n[1] };
  const o = /^ocupado:(.{1,40})$/.exec(t);
  if (o) return { acao: 'ocupado', tecla: o[1] };
  return null;
}

export function createHotkeys({ root, log = () => {}, spawnImpl = spawn, ajudante } = {}) {
  const h = ajudante || criarAjudante({ root, fonte: 'HotKey.cs', exe: 'hotkey.exe', log });
  const ouvintes = new Set();
  let filho = null;
  let ocupados = [];

  const avisar = (ev) => {
    const linha = `data: ${JSON.stringify(ev)}\n\n`;
    for (const r of ouvintes) r.write(linha);
  };

  async function ligar() {
    if (filho) return;
    const p = await h.prepare();
    if (!p.ok || filho || !ouvintes.size) return;
    ocupados = [];
    filho = spawnImpl(p.exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let resto = '';
    filho.stdout.on('data', (c) => {
      resto += c;
      const linhas = resto.split(/\r?\n/);
      resto = linhas.pop();
      for (const l of linhas) {
        const ev = lerLinha(l);
        if (!ev) continue;
        if (ev.acao === 'ocupado') ocupados.push(ev.tecla);
        else if (ev.acao === 'pronto') {
          if (ocupados.length) log(`Atalhos usados por outro programa: ${ocupados.join(', ')}`, 'warn');
          avisar({ acao: 'pronto', ocupados });
        } else avisar(ev);
      }
    });
    filho.on('close', () => (filho = null));
    filho.on('error', () => (filho = null));
  }

  function desligar() {
    if (!filho) return;
    try {
      filho.stdin.end(); // o hotkey.exe sai sozinho quando o stdin fecha
      filho.kill();
    } catch {
      /* ja saiu */
    }
    filho = null;
  }

  function servir(req, res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    ouvintes.add(res);
    ligar();
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(ping);
      ouvintes.delete(res);
      if (!ouvintes.size) desligar();
    });
  }

  return { servir, desligar, lerLinha };
}
