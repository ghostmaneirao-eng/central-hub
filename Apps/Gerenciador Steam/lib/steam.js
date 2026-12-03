// Conversa com a Steam. Tres tipos de fonte, de mais firme a mais fragil:
// 1) Web API oficial (chave do usuario): GetOwnedGames, GetPlayerAchievements, GetSchemaForGame,
//    GetGlobalAchievementPercentagesForApp, GetBadges, QueryFiles (guias).
// 2) IFamilyGroupsService (nao documentado): so com o token da sessao (webapi_token), que expira.
// 3) Paginas da comunidade (inventario, pagina de cartas, texto do guia): sem API, precisam do perfil publico.
// A chave e o token nunca entram em mensagem de erro nem em log: o erro fala do metodo, nao da URL.

const API = 'https://api.steampowered.com';
const COMUNIDADE = 'https://steamcommunity.com';
export const IDIOMA = 'brazilian';
export const TIPO_GUIAS = 10; // EPublishedFileInfoMatchingFileType: k_PFI_MatchingFileType_AllGuides

export class ErroSteam extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
}

function url(base, params) {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  return u;
}

async function pedir(fetchImpl, u, oQue, { texto = false, aceitar = [] } = {}) {
  let r;
  try {
    r = await fetchImpl(u, { headers: { 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5' }, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ErroSteam(`Sem resposta da Steam (${oQue}). Confira a internet.`, 503);
  }
  if (r.status === 429) throw new ErroSteam(`A Steam pediu para ir mais devagar (${oQue}). Tente daqui a pouco.`, 429);
  if ((r.status === 401 || r.status === 403) && !aceitar.includes(r.status)) throw new ErroSteam(`A Steam recusou (${oQue}): chave/token inválido ou perfil privado.`, r.status);
  if (!r.ok && !aceitar.includes(r.status)) throw new ErroSteam(`A Steam respondeu ${r.status} (${oQue}).`, r.status);
  if (texto) return r.text();
  try {
    return await r.json();
  } catch {
    throw new ErroSteam(`Resposta da Steam sem o formato esperado (${oQue}).`, 502);
  }
}

export const capa = (appid) => `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
const iconeApp = (appid, hash) => (hash ? `https://media.steampowered.com/steamcommunity/public/images/apps/${appid}/${hash}.jpg` : null);

/** Jogos da conta (Web API oficial). */
export async function meusJogos({ chave, steamid, fetchImpl = fetch }) {
  const j = await pedir(fetchImpl, url(`${API}/IPlayerService/GetOwnedGames/v1/`, { key: chave, steamid, include_appinfo: 1, include_played_free_games: 1, skip_unvetted_apps: 0, language: IDIOMA }), 'seus jogos');
  const games = j?.response?.games;
  if (!games) throw new ErroSteam('A Steam não mostrou os seus jogos. Deixe "Detalhes dos jogos" como Público em Perfil > Privacidade.', 403);
  return games.map((g) => ({ appid: g.appid, nome: g.name || `App ${g.appid}`, minutos: g.playtime_forever || 0, ultimo: g.rtime_last_played || 0, icone: iconeApp(g.appid, g.img_icon_url) }));
}

/** Biblioteca da Familia Steam (nao documentado; precisa do token da sessao). */
export async function jogosDaFamilia({ token, steamid, fetchImpl = fetch }) {
  const g = await pedir(fetchImpl, url(`${API}/IFamilyGroupsService/GetFamilyGroupForUser/v1/`, { access_token: token, steamid }), 'Família Steam');
  const grupo = g?.response?.family_groupid;
  if (!grupo || g?.response?.is_not_member_of_any_group) return { grupo: null, jogos: [] };
  const j = await pedir(fetchImpl, url(`${API}/IFamilyGroupsService/GetSharedLibraryApps/v1/`, { access_token: token, family_groupid: grupo, include_own: 1, include_excluded: 0, include_free: 0, include_non_games: 0, language: IDIOMA, steamid }), 'biblioteca da família');
  const apps = j?.response?.apps || [];
  return {
    grupo,
    jogos: apps.map((a) => ({ appid: a.appid, nome: a.name || `App ${a.appid}`, donos: (a.owner_steamids || []).map(String), minutos: Math.round((a.rt_playtime || 0) / 60), ultimo: a.rt_last_played || 0 })),
  };
}

/** Lista completa das conquistas de um jogo, ja em portugues quando a Steam tiver. */
export async function conquistasDoJogo({ chave, steamid, appid, fetchImpl = fetch }) {
  const [esquema, meu, global] = await Promise.all([
    pedir(fetchImpl, url(`${API}/ISteamUserStats/GetSchemaForGame/v2/`, { key: chave, appid, l: IDIOMA }), 'lista de conquistas', { aceitar: [400, 403] }),
    pedir(fetchImpl, url(`${API}/ISteamUserStats/GetPlayerAchievements/v1/`, { key: chave, steamid, appid, l: IDIOMA }), 'suas conquistas', { aceitar: [400, 403] }),
    pedir(fetchImpl, url(`${API}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/`, { gameid: appid }), 'raridade', { aceitar: [400, 403, 404] }).catch(() => null),
  ]);
  return juntarConquistas(esquema, meu, global);
}

/** Funcao pura: junta esquema + progresso do jogador + raridade global. */
export function juntarConquistas(esquema, meu, global) {
  const lista = esquema?.game?.availableGameStats?.achievements || [];
  const ps = meu?.playerstats || {};
  if (ps.success === false && /not public|private/i.test(ps.error || '')) throw new ErroSteam('Perfil privado: deixe "Detalhes dos jogos" como Público para ver as conquistas.', 403);
  const feitas = new Map((ps.achievements || []).map((a) => [a.apiname, a]));
  const raridade = new Map((global?.achievementpercentages?.achievements || []).map((a) => [String(a.name).toLowerCase(), Number(a.percent)]));
  const itens = lista.map((a) => {
    const p = feitas.get(a.name);
    return {
      api: a.name,
      nome: a.displayName || p?.name || a.name,
      descricao: a.description || p?.description || '',
      oculta: a.hidden === 1,
      icone: a.icon || null,
      iconeCinza: a.icongray || null,
      feita: p?.achieved === 1,
      quando: p?.unlocktime || 0,
      raridade: raridade.has(String(a.name).toLowerCase()) ? Math.round(raridade.get(String(a.name).toLowerCase()) * 10) / 10 : null,
    };
  });
  // a raridade ajuda a planejar: as mais comuns primeiro entre as que faltam
  itens.sort((a, b) => Number(a.feita) - Number(b.feita) || (b.raridade ?? -1) - (a.raridade ?? -1));
  return { jogo: esquema?.game?.gameName || ps.gameName || '', total: itens.length, feitas: itens.filter((i) => i.feita).length, itens };
}

/** So a contagem (uma chamada): para a varredura da biblioteca. */
export async function resumoConquistas({ chave, steamid, appid, fetchImpl = fetch }) {
  const j = await pedir(fetchImpl, url(`${API}/ISteamUserStats/GetPlayerAchievements/v1/`, { key: chave, steamid, appid }), 'suas conquistas', { aceitar: [400, 403] });
  const ps = j?.playerstats || {};
  if (ps.success === false) {
    if (/not public|private/i.test(ps.error || '')) throw new ErroSteam('Perfil privado.', 403);
    return { total: 0, feitas: 0 };
  }
  const a = ps.achievements || [];
  return { total: a.length, feitas: a.filter((x) => x.achieved === 1).length };
}

/** Insignias de jogo (nivel de cada uma). */
export async function insignias({ chave, steamid, fetchImpl = fetch }) {
  const j = await pedir(fetchImpl, url(`${API}/IPlayerService/GetBadges/v1/`, { key: chave, steamid }), 'insígnias');
  const r = j?.response || {};
  return { nivel: r.player_level ?? null, xp: r.player_xp ?? null, jogos: (r.badges || []).filter((b) => b.appid).map((b) => ({ appid: b.appid, nivel: b.level, foil: b.border_color === 1, xp: b.xp })) };
}

/** Inventario da Steam (app 753, contexto 6 = cartas, fundos, emoticons). Pagina da comunidade. */
export async function inventario({ steamid, fetchImpl = fetch, maxPaginas = 10 }) {
  const assets = [];
  const descricoes = [];
  let inicio;
  for (let p = 0; p < maxPaginas; p++) {
    const j = await pedir(fetchImpl, url(`${COMUNIDADE}/inventory/${steamid}/753/6`, { l: IDIOMA, count: 2000, start_assetid: inicio }), 'inventário');
    if (!j || j.success === false || j.success === 0) throw new ErroSteam('A Steam não mostrou o inventário. Deixe o Inventário como Público em Perfil > Privacidade.', 403);
    assets.push(...(j.assets || []));
    descricoes.push(...(j.descriptions || []));
    if (!j.more_items || !j.last_assetid) break;
    inicio = j.last_assetid;
  }
  return { assets, descricoes };
}

/** Funcao pura: so as cartas, agrupadas por jogo. */
export function agruparCartas({ assets, descricoes }) {
  const desc = new Map(descricoes.map((d) => [`${d.classid}_${d.instanceid}`, d]));
  const porJogo = new Map();
  for (const a of assets) {
    const d = desc.get(`${a.classid}_${a.instanceid}`);
    if (!d) continue;
    const tag = (cat) => (d.tags || []).find((t) => t.category === cat);
    if (tag('item_class')?.internal_name !== 'item_class_2') continue; // so cartas
    const appid = Number(d.market_fee_app) || 0;
    const foil = tag('cardborder')?.internal_name === 'cardborder_1';
    if (!porJogo.has(appid)) porJogo.set(appid, { appid, jogo: tag('Game')?.localized_tag_name || '', cartas: new Map() });
    const g = porJogo.get(appid);
    const chave = d.market_hash_name || d.name;
    const c = g.cartas.get(chave) || { nome: d.name, foil, img: d.icon_url ? `https://community.akamai.steamstatic.com/economy/image/${d.icon_url}/96fx96f` : null, qtd: 0 };
    c.qtd += Number(a.amount) || 1;
    g.cartas.set(chave, c);
  }
  return [...porJogo.values()]
    .map((g) => ({ ...g, jogo: g.jogo.replace(/ Trading Card$/i, ''), cartas: [...g.cartas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), total: [...g.cartas.values()].reduce((s, c) => s + c.qtd, 0) }))
    .sort((a, b) => b.total - a.total);
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function textoDeHtml(html) {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Funcao pura: cartas que tem e que faltam na pagina /gamecards/<appid> (HTML da comunidade). */
export function lerPaginaDeCartas(html) {
  const cartas = [];
  for (const parte of String(html).split('<div class="badge_card_set_card ').slice(1)) {
    const classe = parte.slice(0, parte.indexOf('"'));
    const img = /class="gamecard" src="([^"]+)"/.exec(parte)?.[1] || null;
    const i = parte.indexOf('badge_card_set_title ellipsis">');
    if (i < 0) continue;
    const titulo = divInteira(parte.slice(i + 'badge_card_set_title ellipsis">'.length));
    const qtd = /badge_card_set_text_qty">\((\d+)\)/.exec(titulo);
    const tem = !/unowned/.test(classe);
    cartas.push({ nome: textoDeHtml(titulo.replace(/<div class="badge_card_set_text_qty">[\s\S]*?<\/div>/, '')), img, tem, qtd: qtd ? Number(qtd[1]) : tem ? 1 : 0 });
  }
  return { cartas, faltam: cartas.filter((c) => !c.tem).length, total: cartas.length };
}

export async function cartasDoJogo({ steamid, appid, fetchImpl = fetch }) {
  const html = await pedir(fetchImpl, url(`${COMUNIDADE}/profiles/${steamid}/gamecards/${appid}/`, { l: IDIOMA }), 'página de cartas', { texto: true });
  const r = lerPaginaDeCartas(html);
  if (!r.total) throw new ErroSteam('A Steam não mostrou a página de cartas deste jogo (perfil privado ou o jogo não tem cartas).', 404);
  return r;
}

/** Guias da comunidade de um jogo (Web API oficial, QueryFiles). */
export async function buscarGuias({ chave, appid, busca = '', fetchImpl = fetch }) {
  const j = await pedir(
    fetchImpl,
    url(`${API}/IPublishedFileService/QueryFiles/v1/`, { key: chave, query_type: busca ? 12 : 0, appid, filetype: TIPO_GUIAS, search_text: busca, numperpage: 20, return_short_description: 1, return_vote_data: 1, return_metadata: 0 }),
    'guias',
  );
  return (j?.response?.publishedfiledetails || []).map((g) => ({
    id: String(g.publishedfileid),
    titulo: g.title || '(sem título)',
    resumo: g.short_description || '',
    imagem: g.preview_url || null,
    votos: g.vote_data?.votes_up ?? null,
    nota: g.vote_data?.score != null ? Math.round(g.vote_data.score * 100) : null,
    atualizado: g.time_updated || 0,
    link: `${COMUNIDADE}/sharedfiles/filedetails/?id=${g.publishedfileid}`,
  }));
}

/** Funcao pura: secoes de um guia a partir do HTML da pagina dele. */
export function lerPaginaDeGuia(html) {
  const s = String(html);
  const titulo = textoDeHtml(/<div class="workshopItemTitle">([\s\S]*?)<\/div>/.exec(s)?.[1] || '');
  const secoes = [];
  for (const parte of s.split('<div class="subSection detailBox"').slice(1)) {
    const t = /<div class="subSectionTitle">([\s\S]*?)<\/div>/.exec(parte);
    const i = parte.indexOf('<div class="subSectionDesc">');
    if (i < 0) continue;
    secoes.push({ titulo: textoDeHtml(t?.[1] || ''), texto: textoDeHtml(divInteira(parte.slice(i + '<div class="subSectionDesc">'.length))) });
  }
  return { titulo, secoes: secoes.filter((x) => x.titulo || x.texto) };
}

/** Conteudo ate o </div> que fecha a div ja aberta (o texto do guia tem divs dentro). */
function divInteira(s) {
  let nivel = 1;
  const re = /<div\b|<\/div>/g;
  let m;
  while ((m = re.exec(s))) {
    nivel += m[0] === '</div>' ? -1 : 1;
    if (nivel === 0) return s.slice(0, m.index);
  }
  return s;
}

export async function lerGuia({ id, fetchImpl = fetch }) {
  if (!/^\d{1,20}$/.test(String(id))) throw new ErroSteam('Guia inválido.', 400);
  const html = await pedir(fetchImpl, url(`${COMUNIDADE}/sharedfiles/filedetails/`, { id }), 'guia', { texto: true });
  const g = lerPaginaDeGuia(html);
  if (!g.secoes.length) throw new ErroSteam('Não consegui ler o texto deste guia. Abra pelo link.', 422);
  return g;
}
