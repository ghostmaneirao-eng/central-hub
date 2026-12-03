// Traduz um guia para o portugues e tira dele os passos do checklist, pelo Gemini (plano gratis do Google AI
// Studio), com a mesma chave GEMINI_API_KEY e a mesma API do Buscador de Vagas (Interactions API, conferida
// la em 2026-11-26). So vai o texto publico do guia; nada da conta Steam. "store": false.

export const URL_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/interactions';
export const MODELOS_GEMINI = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
export const LIMITE_TEXTO = 30000; // caracteres do guia enviados; o resto fica so no link

const SCHEMA = {
  type: 'object',
  properties: {
    titulo: { type: 'string' },
    secoes: { type: 'array', items: { type: 'object', properties: { titulo: { type: 'string' }, texto: { type: 'string' } }, required: ['titulo', 'texto'] } },
    passos: { type: 'array', items: { type: 'object', properties: { secao: { type: 'string' }, texto: { type: 'string' } }, required: ['secao', 'texto'] } },
  },
  required: ['titulo', 'secoes', 'passos'],
};

const SISTEMA = `Você traduz guias de jogos da Steam para português do Brasil e monta um checklist.
Regras:
- Traduza títulos e textos de forma natural. Mantenha nomes próprios do jogo (personagens, itens, lugares, conquistas) como no original quando não houver nome oficial em português; comandos e códigos ficam iguais.
- Não invente nada que não esteja no guia. Não resuma as seções: traduza-as.
- "passos": ações concretas e verificáveis que o jogador marca quando fizer, na ordem do guia. Cada passo é descritivo e autossuficiente (1 a 3 frases): diga ONDE (capítulo, fase, mapa, menu), O QUE fazer e COMO saber que deu certo, e cite a conquista quando o passo liberar uma. Inclua comandos, itens e requisitos exatamente como no guia; avise se algo é perdível (missable) ou exige outra pessoa/coop. Ex.: "Capítulo 3, no porão da mansão: pegue a chave azul na estante da esquerda ANTES de enfrentar o chefe; se passar dele sem a chave, ela some e a conquista 'Colecionador' fica perdida até o próximo save." Sem passos genéricos ("divirta-se"). No máximo 80.
Responda só o JSON.`;

export function montarPedido(guia) {
  let usado = 0;
  const secoes = [];
  for (const s of guia.secoes) {
    if (usado >= LIMITE_TEXTO) break;
    const texto = s.texto.slice(0, LIMITE_TEXTO - usado);
    usado += texto.length;
    secoes.push({ titulo: s.titulo, texto });
  }
  return { pedido: JSON.stringify({ titulo: guia.titulo, secoes }), cortado: secoes.length < guia.secoes.length || usado >= LIMITE_TEXTO };
}

export function textoDaResposta(j) {
  const passos = (j?.steps || []).filter((s) => s.type === 'model_output');
  return (passos.at(-1)?.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('');
}

export function validar(obj) {
  if (!obj || typeof obj.titulo !== 'string' || !Array.isArray(obj.secoes) || !Array.isArray(obj.passos)) return null;
  const s = (x) => (typeof x === 'string' ? x : '');
  return {
    titulo: obj.titulo,
    secoes: obj.secoes.map((x) => ({ titulo: s(x?.titulo), texto: s(x?.texto) })),
    passos: obj.passos.map((x) => ({ secao: s(x?.secao), texto: s(x?.texto).trim() })).filter((x) => x.texto).slice(0, 80),
  };
}

export async function traduzirGuia(guia, { chave = process.env.GEMINI_API_KEY, fetchImpl = fetch, modelos = MODELOS_GEMINI } = {}) {
  if (!chave) throw Object.assign(new Error('Para traduzir, defina a chave grátis do Gemini na variável GEMINI_API_KEY do Windows e reabra o app.'), { status: 401 });
  const { pedido, cortado } = montarPedido(guia);
  let ultimo;
  for (const model of modelos) {
    const r = await fetchImpl(URL_GEMINI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave, 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({ model, store: false, input: `${SISTEMA}\n\n${pedido}`, response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA } }),
      signal: AbortSignal.timeout(180000),
    });
    if ([404, 429, 503].includes(r.status)) {
      ultimo = Object.assign(new Error(r.status === 429 ? 'Limite grátis do Gemini atingido por agora. Tente mais tarde.' : `Gemini indisponível (${r.status}).`), { status: r.status });
      continue;
    }
    if ([400, 401, 403].includes(r.status)) throw Object.assign(new Error(r.status === 400 ? 'O Gemini recusou o pedido (400).' : 'Chave do Gemini inválida. Confira a GEMINI_API_KEY.'), { status: r.status });
    if (!r.ok) throw Object.assign(new Error(`Erro do Gemini (${r.status}).`), { status: r.status });
    let obj;
    try {
      obj = validar(JSON.parse(textoDaResposta(await r.json())));
    } catch {
      obj = null;
    }
    if (!obj) throw Object.assign(new Error('Resposta do Gemini sem o formato esperado. Tente de novo.'), { status: 502 });
    return { ...obj, cortado, modelo: model };
  }
  throw ultimo;
}
