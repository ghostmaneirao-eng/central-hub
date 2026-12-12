// Onde as vagas vem. So busca sozinho onde o site permite (robots.txt e termos conferidos em 2026-11-26):
//  - Gupy: portal publico (portal.gupy.io, robots "Disallow:" vazio). Le o JSON que a propria pagina de busca traz.
//  - Himalayas: API publica de vagas remotas (himalayas.app/jobs/api, documentada para isso).
//  - We Work Remotely: feed RSS da categoria Design (robots libera tudo menos contas).
// LinkedIn, Indeed, Glassdoor, Catho, InfoJobs e os demais proibem coleta automatica: para eles o app so monta o
// link da busca pronta (abre no navegador) e importa a vaga que o usuario colar.

export const UA = 'BuscadorDeVagas/1.0 (uso pessoal; uma busca por vez)';

/** Termos de busca por idioma. */
export const TERMOS_PT = ['designer gráfico', 'motion designer', 'editor de vídeo'];
export const TERMOS_EN = ['motion designer', 'video editor', 'graphic designer'];

const tirarTags = (s = '') =>
  String(s)
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n[\s]*/g, '\n')
    .trim();
export { tirarTags };

const REGIME_GUPY = { remote: 'remoto', hybrid: 'híbrido', 'on-site': 'presencial', onsite: 'presencial' };

/** Gupy: pagina de busca -> vagas (JSON do __NEXT_DATA__). */
export function lerGupy(html) {
  const m = String(html).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  let d;
  try {
    d = JSON.parse(m[1]);
  } catch {
    return [];
  }
  const lista = d?.props?.pageProps?.initialJobList?.data || [];
  return lista.map((j) => ({
    fonte: 'Gupy',
    titulo: j.name,
    empresa: j.careerPageName || '',
    logo: j.careerPageLogo || '',
    url: j.jobUrl,
    local: [j.city, j.state].filter(Boolean).join(' – ') || (j.workplaceType === 'remote' ? 'Brasil' : ''),
    regime: REGIME_GUPY[j.workplaceType] || '',
    contrato: /legal_entity/.test(j.type || '') ? 'PJ' : /effective|clt/i.test(j.type || '') ? 'CLT' : '',
    descricao: tirarTags(j.description),
    publicada: j.publishedDate || '',
    salario: null,
  }));
}

/** Himalayas: resposta da API de busca -> vagas (todas remotas). */
export function lerHimalayas(json) {
  const jobs = json?.jobs || [];
  return jobs.map((j) => ({
    fonte: 'Himalayas',
    titulo: j.title,
    empresa: j.companyName || '',
    logo: j.companyLogo || '',
    url: j.applicationLink || j.guid || '',
    local: (j.locationRestrictions || []).join(', ') || 'Qualquer lugar',
    regime: 'remoto',
    contrato: j.employmentType || '',
    descricao: tirarTags(j.description || j.excerpt),
    publicada: j.pubDate ? new Date(j.pubDate * (j.pubDate < 1e12 ? 1000 : 1)).toISOString() : '',
    salario: j.minSalary || j.maxSalary ? { min: j.minSalary || null, max: j.maxSalary || null, moeda: j.currency || 'USD', periodo: j.salaryPeriod || '' } : null,
    nivel: (j.seniority || []).join(', '),
  }));
}

const tag = (item, nome) => {
  const m = item.match(new RegExp(`<${nome}>([\\s\\S]*?)</${nome}>`));
  return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : '';
};

/** We Work Remotely: RSS -> vagas. O titulo vem como "Empresa: Cargo". */
export function lerWwr(xml) {
  const itens = String(xml).match(/<item>[\s\S]*?<\/item>/g) || [];
  return itens.map((it) => {
    const bruto = tirarTags(tag(it, 'title'));
    const i = bruto.indexOf(': ');
    return {
      fonte: 'We Work Remotely',
      titulo: i > 0 ? bruto.slice(i + 2) : bruto,
      empresa: i > 0 ? bruto.slice(0, i) : '',
      logo: '',
      url: tag(it, 'link'),
      local: tirarTags(tag(it, 'region')) || 'Qualquer lugar',
      regime: 'remoto',
      contrato: tag(it, 'type'),
      descricao: tirarTags(tirarTags(tag(it, 'description'))),
      publicada: tag(it, 'pubDate') ? new Date(tag(it, 'pubDate')).toISOString() : '',
      salario: null,
    };
  });
}

/** So o que e da area (o feed de Design do WWR traz UX research, QA etc.). */
export const daArea = (v) => /design|motion|v[ií]deo|video|editor|edi[cç][aã]o|anima|grafic|gr[aá]fic|social media|criativ|creative/i.test(v.titulo);

/** Links das buscas prontas nos sites que nao permitem coleta. */
export function linksDeBusca(termo = 'motion designer', cidade = '') {
  const q = encodeURIComponent(termo);
  const slug = termo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return [
    { site: 'LinkedIn Vagas', url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=Brasil` },
    { site: 'Indeed', url: `https://br.indeed.com/jobs?q=${q}` },
    { site: 'Glassdoor', url: `https://www.glassdoor.com.br/Vaga/${slug}-vagas-SRCH_KO0,${termo.length}.htm` },
    { site: 'Catho', url: `https://www.catho.com.br/vagas/${slug}/` },
    { site: 'InfoJobs', url: `https://www.infojobs.com.br/empregos.aspx?palabra=${q}` },
    { site: 'Vagas.com', url: `https://www.vagas.com.br/vagas-de-${slug}` },
    { site: 'Trampos', url: `https://trampos.co/oportunidades?tr=${q}` },
    { site: 'Gupy (no site)', url: `https://portal.gupy.io/job-search/term=${q}` },
    cidade ? { site: `${cidade} no LinkedIn`, url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${encodeURIComponent(cidade)}` } : null,
  ].filter(Boolean);
}

/**
 * Busca em todas as fontes permitidas, uma requisicao por vez (educado com os sites).
 * Falha de uma fonte nao derruba as outras: vira aviso.
 */
export async function buscarTudo({ fetchImpl = fetch, termosPt = TERMOS_PT, termosEn = TERMOS_EN, log = () => {} } = {}) {
  const vagas = [];
  const avisos = [];
  const pegar = async (nome, url, tipo) => {
    try {
      const r = await fetchImpl(url, { headers: { 'User-Agent': UA, Accept: tipo === 'json' ? 'application/json' : '*/*' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return tipo === 'json' ? await r.json() : await r.text();
    } catch (e) {
      avisos.push(`${nome}: ${e.message}`);
      log(`${nome} falhou: ${e.message}`, 'warn');
      return null;
    }
  };
  for (const t of termosPt) {
    const h = await pegar('Gupy', `https://portal.gupy.io/job-search/term=${encodeURIComponent(t)}`, 'text');
    if (h) vagas.push(...lerGupy(h));
  }
  for (const t of termosEn) {
    const j = await pegar('Himalayas', `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(t)}`, 'json');
    if (j) vagas.push(...lerHimalayas(j).filter(daArea));
  }
  const x = await pegar('We Work Remotely', 'https://weworkremotely.com/categories/remote-design-jobs.rss', 'text');
  if (x) vagas.push(...lerWwr(x).filter(daArea));
  return { vagas, avisos };
}
