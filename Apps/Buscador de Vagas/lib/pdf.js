// PDF do curriculo pelo Edge (ou Chrome/Brave) em modo headless: abre a pagina /cv/imprimir deste app e
// imprime em A4. Perfil temporario proprio (nao mexe no navegador do usuario).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function navegadores(env = process.env) {
  const pf = env.ProgramFiles || 'C:\\Program Files';
  const pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const local = env.LOCALAPPDATA || '';
  return [
    path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(pf, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  ];
}

/** Nome de arquivo seguro ("Curriculo - Ana - Agencia X.pdf"). */
export function nomeArquivo(...partes) {
  const limpo = partes
    .filter(Boolean)
    .map((p) =>
      String(p)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w .-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 50),
    )
    .filter(Boolean)
    .join(' - ');
  return `${limpo || 'Curriculo'}.pdf`;
}

export function gerarPdf({ url, destino, existe = fs.existsSync, execImpl = execFile, env = process.env }) {
  const exe = navegadores(env).find((p) => existe(p));
  if (!exe) return Promise.reject(new Error('Precisa do Edge, Chrome ou Brave para gerar o PDF. Use "Imprimir" e salve como PDF.'));
  fs.rmSync(destino, { force: true }); // um PDF velho com o mesmo nome nao pode passar por novo
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-pdf-'));
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', `--user-data-dir=${perfil}`, `--print-to-pdf=${destino}`, url];
  return new Promise((resolve, reject) => {
    execImpl(exe, args, { timeout: 30000, windowsHide: true }, (erro) => {
      fs.rm(perfil, { recursive: true, force: true }, () => {});
      if (!existe(destino)) return reject(new Error('O navegador não gerou o PDF' + (erro ? `: ${erro.message}` : '.')));
      resolve(destino);
    });
  });
}
