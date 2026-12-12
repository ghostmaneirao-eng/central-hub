// Instalar um jogo escolhendo o SSD: lista as bibliotecas da Steam (libraryfolders.vdf) com o espaco livre
// e, para baixar numa delas, escreve o appmanifest do jogo la dentro com o estado "precisa baixar" (1026).
// A Steam so le manifestos novos ao abrir: com ela aberta, quem chama decide se fecha (o usuario confirma).
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { lerVdf } from './local.js';

const roda = (cmd, args) =>
  new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout: 8000 }, (e, out) => resolve(e ? '' : String(out))));

/** [{ caminho, livre, total, jogos, padrao }] das bibliotecas que existem neste PC. */
export function bibliotecas(pastaSteam, ler = (p) => fs.readFileSync(p, 'utf8')) {
  if (!pastaSteam) return [];
  let raiz;
  try {
    raiz = lerVdf(ler(path.join(pastaSteam, 'steamapps', 'libraryfolders.vdf'))).libraryfolders || {};
  } catch {
    return [];
  }
  const lista = [];
  for (const b of Object.values(raiz)) {
    if (!b?.path) continue;
    const caminho = path.normalize(b.path);
    let livre = null;
    let total = null;
    try {
      const s = fs.statfsSync(caminho);
      livre = s.bavail * s.bsize;
      total = s.blocks * s.bsize;
    } catch {
      continue; // disco desconectado
    }
    lista.push({ caminho, livre, total, jogos: Object.keys(b.apps || {}).length, padrao: path.normalize(pastaSteam).toLowerCase() === caminho.toLowerCase() });
  }
  return lista;
}

export async function steamAberta() {
  return /steam\.exe/i.test(await roda('tasklist', ['/FI', 'IMAGENAME eq steam.exe', '/NH']));
}

/** Nome de pasta valido no Windows para o installdir. */
export const pastaDoJogo = (nome, appid) => (String(nome || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/, '').trim() || `app${appid}`).slice(0, 120);

export function manifesto(appid, nome) {
  const v = (k, x) => `\t"${k}"\t\t"${String(x).replace(/["\\]/g, '')}"\n`;
  return `"AppState"\n{\n${v('appid', appid)}${v('Universe', 1)}${v('name', nome || appid)}${v('StateFlags', 1026)}${v('installdir', pastaDoJogo(nome, appid))}${v('LastUpdated', 0)}${v('SizeOnDisk', 0)}${v('buildid', 0)}${v('BytesToDownload', 0)}${v('BytesDownloaded', 0)}${v('AutoUpdateBehavior', 0)}${v('AllowOtherDownloadsWhileRunning', 0)}${v('ScheduledAutoUpdate', 0)}}\n`;
}

const abrirUrl = (url) => spawn('cmd', ['/c', 'start', '', url], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();

async function esperarFechar(ms = 20000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    if (!(await steamAberta())) return true;
    await new Promise((r) => setTimeout(r, 700));
  }
  return false;
}

/**
 * { appid, nome, biblioteca, fecharSteam } ->
 *  { ok:true, modo:'baixando' } | { ok:false, precisaFechar:true } | { erro }
 */
export async function instalar({ pastaSteam, appid, nome, biblioteca, fecharSteam }, deps = {}) {
  const aberta = deps.steamAberta ?? steamAberta;
  const abrir = deps.abrirUrl ?? abrirUrl;
  const libs = (deps.bibliotecas ?? bibliotecas)(pastaSteam);
  const alvo = libs.find((b) => b.caminho.toLowerCase() === path.normalize(String(biblioteca || '')).toLowerCase());
  if (!Number.isInteger(appid) || appid <= 0) return { erro: 'Jogo inválido.' };
  if (!alvo) return { erro: 'Essa biblioteca da Steam não existe neste PC.' };
  const destino = path.join(alvo.caminho, 'steamapps', `appmanifest_${appid}.acf`);
  if (libs.some((b) => fs.existsSync(path.join(b.caminho, 'steamapps', `appmanifest_${appid}.acf`)))) {
    abrir(`steam://install/${appid}`);
    return { ok: true, modo: 'ja-existe' };
  }
  if (await aberta()) {
    if (!fecharSteam) return { ok: false, precisaFechar: true };
    abrir('steam://exit');
    if (!(await (deps.esperarFechar ?? esperarFechar)())) return { erro: 'A Steam não fechou. Feche ela e tente de novo.' };
  }
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, manifesto(appid, nome), 'utf8');
  abrir('steam://open/downloads');
  return { ok: true, modo: 'baixando', biblioteca: alvo.caminho };
}

/** Andamento do download de um jogo pelo appmanifest: { estado, baixado, total, biblioteca, livre }. */
export function progresso(pastaSteam, appid, deps = {}) {
  const libs = (deps.bibliotecas ?? bibliotecas)(pastaSteam);
  for (const b of libs) {
    let txt;
    try {
      txt = fs.readFileSync(path.join(b.caminho, 'steamapps', `appmanifest_${appid}.acf`), 'utf8');
    } catch {
      continue;
    }
    const a = lerVdf(txt).AppState || {};
    const flags = Number(a.StateFlags || 0);
    const total = Number(a.BytesToDownload || 0);
    const baixado = Number(a.BytesDownloaded || 0);
    const pronto = (flags & 4) === 4 && !(flags & 1024) && !(flags & 2);
    return { estado: pronto ? 'instalado' : total ? 'baixando' : 'na-fila', baixado, total, biblioteca: b.caminho, livre: b.livre, falta: total > b.livre + baixado };
  }
  return { estado: 'nenhum' };
}

/** Jogos instalados numa biblioteca (pelos appmanifest): [{ appid, nome, tamanho, pasta }], maiores primeiro. */
export function jogosDaBiblioteca(caminho) {
  const dir = path.join(caminho, 'steamapps');
  let arqs = [];
  try {
    arqs = fs.readdirSync(dir).filter((n) => /^appmanifest_\d+\.acf$/i.test(n));
  } catch {
    return [];
  }
  const lista = [];
  for (const n of arqs) {
    try {
      const a = lerVdf(fs.readFileSync(path.join(dir, n), 'utf8')).AppState || {};
      const appid = Number(a.appid);
      if (appid === 228980) continue; // Steamworks Common Redistributables: nao e jogo
      lista.push({ appid, nome: a.name || `App ${appid}`, tamanho: Number(a.SizeOnDisk || 0), baixando: (Number(a.StateFlags || 0) & 1024) === 1024 });
    } catch {
      /* manifesto quebrado: ignora */
    }
  }
  return lista.sort((x, y) => y.tamanho - x.tamanho);
}

/** Desinstalar pela propria Steam: ela mostra a confirmacao e apaga os arquivos do jeito certo. */
export function desinstalar(appid, deps = {}) {
  if (!Number.isInteger(appid) || appid <= 0) return { erro: 'Jogo inválido.' };
  (deps.abrirUrl ?? abrirUrl)(`steam://uninstall/${appid}`);
  return { ok: true };
}
