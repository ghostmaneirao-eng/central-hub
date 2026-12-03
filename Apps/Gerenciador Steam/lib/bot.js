// Bot sem API: quando nao ha chave (ou a Web API recusa), vasculha o que da para ler sem ela.
// - Biblioteca: arquivos do cliente Steam deste PC. appcache/librarycache tem uma pasta por app da biblioteca
//   (inclui a Familia Steam); userdata/<conta>/config/localconfig.vdf tem horas e ultima vez jogada;
//   appcache/appinfo.vdf (binario) da nome e tipo (jogo, DLC, ferramenta). So leitura.
// - Conquistas: XML publico do perfil (/stats/<appid>/?tab=achievements&xml=1). Vem em ingles.
// - Guias: pagina publica de guias do jogo (/app/<appid>/guides/).
// Limite: sem a API nao da para separar "meu" de "da Familia"; com o token da Familia da.
import fs from 'node:fs';
import path from 'node:path';
import { lerVdf } from './local.js';
import { ErroSteam, juntarConquistas, textoDeHtml } from './steam.js';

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
export function montarBibliotecaLocal({ ids, appinfo, tempos }) {
  const todos = new Set([...ids, ...tempos.keys()]);
  const jogos = [];
  for (const appid of todos) {
    const info = appinfo.get(appid);
    if (!info || info.tipo !== 'game') continue;
    const t = tempos.get(appid) || { minutos: 0, ultimo: 0 };
    jogos.push({ appid, nome: info.nome, minutos: t.minutos, ultimo: t.ultimo, icone: null });
  }
  return jogos;
}

export async function bibliotecaLocal({ pasta, steamid }) {
  if (!pasta) throw new ErroSteam('Não achei a Steam instalada neste PC para vasculhar a biblioteca.', 404);
  const ler = (...p) => fs.promises.readFile(path.join(pasta, ...p));
  const ids = (await fs.promises.readdir(path.join(pasta, 'appcache', 'librarycache')).catch(() => [])).map(Number).filter((n) => n > 0);
  const appinfo = lerAppinfo(await ler('appcache', 'appinfo.vdf'));
  const tempos = tempoDeJogo(await ler('userdata', contaDe(steamid), 'config', 'localconfig.vdf').then(String).catch(() => ''));
  return montarBibliotecaLocal({ ids, appinfo, tempos });
}

const cdata = (s, tag) => {
  const m = new RegExp(`<${tag}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))</${tag}>`).exec(s);
  return m ? (m[1] ?? m[2] ?? '').trim() : '';
};

/** Funcao pura: XML publico de conquistas -> mesmo formato do juntarConquistas (raridade a parte). */
export function lerXmlConquistas(xml, global = null) {
  const s = String(xml);
  if (/<privacyState>\s*(private|friendsonly)/i.test(s) || /<error>/i.test(s)) {
    const erro = cdata(s, 'error');
    if (/private|privad/i.test(erro) || /<privacyState>\s*(private|friendsonly)/i.test(s)) throw new ErroSteam('Perfil ou detalhes dos jogos privados: a Steam não mostra as conquistas.', 403);
  }
  const lista = [];
  for (const m of s.matchAll(/<achievement closed="(\d)">([\s\S]*?)<\/achievement>/g)) {
    const a = m[2];
    lista.push({ name: cdata(a, 'apiname') || cdata(a, 'name'), displayName: cdata(a, 'name'), description: cdata(a, 'description'), icon: cdata(a, 'iconClosed'), icongray: cdata(a, 'iconOpen'), feita: m[1] === '1', quando: Number(cdata(a, 'unlockTimestamp')) || 0 });
  }
  const esquema = { game: { gameName: cdata(s, 'gameName'), availableGameStats: { achievements: lista } } };
  const meu = { playerstats: { success: true, achievements: lista.map((a) => ({ apiname: a.name, achieved: a.feita ? 1 : 0, unlocktime: a.quando })) } };
  return juntarConquistas(esquema, meu, global);
}

const PARAMS_XML = '?tab=achievements&xml=1&l=brazilian';

export async function conquistasPublicas({ steamid, appid, fetchImpl = fetch }) {
  let u = `https://steamcommunity.com/profiles/${steamid}/stats/${appid}/${PARAMS_XML}`;
  let r;
  // jogos antigos redirecionam para /stats/<NomeDoJogo> e perdem o ?xml=1: segue e repoe os parametros
  for (let i = 0; i < 3; i++) {
    try {
      r = await fetchImpl(u, { signal: AbortSignal.timeout(20000), redirect: 'manual' });
    } catch {
      throw new ErroSteam('Sem resposta da comunidade Steam (conquistas).', 503);
    }
    if (r.status < 300 || r.status >= 400) break;
    const destino = new URL(r.headers.get('location') || '', u);
    if (/\/login/i.test(destino.pathname)) throw new ErroSteam('A Steam pediu login para ver as conquistas: deixe "Detalhes dos jogos" como Público.', 403);
    if (destino.hostname !== 'steamcommunity.com') throw new ErroSteam('A Steam mandou para um endereço inesperado (conquistas).', 502);
    u = `${destino.origin}${destino.pathname.replace(/\/?$/, '/')}${PARAMS_XML}`;
  }
  if (r.status === 429) throw new ErroSteam('A Steam pediu para ir mais devagar (conquistas). Tente daqui a pouco.', 429);
  if (r.status >= 300 && r.status < 400) return { jogo: '', total: 0, feitas: 0, itens: [] };
  const texto = r.ok ? await r.text() : '';
  if (!texto.includes('<playerstats')) return { jogo: '', total: 0, feitas: 0, itens: [] }; // jogo sem conquistas
  const global = await fetchImpl(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`, { signal: AbortSignal.timeout(20000) })
    .then((x) => (x.ok ? x.json() : null))
    .catch(() => null);
  return lerXmlConquistas(texto, global);
}

/** Funcao pura: lista da pagina publica de guias. */
export function lerListaDeGuias(html) {
  const s = String(html);
  const vistos = new Set();
  const guias = [];
  for (const parte of s.split('workshopItemCollectionContainer').slice(1)) {
    const id = /filedetails\/\?id=(\d+)/.exec(parte)?.[1];
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    const imagem = /class="workshopItemPreviewImage[^"]*" src="([^"]+)"/.exec(parte)?.[1] || null;
    guias.push({
      id,
      titulo: textoDeHtml(/<div class="workshopItemTitle">([\s\S]*?)<\/div>/.exec(parte)?.[1] || '') || '(sem título)',
      resumo: textoDeHtml(/<div class="workshopItemShortDesc">([\s\S]*?)<\/div>/.exec(parte)?.[1] || ''),
      imagem,
      votos: null,
      nota: null,
      atualizado: 0,
      link: `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`,
    });
  }
  return guias;
}

export async function guiasPublicos({ appid, busca = '', fetchImpl = fetch }) {
  const u = new URL(`https://steamcommunity.com/app/${appid}/guides/`);
  u.searchParams.set('searchText', busca);
  u.searchParams.set('browsefilter', busca ? 'textsearch' : 'toprated');
  u.searchParams.set('browsesort', busca ? 'textsearch' : 'toprated');
  u.searchParams.set('requiredtags[]', '-1');
  let r;
  try {
    r = await fetchImpl(u, { signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ErroSteam('Sem resposta da comunidade Steam (guias).', 503);
  }
  if (!r.ok) throw new ErroSteam(`A comunidade Steam respondeu ${r.status} (guias).`, r.status);
  return lerListaDeGuias(await r.text());
}
