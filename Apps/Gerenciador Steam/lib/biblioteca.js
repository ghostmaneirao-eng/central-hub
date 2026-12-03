// Funcoes puras da biblioteca: juntar a conta com a Familia, filtrar e sortear (roleta), montar o checklist.

/** Uma lista so: os seus jogos + os da Familia que voce nao tem. */
export function juntar(meus = [], familia = [], instalados = new Set(), euSteamid = '') {
  const mapa = new Map();
  for (const j of meus) mapa.set(j.appid, { ...j, origem: 'meu', donos: [], instalado: instalados.has(j.appid) });
  for (const f of familia) {
    if (mapa.has(f.appid)) continue;
    if (f.donos?.includes(String(euSteamid))) continue; // seu e nao veio no GetOwnedGames (raro): fica de fora para nao duplicar
    mapa.set(f.appid, { appid: f.appid, nome: f.nome, minutos: f.minutos || 0, ultimo: f.ultimo || 0, icone: null, origem: 'familia', donos: f.donos || [], instalado: instalados.has(f.appid) });
  }
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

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
  return { jogos: jogos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), incerta: !familia };
}

export const FILTRO_PADRAO = {
  origem: 'todos', // todos | meu | familia
  instalado: 'tanto', // tanto | sim | nao
  jogado: 'tanto', // tanto | nunca | jogado
  horasMin: null,
  horasMax: null,
  conquistasMax: null, // % maxima ja feita (ex.: 80 = so jogos com ate 80% das conquistas)
  esconderCompletos: false, // 100% das conquistas
  soComConquistas: false,
  busca: '',
  excluir: [], // appids que nunca entram
};

const num = (v, min, max) => {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** Limpa um filtro vindo da pagina (so os campos conhecidos). */
export function limparFiltro(f = {}) {
  return {
    origem: ['todos', 'meu', 'familia'].includes(f.origem) ? f.origem : 'todos',
    instalado: ['tanto', 'sim', 'nao'].includes(f.instalado) ? f.instalado : 'tanto',
    jogado: ['tanto', 'nunca', 'jogado'].includes(f.jogado) ? f.jogado : 'tanto',
    horasMin: num(f.horasMin, 0, 100000),
    horasMax: num(f.horasMax, 0, 100000),
    conquistasMax: num(f.conquistasMax, 0, 100),
    esconderCompletos: Boolean(f.esconderCompletos),
    soComConquistas: Boolean(f.soComConquistas),
    busca: String(f.busca || '').slice(0, 80),
    excluir: Array.isArray(f.excluir) ? [...new Set(f.excluir.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 5000) : [],
  };
}

export const pct = (c) => (c && c.total ? Math.round((c.feitas / c.total) * 100) : null);

/** Jogos que passam no filtro. `conquistas` = { appid: {total, feitas} } (o que ja foi varrido). */
export function filtrar(jogos, filtro, conquistas = {}) {
  const f = limparFiltro(filtro);
  const fora = new Set(f.excluir);
  const busca = f.busca.toLocaleLowerCase('pt-BR');
  return jogos.filter((j) => {
    if (fora.has(j.appid)) return false;
    if (f.origem !== 'todos' && j.origem !== f.origem) return false;
    if (f.instalado === 'sim' && !j.instalado) return false;
    if (f.instalado === 'nao' && j.instalado) return false;
    if (f.jogado === 'nunca' && j.minutos > 0) return false;
    if (f.jogado === 'jogado' && !j.minutos) return false;
    const horas = (j.minutos || 0) / 60;
    if (f.horasMin != null && horas < f.horasMin) return false;
    if (f.horasMax != null && horas > f.horasMax) return false;
    const c = conquistas[j.appid];
    const p = pct(c);
    if (f.soComConquistas && !(c && c.total)) return false;
    if (f.esconderCompletos && p === 100) return false;
    if (f.conquistasMax != null && p != null && p > f.conquistasMax) return false;
    if (busca && !j.nome.toLocaleLowerCase('pt-BR').includes(busca)) return false;
    return true;
  });
}

/** Sorteia um jogo. `rng` injetavel para teste. */
export function sortear(lista, rng = Math.random) {
  if (!lista.length) return null;
  return lista[Math.min(lista.length - 1, Math.floor(rng() * lista.length))];
}

/**
 * Checklist de um jogo: os passos (seus e dos guias, marcados a mao) + as conquistas que faltam
 * (marcadas pela propria Steam). Progresso = itens feitos / itens.
 */
export function checklist(salvo = { passos: [] }, conquistas = null) {
  const passos = (salvo.passos || []).map((p) => ({ ...p, tipo: 'passo' }));
  const cq = (conquistas?.itens || []).map((c) => ({ id: `cq:${c.api}`, texto: c.nome, detalhe: c.descricao || (c.oculta ? 'Conquista oculta' : ''), feito: c.feita, tipo: 'conquista', raridade: c.raridade, icone: c.feita ? c.icone : c.iconeCinza }));
  const itens = [...passos, ...cq];
  const feitos = itens.filter((i) => i.feito).length;
  return { itens, feitos, total: itens.length, pct: itens.length ? Math.round((feitos / itens.length) * 100) : 0, faltamConquistas: cq.filter((c) => !c.feito).length };
}

let seq = 0;
const novoId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Muda o progresso salvo de um jogo. Funcao pura: devolve o novo objeto. */
export function mudarProgresso(salvo = { passos: [] }, acao = {}) {
  const passos = [...(salvo.passos || [])];
  const texto = (t) => String(t || '').trim().slice(0, 500);
  if (acao.tipo === 'adicionar' && texto(acao.texto)) passos.push({ id: novoId(), texto: texto(acao.texto), feito: false, de: 'meu' });
  else if (acao.tipo === 'importar' && Array.isArray(acao.passos)) {
    const ja = new Set(passos.map((p) => p.texto));
    for (const t of acao.passos.map(texto).filter(Boolean).slice(0, 200)) if (!ja.has(t) && ja.add(t)) passos.push({ id: novoId(), texto: t, feito: false, de: 'guia', guia: String(acao.guia || '').slice(0, 20), secao: String(acao.secao || '').slice(0, 120) });
  } else if (acao.tipo === 'marcar') return { ...salvo, passos: passos.map((x) => (x.id === acao.id ? { ...x, feito: Boolean(acao.feito) } : x)) };
  else if (acao.tipo === 'remover') return { ...salvo, passos: passos.filter((x) => x.id !== acao.id) };
  else if (acao.tipo === 'mover') {
    const i = passos.findIndex((x) => x.id === acao.id);
    const j = i + (acao.para === 'cima' ? -1 : 1);
    if (i >= 0 && j >= 0 && j < passos.length) [passos[i], passos[j]] = [passos[j], passos[i]];
  }
  return { ...salvo, passos };
}
