// Bot sem API: quando nao ha chave (ou a Web API recusa), vasculha o que da para ler sem ela.
// - Biblioteca: arquivos do cliente Steam deste PC. appcache/librarycache tem uma pasta por app da biblioteca
//   (inclui a Familia Steam); userdata/<conta>/config/localconfig.vdf tem horas e ultima vez jogada;
//   appcache/appinfo.vdf (binario) da nome e tipo (jogo, DLC, ferramenta). So leitura.
// Limite: sem a API nao da para separar "meu" de "da Familia"; com o token da Familia da.
import fs from 'node:fs';
import path from 'node:path';
import { lerVdf } from './local.js';
import { ErroSteam } from './steam.js';

const BASE_ID = 76561197960265728n;
export const contaDe = (steamid) => String(BigInt(steamid) - BASE_ID);

/** appinfo.vdf (v28/v29): Map appid -> { nome, tipo }. So le common.name e common.type. */
export function lerAppinfo(buf) {
  const magic = buf.readUInt32LE(0);
  const v29 = magic === 0x07564429;
  if (!v29 && magic !== 0x07564428) throw new Error('appinfo.vdf em formato desconhecido');
  let p = 8;
  let tabela = null;
  if (v29) {
    const ini = Number(buf.readBigUInt64LE(8));
    p = 16;
    const n = buf.readUInt32LE(ini);
    tabela = new Array(n);
    let q = ini + 4;
    for (let i = 0; i < n; i++) {
      const fim = buf.indexOf(0, q);
      tabela[i] = buf.toString('utf8', q, fim);
      q = fim + 1;
    }
  }
  const cstr = () => {
    const fim = buf.indexOf(0, p);
    const s = buf.toString('utf8', p, fim);
    p = fim + 1;
    return s;
  };
  const chave = () => {
    if (!v29) return cstr();
    const i = buf.readUInt32LE(p);
    p += 4;
    return tabela[i];
  };
  function objeto() {
    const o = {};
    for (;;) {
      const t = buf[p++];
      if (t === 0x08 || t === undefined) return o;
      const k = chave();
      if (t === 0x00) o[k] = objeto();
      else if (t === 0x01) o[k] = cstr();
      else if (t === 0x02 || t === 0x04 || t === 0x06) (o[k] = buf.readInt32LE(p)), (p += 4);
      else if (t === 0x03) (o[k] = buf.readFloatLE(p)), (p += 4);
      else if (t === 0x07 || t === 0x0a) (o[k] = String(buf.readBigUInt64LE(p))), (p += 8);
      else throw new Error(`appinfo.vdf: tipo ${t} desconhecido`);
    }
  }
  const apps = new Map();
  while (p + 8 <= buf.length) {
    const appid = buf.readUInt32LE(p);
    if (appid === 0) break;
    const tam = buf.readUInt32LE(p + 4);
    const proximo = p + 8 + tam;
    p += 8 + 60; // infoState, lastUpdated, picsToken, sha1, changeNumber, sha1 binario
    try {
      const kv = objeto();
      const c = (kv.appinfo || kv).common || {};
      if (c.name) apps.set(appid, { nome: c.name, tipo: String(c.type || '').toLowerCase() });
    } catch {
      // uma entrada estranha nao derruba o resto
    }
    p = proximo;
  }
  return apps;
}

/** Horas e ultima vez de cada app, do localconfig.vdf da conta. */
export function tempoDeJogo(textoLocalconfig) {
  const raiz = lerVdf(textoLocalconfig);
  const achar = (o, ...chaves) => chaves.reduce((x, k) => (x ? x[Object.keys(x).find((y) => y.toLowerCase() === k.toLowerCase())] : undefined), o);
  const apps = achar(raiz, 'UserLocalConfigStore', 'Software', 'Valve', 'Steam', 'apps') || {};
  const m = new Map();
  for (const [id, a] of Object.entries(apps)) {
    const n = Number(id);
    if (n > 0) m.set(n, { minutos: Number(a.Playtime || a.playtime || 0), ultimo: Number(a.LastPlayed || a.lastplayed || 0) });
  }
  return m;
}

/** Biblioteca vista pelos arquivos locais: so o que o appinfo diz que e jogo. */
export function montarBibliotecaLocal({ ids, appinfo, tempos, conhecidos = new Map() }) {
  const todos = new Set([...ids, ...tempos.keys()]);
  const jogos = [];
  for (const appid of todos) {
    // a Steam poda o appinfo.vdf: jogo que ja foi lido antes (ou que a loja descreveu) nao some por isso
    const info = appinfo.get(appid) || conhecidos.get(appid);
    if (!info || info.tipo !== 'game') continue;
    const t = tempos.get(appid) || { minutos: 0, ultimo: 0 };
    jogos.push({ appid, nome: info.nome, minutos: t.minutos, ultimo: t.ultimo, icone: null });
  }
  return jogos;
}

/**
 * Nome e tipo pela loja (appdetails, publica e sem chave), so para os ids que o appinfo.vdf nao tem.
 * Um por vez e no maximo `limite`: a loja limita pedidos. Falha de um id so deixa ele de fora.
 */
export async function descreverPelaLoja(ids, { fetchImpl = fetch, limite = 40 } = {}) {
  const saida = new Map();
  for (const appid of ids.slice(0, limite)) {
    try {
      const r = await fetchImpl(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic&l=brazilian`, { signal: AbortSignal.timeout(8000) });
      if (r.status === 429) break;
      const d = r.ok ? (await r.json())?.[appid] : null;
      if (d?.success && d.data?.name) saida.set(appid, { nome: d.data.name, tipo: String(d.data.type || '').toLowerCase() });
    } catch {
      // sem internet ou id removido da loja: segue
    }
  }
  return saida;
}

/** `conhecidos`: Map appid -> {nome, tipo} de leituras anteriores (guardado em dados/). Devolve tambem os novos. */
export async function bibliotecaLocal({ pasta, steamid, conhecidos = new Map(), fetchImpl = fetch }) {
  if (!pasta) throw new ErroSteam('Não achei a Steam instalada neste PC para vasculhar a biblioteca.', 404);
  const ler = (...p) => fs.promises.readFile(path.join(pasta, ...p));
  const ids = (await fs.promises.readdir(path.join(pasta, 'appcache', 'librarycache')).catch(() => [])).map(Number).filter((n) => n > 0);
  const appinfo = lerAppinfo(await ler('appcache', 'appinfo.vdf'));
  const tempos = tempoDeJogo(await ler('userdata', contaDe(steamid), 'config', 'localconfig.vdf').then(String).catch(() => ''));
  const faltam = [...new Set([...ids, ...tempos.keys()])].filter((a) => !appinfo.has(a) && !conhecidos.has(a));
  const daLoja = faltam.length ? await descreverPelaLoja(faltam, { fetchImpl }) : new Map();
  const todosConhecidos = new Map([...conhecidos, ...daLoja]);
  const jogos = montarBibliotecaLocal({ ids, appinfo, tempos, conhecidos: todosConhecidos });
  // memoria para a proxima poda: tudo que o appinfo descreve hoje como jogo, mais o que veio da loja
  for (const j of jogos) if (!todosConhecidos.has(j.appid)) todosConhecidos.set(j.appid, { nome: j.nome, tipo: 'game' });
  return Object.assign(jogos, { conhecidos: todosConhecidos });
}
