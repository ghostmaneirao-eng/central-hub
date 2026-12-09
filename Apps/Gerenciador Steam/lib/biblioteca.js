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

/** Limpa um filtro vindo da pagina (so os campos conhecidos). */
export function limparFiltro(f = {}) {
  return {
    origem: ['todos', 'meu', 'familia'].includes(f.origem) ? f.origem : 'todos',
    instalado: ['tanto', 'sim', 'nao'].includes(f.instalado) ? f.instalado : 'tanto',
    jogado: ['tanto', 'nunca', 'jogado'].includes(f.jogado) ? f.jogado : 'tanto',
    excluir: Array.isArray(f.excluir) ? [...new Set(f.excluir.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 5000) : [],
  };
}

/** Jogos que passam no filtro. */
export function filtrar(jogos, filtro) {
  const f = limparFiltro(filtro);
  const fora = new Set(f.excluir);
  return jogos.filter((j) => {
    if (fora.has(j.appid)) return false;
    if (f.origem !== 'todos' && j.origem !== f.origem) return false;
    if (f.instalado === 'sim' && !j.instalado) return false;
    if (f.instalado === 'nao' && j.instalado) return false;
    if (f.jogado === 'nunca' && j.minutos > 0) return false;
    if (f.jogado === 'jogado' && !j.minutos) return false;
    return true;
  });
}

/** Sorteia um jogo. `rng` injetavel para teste. */
export function sortear(lista, rng = Math.random) {
  if (!lista.length) return null;
  return lista[Math.min(lista.length - 1, Math.floor(rng() * lista.length))];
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
