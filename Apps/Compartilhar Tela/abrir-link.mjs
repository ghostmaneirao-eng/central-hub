// Chamado pelo Windows ao abrir um link transmitirtela:// (ver lib/protocolo.js).
// assistir -> abre a sala na janela propria do espectador; amigo -> abre o painel na aba Amigos com o convite.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirJanela } from './lib/browser.js';
import { lerLinkPrograma } from './lib/protocolo.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORTA = 47820;
const link = lerLinkPrograma(process.argv[2]);
if (!link) process.exit(1);

if (link.tipo === 'assistir') {
  abrirJanela(link.sala + '?app=1', { root, pasta: '.janela-assistir', tamanho: '1280,760' });
  process.exit(0);
}

const local = (rota, corpo) =>
  fetch(`http://127.0.0.1:${PORTA}${rota}`, { method: corpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(3000) });

async function servidorNoAr() {
  try {
    await local('/api/info');
    return true;
  } catch {
    return false;
  }
}

if (!(await servidorNoAr())) {
  spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  for (let i = 0; i < 40 && !(await servidorNoAr()); i++) await new Promise((r) => setTimeout(r, 250));
}
const convite = `${link.nuvem}/amigo/${link.codigo}`;
abrirJanela(`http://127.0.0.1:${PORTA}/host#amigos=${encodeURIComponent(convite)}`, { root });
