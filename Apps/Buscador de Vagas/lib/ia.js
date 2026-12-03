// Curriculo e carta ajustados a cada vaga, pelo Gemini (gratis, lib/gemini.js) ou pela API do Claude.
// As chaves ficam com o usuario, em variaveis do Windows (GEMINI_API_KEY, ANTHROPIC_API_KEY); o app nao guarda nada.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { habilidadesInventadas } from './analise.js';
import { chamarGemini, devolverContato, ErroGemini, MARCA_CONTATO, separarContato } from './gemini.js';

export const MODELO_PADRAO = 'claude-opus-5-5';

export const Preparo = z.object({
  curriculo: z.string().describe('Curriculo completo em Markdown, ajustado a vaga'),
  carta: z.string().describe('Carta de apresentacao em texto corrido, 3 a 5 paragrafos curtos'),
  palavrasChave: z.array(z.string()).describe('Palavras-chave da vaga que o curriculo usa (so as verdadeiras para o candidato)'),
  melhorar: z.array(z.string()).describe('O que falta para o candidato ir melhor nesta vaga: habilidades, portfolio, ferramentas'),
  resumo: z.string().describe('Uma frase sobre o encaixe do candidato com a vaga'),
});

const SISTEMA = `Você ajusta currículos e escreve cartas de apresentação em português do Brasil para vagas de design gráfico, edição de vídeo e motion design.

Regra que não se quebra: use só fatos que estão no currículo do candidato. Não invente empresa, cargo, tempo de experiência, formação, cliente, número, prêmio, ferramenta ou habilidade. Se a vaga pede algo que o candidato não tem, não coloque no currículo nem na carta: ponha em "melhorar".

O que você pode fazer:
- reordenar e destacar o que o candidato já tem e que a vaga pede;
- reescrever o resumo e os tópicos com os termos que a vaga usa, quando forem verdade para o candidato (ex.: a vaga diz "motion graphics" e o currículo diz "Motion Graphics e animação 2D");
- cortar o que não ajuda nesta vaga;
- na carta, mostrar interesse real pela vaga e pela empresa com base no texto da vaga, citando o portfólio.

Formato: currículo em Markdown limpo (nome, contato, resumo, experiência, competências, ferramentas, formação, idiomas), sem tabelas e sem emojis, fácil de ler por sistemas de triagem (ATS). Mantenha os dados de contato exatamente como estão.`;

const SEM_CONTATO = `\n\nA linha ${MARCA_CONTATO} representa os dados de contato do candidato: deixe-a sozinha, logo abaixo do nome, sem mudar nada, e não a use na carta.`;

function montarPedido(vaga, perfil, curriculo) {
  return `CURRÍCULO DO CANDIDATO:
${curriculo}

PORTFÓLIO: ${perfil.portfolio || '(não informado)'}

VAGA: ${vaga.titulo}${vaga.empresa ? ` — ${vaga.empresa}` : ''}
Local/regime: ${[vaga.local, vaga.regime, vaga.contrato].filter(Boolean).join(' · ') || 'não informado'}
Descrição:
${(vaga.descricao || '').slice(0, 12000)}`;
}

async function prepararClaude({ vaga, perfil, client = new Anthropic(), modelo = MODELO_PADRAO }) {
  // fallback do lado do servidor (se o modelo recusar, outro continua) so na API oficial: gateways
  // como o OmniRoute (ANTHROPIC_BASE_URL) podem nao conhecer esse beta
  const fallback = viaGateway() ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
  const r = await client.beta.messages.parse({
    model: modelo,
    max_tokens: 16000,
    ...fallback,
    system: SISTEMA,
    messages: [{ role: 'user', content: montarPedido(vaga, perfil, perfil.curriculo) }],
    output_config: { effort: 'medium', format: betaZodOutputFormat(Preparo) },
  });
  if (r.stop_reason === 'refusal') throw new Error('O modelo recusou este pedido. Tente outra vaga ou edite o texto da vaga.');
  if (r.stop_reason === 'max_tokens') throw new Error('Resposta cortada no limite de tamanho. Tente de novo.');
  if (!r.parsed_output) throw new Error('Resposta sem o formato esperado. Tente de novo.');
  return { dados: r.parsed_output, modelo: r.model };
}

async function prepararGemini({ vaga, perfil, fetchImpl, chave }) {
  const { semContato, contato } = separarContato(perfil.curriculo);
  const { dados, modelo } = await chamarGemini({ sistema: SISTEMA + SEM_CONTATO, pedido: montarPedido(vaga, perfil, semContato), schema: Preparo, fetchImpl, chave });
  return { dados: { ...dados, curriculo: devolverContato(dados.curriculo, contato), carta: devolverContato(dados.carta, contato, { manter: false }) }, modelo };
}

/** Quem escreve: o escolhido no perfil; em "auto", o Gemini (gratis) se houver chave, senao o Claude. */
export function escolherProvedor(escolha = 'auto', env = process.env) {
  const tem = iaDisponivel(env);
  if (escolha === 'gemini' || escolha === 'claude') return escolha;
  return tem.gemini || !tem.claude ? 'gemini' : 'claude';
}

/** Uma chamada por vaga. `client`/`fetchImpl` podem ser trocados nos testes. */
export async function preparar({ vaga, perfil, provedor = escolherProvedor(perfil.ia), ...resto }) {
  const r = provedor === 'gemini' ? await prepararGemini({ vaga, perfil, ...resto }) : await prepararClaude({ vaga, perfil, ...resto });
  const avisos = habilidadesInventadas(`${r.dados.curriculo}\n${r.dados.carta}`, perfil.curriculo);
  return { ...r.dados, avisos, modelo: r.modelo, provedor, quando: new Date().toISOString() };
}

/** Quais IAs tem credencial (sem chamar nada). */
export function iaDisponivel(env = process.env) {
  return { gemini: Boolean(env.GEMINI_API_KEY), claude: Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN || env.ANTHROPIC_PROFILE) };
}

/** Endereco do gateway quando ANTHROPIC_BASE_URL aponta para outro lugar que nao a API oficial (ex.: OmniRoute). */
export function viaGateway(env = process.env) {
  try {
    const u = new URL(env.ANTHROPIC_BASE_URL);
    return u.hostname === 'api.anthropic.com' ? '' : u.origin;
  } catch {
    return '';
  }
}

/** Mensagem curta para os erros da API. */
export function explicarErro(e, env = process.env) {
  const gw = viaGateway(env);
  if (e instanceof ErroGemini) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return 'Chave da API do Claude inválida ou ausente. Defina ANTHROPIC_API_KEY no Windows e reabra o app.';
  if (e instanceof Anthropic.RateLimitError) return 'Limite de uso da API atingido. Espere um pouco e tente de novo.';
  if (e instanceof Anthropic.APIConnectionError)
    return gw ? `Sem conexão com ${gw} (o ANTHROPIC_BASE_URL do Windows manda as chamadas para lá). Abra esse gateway (OmniRoute) e tente de novo.` : 'Sem conexão com a API do Claude.';
  if (e instanceof Anthropic.APIError) return `Erro da API do Claude (${e.status}).`;
  return e?.message || String(e);
}
