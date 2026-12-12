// Conversa com a Steam: GetOwnedGames (Web API oficial, com a chave do usuario) e IFamilyGroupsService
// (nao documentado, so com o token da sessao, que expira).
// A chave e o token nunca entram em mensagem de erro nem em log: o erro fala do metodo, nao da URL.

const API = 'https://api.steampowered.com';
export const IDIOMA = 'brazilian';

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

async function pedir(fetchImpl, u, oQue) {
  let r;
  try {
    r = await fetchImpl(u, { headers: { 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5' }, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ErroSteam(`Sem resposta da Steam (${oQue}). Confira a internet.`, 503);
  }
  if (r.status === 429) throw new ErroSteam(`A Steam pediu para ir mais devagar (${oQue}). Tente daqui a pouco.`, 429);
  if (r.status === 401 || r.status === 403) throw new ErroSteam(`A Steam recusou (${oQue}): chave/token inválido ou perfil privado.`, r.status);
  if (!r.ok) throw new ErroSteam(`A Steam respondeu ${r.status} (${oQue}).`, r.status);
  try {
    return await r.json();
  } catch {
    throw new ErroSteam(`Resposta da Steam sem o formato esperado (${oQue}).`, 502);
  }
}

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

/** Nome e foto de quem e dono dos jogos da Familia (GetPlayerSummaries: chave ou token, ate 100 por vez). */
export async function perfis({ chave, token, steamids = [], fetchImpl = fetch }) {
  const ids = [...new Set(steamids.map(String))].filter((s) => /^\d{17}$/.test(s)).slice(0, 100);
  if (!ids.length || (!chave && !token)) return {};
  const j = await pedir(fetchImpl, url(`${API}/ISteamUser/GetPlayerSummaries/v2/`, { key: chave || undefined, access_token: chave ? undefined : token, steamids: ids.join(',') }), 'perfis da família');
  const saida = {};
  for (const p of j?.response?.players || []) saida[String(p.steamid)] = { nome: p.personaname || '', avatar: p.avatarmedium || p.avatarfull || p.avatar || null };
  return saida;
}
