// Funcoes puras da biblioteca: juntar a conta com a Familia, filtrar e sortear (roleta).

/** Uma lista so: os seus jogos + os da Familia que voce nao tem. */
export function juntar(meus = [], familia = [], instalados = new Set(), euSteamid = '', locais = []) {
  const mapa = new Map();
  for (const j of meus) mapa.set(j.appid, { ...j, origem: 'meu', donos: [], instalado: instalados.has(j.appid) });
  for (const f of familia) {
    if (mapa.has(f.appid)) continue;
    if (f.donos?.includes(String(euSteamid))) continue; // seu e nao veio no GetOwnedGames (raro): fica de fora para nao duplicar
    mapa.set(f.appid, { appid: f.appid, nome: f.nome, minutos: f.minutos || 0, ultimo: f.ultimo || 0, icone: null, origem: 'familia', donos: f.donos || [], instalado: instalados.has(f.appid) });
  }
  // sem a lista da Familia, o que so os arquivos deste PC conhecem e (quase sempre) da Familia: nao some da roleta
  for (const l of locais) if (!mapa.has(l.appid)) mapa.set(l.appid, { ...l, origem: 'familia', donos: [], instalado: instalados.has(l.appid) });
  return porNome([...mapa.values()]);
}

const porNome = (lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

/**
 * Biblioteca vista pelos arquivos locais (bot sem API). Sem a lista da Familia nao da para saber de quem e:
 * tudo fica "meu" e `incerta` avisa. Com a lista (token), o que tem dono e nao sou eu vira "familia".
 */
export function juntarLocal(locais = [], familia = null, instalados = new Set(), euSteamid = '') {
  const daFamilia = new Map((familia || []).map((f) => [f.appid, f]));
  const jogos = locais.map((j) => {
    const f = daFamilia.get(j.appid);
    const deOutro = f && f.donos?.length && !f.donos.includes(String(euSteamid));
    return { ...j, origem: deOutro ? 'familia' : 'meu', donos: f?.donos || [], instalado: instalados.has(j.appid) };
  });
  const aqui = new Set(locais.map((j) => j.appid));
  for (const f of familia || []) {
    if (aqui.has(f.appid) || f.donos?.includes(String(euSteamid))) continue;
    jogos.push({ appid: f.appid, nome: f.nome || `App ${f.appid}`, minutos: f.minutos || 0, ultimo: f.ultimo || 0, icone: null, origem: 'familia', donos: f.donos || [], instalado: instalados.has(f.appid) });
  }
  return { jogos: porNome(jogos), incerta: !familia };
}

const ids = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 5000) : []);
const SEIS_MESES = 182 * 24 * 3600;

/** Limpa um filtro vindo da pagina (so os campos conhecidos). */
export function limparFiltro(f = {}) {
  return {
    origem: ['todos', 'meu', 'familia'].includes(f.origem) ? f.origem : 'todos',
    instalado: ['tanto', 'sim', 'nao'].includes(f.instalado) ? f.instalado : 'tanto',
    jogado: ['tanto', 'nunca', 'jogado'].includes(f.jogado) ? f.jogado : 'tanto',
    excluir: ids(f.excluir),
    tempo: ['tanto', 'pouco', 'parado'].includes(f.tempo) ? f.tempo : 'tanto',
    favoritos: ids(f.favoritos),
    soFavoritos: f.soFavoritos === true,
    peso: ['igual', 'esquecidos'].includes(f.peso) ? f.peso : 'igual',
  };
}

/** Jogos que passam no filtro. */
export function filtrar(jogos, filtro, agora = Date.now() / 1000) {
  const f = limparFiltro(filtro);
  const fora = new Set(f.excluir);
  const fav = new Set(f.favoritos);
  return jogos.filter((j) => {
    if (fora.has(j.appid)) return false;
    if (f.origem !== 'todos' && j.origem !== f.origem) return false;
    if (f.instalado === 'sim' && !j.instalado) return false;
    if (f.instalado === 'nao' && j.instalado) return false;
    if (f.jogado === 'nunca' && j.minutos > 0) return false;
    if (f.jogado === 'jogado' && !j.minutos) return false;
    if (f.tempo === 'pouco' && !(j.minutos > 0 && j.minutos < 120)) return false; // comecou e largou: menos de 2 h
    if (f.tempo === 'parado' && !(j.ultimo > 0 && agora - j.ultimo > SEIS_MESES)) return false;
    if (f.soFavoritos && !fav.has(j.appid)) return false;
    return true;
  });
}

/** Sorteia um jogo. `rng` injetavel para teste. peso 'esquecidos': nunca jogado ou parado ha muito pesa mais. */
export function sortear(lista, rng = Math.random, peso = 'igual', agora = Date.now() / 1000) {
  if (!lista.length) return null;
  if (peso !== 'esquecidos') return lista[Math.min(lista.length - 1, Math.floor(rng() * lista.length))];
  const p = lista.map((j) => (!j.minutos ? 3 : !j.ultimo ? 1.5 : 1 + Math.min(2, (agora - j.ultimo) / (365 * 24 * 3600) * 2)));
  let r = rng() * p.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lista.length; i++) if ((r -= p[i]) < 0) return lista[i];
  return lista[lista.length - 1];
}

/** Ate `n` itens em ordem aleatoria (as capas que passam na fita). */
export function amostrar(lista, n, rng = Math.random) {
  const c = [...lista];
  const q = Math.min(n, c.length);
  for (let i = 0; i < q; i++) {
    const k = i + Math.floor(rng() * (c.length - i));
    [c[i], c[k]] = [c[k], c[i]];
  }
  return c.slice(0, q);
}
