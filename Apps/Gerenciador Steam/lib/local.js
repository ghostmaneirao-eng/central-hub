// O que a Steam instalada neste PC ja sabe: a conta logada (loginusers.vdf) e os jogos instalados
// (libraryfolders.vdf). So leitura; nada aqui sai do PC.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Le o formato texto KeyValues (VDF) da Steam em objetos. Chaves em minusculas nao sao forcadas. */
export function lerVdf(texto) {
  const tokens = [];
  const re = /"((?:\\.|[^"\\])*)"|([{}])/g;
  for (const m of String(texto).matchAll(re)) tokens.push(m[2] ?? m[1].replace(/\\(.)/g, '$1'));
  let i = 0;
  function bloco() {
    const o = {};
    while (i < tokens.length) {
      const k = tokens[i++];
      if (k === '}') return o;
      const v = tokens[i++];
      o[k] = v === '{' ? bloco() : v;
    }
    return o;
  }
  return bloco();
}

/** Conta mais recente do loginusers.vdf: { steamid, nome }. Nao devolve o nome de login. */
export function contaLocal(textoLoginUsers) {
  const users = lerVdf(textoLoginUsers).users || {};
  const lista = Object.entries(users).map(([steamid, u]) => ({ steamid, nome: u.PersonaName || '', recente: u.MostRecent === '1' || u.mostrecent === '1', quando: Number(u.Timestamp || 0) }));
  lista.sort((a, b) => Number(b.recente) - Number(a.recente) || b.quando - a.quando);
  return lista[0] ? { steamid: lista[0].steamid, nome: lista[0].nome } : null;
}

/** appids instalados (todas as bibliotecas). */
export function instalados(textoLibraryFolders) {
  const raiz = lerVdf(textoLibraryFolders).libraryfolders || {};
  const ids = new Set();
  for (const pasta of Object.values(raiz)) for (const id of Object.keys(pasta?.apps || {})) ids.add(Number(id));
  return ids;
}

function pastaSteamDoRegistro() {
  return new Promise((resolve) => {
    execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true, timeout: 5000 }, (e, out) => {
      const m = !e && /SteamPath\s+REG_SZ\s+(.+)/.exec(out);
      resolve(m ? path.normalize(m[1].trim()) : null);
    });
  });
}

/** { pasta, conta, instalados:Set } ou campos nulos se a Steam nao estiver instalada. */
export async function lerSteamLocal() {
  const candidatas = [await pastaSteamDoRegistro(), 'C:\\Program Files (x86)\\Steam'].filter(Boolean);
  const pasta = candidatas.find((p) => fs.existsSync(path.join(p, 'config')));
  if (!pasta) return { pasta: null, conta: null, instalados: new Set() };
  const ler = (...p) => {
    try {
      return fs.readFileSync(path.join(pasta, ...p), 'utf8');
    } catch {
      return '';
    }
  };
  return { pasta, conta: contaLocal(ler('config', 'loginusers.vdf')), instalados: instalados(ler('steamapps', 'libraryfolders.vdf')) };
}
