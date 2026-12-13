// Link transmitirtela:// — registrado so para este usuario do Windows (HKCU, sem admin). Com ele, um link de
// sala aberto no navegador pode pular para o programa (janela propria) e um convite de amigo cai na aba Amigos.
import { execFile } from 'node:child_process';
import path from 'node:path';

export const ESQUEMA = 'transmitirtela';

/** Le um link transmitirtela://assistir?u=... ou transmitirtela://amigo?n=...&c=... (puro, para testar). */
export function lerLinkPrograma(texto) {
  let u;
  try {
    u = new URL(String(texto || ''));
  } catch {
    return null;
  }
  if (u.protocol !== ESQUEMA + ':') return null;
  const tipo = (u.hostname || u.pathname.replace(/^\/+/, '')).split('/')[0];
  if (tipo === 'assistir') {
    const sala = u.searchParams.get('u') || '';
    return /^https:\/\/[\w.-]+(:\d+)?\/[A-Z0-9]{4,12}$/.test(sala) ? { tipo, sala } : null;
  }
  if (tipo === 'amigo') {
    const nuvem = u.searchParams.get('n') || '';
    const codigo = (u.searchParams.get('c') || '').toUpperCase();
    return /^https:\/\/[\w.-]+(:\d+)?$/.test(nuvem) && /^[A-Z0-9]{8}$/.test(codigo) ? { tipo, nuvem, codigo } : null;
  }
  return null;
}

export function registrar({ root, log = () => {}, node = process.execPath, run = execFile }) {
  if (process.platform !== 'win32') return;
  const chave = `HKCU\\Software\\Classes\\${ESQUEMA}`;
  const cmd = `"${node}" "${path.join(root, 'abrir-link.mjs')}" "%1"`;
  const passos = [
    ['add', chave, '/ve', '/d', 'URL:Transmitir Tela', '/f'],
    ['add', chave, '/v', 'URL Protocol', '/d', '', '/f'],
    ['add', `${chave}\\DefaultIcon`, '/ve', '/d', `"${node}",0`, '/f'],
    ['add', `${chave}\\shell\\open\\command`, '/ve', '/d', cmd, '/f'],
  ];
  const proximo = (i) => {
    if (i >= passos.length) return log('Links transmitirtela:// abrem no programa.', 'ok');
    run('reg', passos[i], { windowsHide: true }, (e) => (e ? log(`Não deu para registrar o link do programa: ${e.message}`, 'warn') : proximo(i + 1)));
  };
  proximo(0);
}
