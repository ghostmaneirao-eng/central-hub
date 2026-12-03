// Dados locais do app em dados/ (fora do Git, do .mrl e do cofre). A chave da Steam e o token da Familia
// ficam so em dados/config.json; a pagina nunca recebe os dois de volta, so "tem / nao tem".
import fs from 'node:fs';
import path from 'node:path';

/** Chave da Web API: 32 caracteres hexadecimais. */
export const chaveValida = (c) => /^[0-9A-F]{32}$/i.test(String(c || '').trim());
export const steamidValido = (s) => /^7656\d{13}$/.test(String(s || '').trim());

/**
 * Token da sessao para a Familia Steam. Aceita o token puro ou o JSON inteiro de
 * store.steampowered.com/pointssummary/ajaxgetasyncconfig (campo data.webapi_token).
 * Le a validade e o dono de dentro do JWT, sem verificar assinatura (so para avisar quando expira).
 */
export function lerToken(texto) {
  let t = String(texto || '').trim();
  if (t.startsWith('{')) {
    try {
      const j = JSON.parse(t);
      t = j?.data?.webapi_token || j?.webapi_token || '';
    } catch {
      return null;
    }
  }
  const partes = t.split('.');
  if (partes.length !== 3 || t.length > 4000) return null;
  try {
    const carga = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8'));
    return { token: t, expira: Number(carga.exp) || null, steamid: carga.sub ? String(carga.sub) : null };
  } catch {
    return null;
  }
}

export function createArmazem(pasta) {
  const arq = (n) => path.join(pasta, n);
  const ler = (n, padrao) => {
    try {
      return JSON.parse(fs.readFileSync(arq(n), 'utf8'));
    } catch (e) {
      // arquivo ilegivel (nao o que so nao existe): guarda uma copia antes que o proximo gravar o substitua
      if (e.code !== 'ENOENT') try { fs.copyFileSync(arq(n), arq(n) + '.bak'); } catch {}
      return padrao;
    }
  };
  const gravar = (n, v) => {
    fs.mkdirSync(path.dirname(arq(n)), { recursive: true });
    fs.writeFileSync(arq(n) + '.tmp', JSON.stringify(v, null, 1));
    fs.renameSync(arq(n) + '.tmp', arq(n));
  };
  return {
    config: () => ler('config.json', {}),
    salvarConfig: (c) => gravar('config.json', c),
    ler,
    gravar,
  };
}

/** O que a pagina pode ver da configuracao (sem chave nem token). */
export function configPublica(c = {}, agora = Date.now()) {
  const exp = c.familia?.expira ? c.familia.expira * 1000 : null;
  return {
    temChave: chaveValida(c.chave),
    steamid: c.steamid || null,
    familia: c.familia?.token ? { expira: exp, vencido: exp != null && exp < agora } : null,
    temGemini: Boolean(process.env.GEMINI_API_KEY),
  };
}

/** Aplica o que a pagina mandou. Devolve { config, erro }. */
export function aplicarConfig(atual = {}, corpo = {}) {
  const c = { ...atual };
  if (corpo.chave !== undefined) {
    const k = String(corpo.chave).trim();
    if (k === '') delete c.chave;
    else if (!chaveValida(k)) return { erro: 'A chave da Steam tem 32 letras e números. Copie de steamcommunity.com/dev/apikey.' };
    else c.chave = k.toUpperCase();
  }
  if (corpo.steamid !== undefined) {
    const s = String(corpo.steamid).trim();
    if (s && !steamidValido(s)) return { erro: 'SteamID64 inválido (17 dígitos, começa com 7656).' };
    c.steamid = s || undefined;
  }
  if (corpo.familia !== undefined) {
    if (String(corpo.familia).trim() === '') delete c.familia;
    else {
      const t = lerToken(corpo.familia);
      if (!t) return { erro: 'Não reconheci o token. Cole o texto inteiro da página ajaxgetasyncconfig (ou só o webapi_token).' };
      c.familia = t;
      if (!c.steamid && t.steamid && steamidValido(t.steamid)) c.steamid = t.steamid;
    }
  }
  return { config: c };
}
