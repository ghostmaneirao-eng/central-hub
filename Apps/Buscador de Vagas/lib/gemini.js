// Curriculo e carta pelo Gemini (plano gratis do Google AI Studio). Chave na variavel GEMINI_API_KEY do Windows.
// API conferida em 2026-11-26 (aistudio.google.com/api-reference/interactions-api/create-interaction):
// POST /v1beta/interactions, cabecalho x-goog-api-key, response_format {type, mime_type, schema}, texto em
// steps[tipo model_output].content[tipo text].text.
// No plano gratis o Google pode usar o que e enviado para melhorar os produtos: por isso o contato (telefone,
// e-mail) sai do curriculo antes de enviar e volta depois; e "store": false para nao guardar a conversa.
import { z } from 'zod';

export const URL_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/interactions';
// o primeiro e o melhor gratis; o segundo entra se o primeiro estiver no limite ou indisponivel
export const MODELOS_GEMINI = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
export const MARCA_CONTATO = '[CONTATO]';

const CONTATO = /(telefone|celular|whats|e-?mail|fone)\s*:|@[a-z0-9-]+\.[a-z]|\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/i;

/** Tira as linhas de contato do curriculo; a primeira vira a marca [CONTATO]. */
export function separarContato(curriculo = '') {
  const contato = [];
  const linhas = [];
  for (const l of String(curriculo).split(/\r?\n/)) {
    if (CONTATO.test(l)) {
      if (!contato.length) linhas.push(MARCA_CONTATO);
      contato.push(l.trim());
    } else linhas.push(l);
  }
  return { semContato: linhas.join('\n'), contato };
}

/** Devolve o contato no lugar da marca (no curriculo) e tira a marca da carta. */
export function devolverContato(texto, contato, { manter = true } = {}) {
  const bloco = manter ? contato.map((c) => c.replace(/\s+$/, '') + '  ').join('\n') : '';
  return String(texto).split(MARCA_CONTATO).join(bloco).replace(/\n{3,}/g, '\n\n');
}

/** Texto final de uma resposta da Interactions API. */
export function textoDaResposta(j) {
  const passos = (j?.steps || []).filter((s) => s.type === 'model_output');
  const ultimo = passos[passos.length - 1];
  return (ultimo?.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('');
}

export class ErroGemini extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
}

/**
 * Uma chamada. `schema` e o zod do formato esperado; volta o objeto ja validado.
 * Tenta o proximo modelo da lista em 429 (limite gratis), 404 (modelo saiu) ou 503.
 */
export async function chamarGemini({ sistema, pedido, schema, chave = process.env.GEMINI_API_KEY, fetchImpl = fetch, modelos = MODELOS_GEMINI }) {
  if (!chave) throw new ErroGemini('Defina a chave do Gemini na variável GEMINI_API_KEY do Windows e reabra o app.', 401);
  let ultimoErro;
  for (const model of modelos) {
    const r = await fetchImpl(URL_GEMINI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave, 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({ model, store: false, input: `${sistema}\n\n${pedido}`, response_format: { type: 'text', mime_type: 'application/json', schema: z.toJSONSchema(schema) } }),
      signal: AbortSignal.timeout(180000),
    });
    if ([404, 429, 503].includes(r.status)) {
      ultimoErro = new ErroGemini(r.status === 429 ? 'Limite grátis do Gemini atingido por agora. Tente mais tarde.' : `Gemini indisponível (${r.status}).`, r.status);
      continue;
    }
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new ErroGemini(r.status === 400 ? 'O Gemini recusou o pedido (400).' : 'Chave do Gemini inválida. Confira a GEMINI_API_KEY.', r.status);
    if (!r.ok) throw new ErroGemini(`Erro do Gemini (${r.status}).`, r.status);
    const j = await r.json();
    if (j.status && j.status !== 'completed') throw new ErroGemini(`O Gemini não terminou a resposta (${j.status}). Tente de novo.`, 502);
    let obj;
    try {
      obj = JSON.parse(textoDaResposta(j));
    } catch {
      throw new ErroGemini('Resposta do Gemini sem o formato esperado. Tente de novo.', 502);
    }
    const ok = schema.safeParse(obj);
    if (!ok.success) throw new ErroGemini('Resposta do Gemini sem o formato esperado. Tente de novo.', 502);
    return { dados: ok.data, modelo: j.model || model };
  }
  throw ultimoErro;
}
