// "Janela propria": abre o painel no Edge/Chrome/Brave em modo app, com perfil separado e sem as economias
// que pausam a captura quando a janela fica coberta (flags anti-oclusao).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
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
    path.join(local, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  ];
}

export const FLAGS = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion'];

export function abrirJanela(url, { root, log = () => {}, existe = fs.existsSync, spawnImpl = spawn, env = process.env, pasta = '.janela', tamanho = '1280,860' } = {}) {
  const exe = navegadores(env).find((p) => existe(p));
  if (!exe) {
    log('Nenhum Edge, Chrome ou Brave encontrado para a janela própria. Abra ' + url + ' no navegador.', 'warn');
    return false;
  }
  const args = [`--app=${url}`, `--user-data-dir=${path.join(root, pasta)}`, '--no-first-run', `--window-size=${tamanho}`, ...FLAGS];
  spawnImpl(exe, args, { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  log(`Painel aberto em janela própria (${path.basename(exe)}).`, 'ok');
  return true;
}
