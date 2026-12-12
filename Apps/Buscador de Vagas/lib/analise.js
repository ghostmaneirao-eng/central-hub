// Analise das vagas sem IA: habilidades pedidas, regime, salario, nivel, nota de compatibilidade (0-100),
// lacunas e juncao das repetidas. Tudo por regras explicaveis (cada ponto da nota tem um motivo).

/** Vocabulario da area: nome mostrado -> padroes (texto ja sem acento e minusculo). */
export const HABILIDADES = {
  'After Effects': [/after ?effects/, /\bae\b/],
  'Premiere Pro': [/premiere/],
  Photoshop: [/photoshop/],
  Illustrator: [/illustrator/],
  InDesign: [/indesign/],
  Figma: [/figma/],
  'Cinema 4D': [/cinema ?4d/, /\bc4d\b/],
  Blender: [/blender/],
  'DaVinci Resolve': [/davinci/],
  'Final Cut': [/final ?cut/],
  Audition: [/audition/],
  CapCut: [/capcut/],
  Canva: [/canva\b/],
  Lottie: [/lottie/],
  'HTML5 / banners': [/html5?/],
  'Motion Graphics': [/motion ?graphics?/, /motion design/, /\bmotion\b/],
  'Animação 2D': [/anima(cao|coes|r|tion)/, /\b2d\b/],
  '3D': [/\b3d\b/],
  'Edição de vídeo': [/edic(ao|oes) de video/, /editar videos?/, /video edit/, /montagem/, /\bediting\b/],
  'Color grading': [/color ?grad/, /correcao de cor/, /colorizac/],
  'Tracking / rotoscopia': [/tracking/, /rotosc/, /\bmocha\b/],
  Compositing: [/composit/],
  'Design gráfico': [/design grafico/, /graphic design/, /pecas graficas/],
  'Social media': [/social media/, /redes sociais/, /instagram/, /tiktok/, /reels/],
  'Vídeos curtos': [/videos? curtos?/, /short[- ]form/, /reels/, /shorts/],
  'Identidade visual': [/identidade (visual|grafica)/, /branding/, /brand identity/],
  'UI/UX': [/\bui\b/, /\bux\b/, /interface/],
  Tipografia: [/tipograf/, /typograph/],
  Storytelling: [/storytelling/, /narrativa/],
  'IA generativa': [/inteligencia artificial/, /\bia\b/, /\bai\b/, /generativ/, /midjourney/, /runway/, /firefly/],
  Inglês: [/ingles/, /english/],
  Espanhol: [/espanhol/, /spanish/],
  Portfólio: [/portfolio/, /behance/, /showreel/, /demo ?reel/],
};

export const semAcento = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Habilidades do vocabulario que aparecem no texto. */
export function habilidadesNoTexto(texto) {
  const t = semAcento(texto);
  return Object.keys(HABILIDADES).filter((h) => HABILIDADES[h].some((re) => re.test(t)));
}

/** Regime pelo texto quando a fonte nao diz. */
export function regimeDoTexto(texto) {
  const t = semAcento(texto);
  if (/hibrid|hybrid/.test(t)) return 'híbrido';
  if (/remot|home ?office|anywhere|trabalho a distancia/.test(t)) return 'remoto';
  if (/presencial|on-?site|in-?office/.test(t)) return 'presencial';
  return '';
}

/** Salario em reais escrito no texto ("R$ 3.500", "R$3.500,00 a R$ 4.000"). */
export function salarioDoTexto(texto) {
  const nums = [...String(texto).matchAll(/R\$\s*([\d.]+(?:,\d{2})?)/g)].map((m) => Number(m[1].replace(/\./g, '').replace(',', '.'))).filter((n) => n >= 500 && n < 200000);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums), moeda: 'BRL', periodo: 'mensal' };
}

export function nivelDoTexto(texto) {
  const t = semAcento(texto);
  if (/estagi|intern\b|trainee/.test(t)) return 'estágio';
  if (/junior|\bjr\b|entry/.test(t)) return 'júnior';
  if (/senior|\bsr\b|\blead\b|lider|head of|director|diretor|\bstaff\b|principal/.test(t)) return 'sênior';
  if (/pleno|\bmid\b|mid-level/.test(t)) return 'pleno';
  return '';
}

/** Chave para achar a mesma vaga em sites diferentes: cargo + empresa, sem acento, sem "(Remoto)" etc. */
export function chave(v) {
  const limpo = (s) =>
    semAcento(s)
      .replace(/\(.*?\)|\[.*?\]/g, ' ')
      .replace(/\b(remoto|remote|hibrido|hybrid|presencial|vaga|pcd|clt|pj)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  return `${limpo(v.titulo)}|${limpo(v.empresa)}`;
}

/** Id curto e estavel (mesma vaga = mesmo id entre buscas). */
export function idDe(v) {
  let h = 2166136261;
  for (const c of chave(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

/** Junta as listas sem repetidas; a repetida soma a fonte e preenche o que faltava. */
export function juntar(...listas) {
  const mapa = new Map();
  for (const v of listas.flat()) {
    if (!v?.titulo) continue;
    const k = chave(v);
    const ja = mapa.get(k);
    if (!ja) {
      mapa.set(k, { ...v, id: v.id || idDe(v), fontes: [...new Set([...(v.fontes || []), v.fonte].filter(Boolean))] });
      continue;
    }
    ja.fontes = [...new Set([...ja.fontes, ...(v.fontes || []), v.fonte].filter(Boolean))];
    for (const campo of ['url', 'logo', 'local', 'regime', 'contrato', 'salario', 'nivel', 'publicada']) if (!ja[campo] && v[campo]) ja[campo] = v[campo];
    if ((v.descricao || '').length > (ja.descricao || '').length) ja.descricao = v.descricao;
    for (const campo of ['status', 'preparo', 'candidatouEm', 'statusEm', 'encontradaEm']) if (v[campo] && !ja[campo]) ja[campo] = v[campo];
  }
  return [...mapa.values()];
}

const AREA = /design|motion|video|editor|edicao|anima|grafic|criativ|creative|social media/;
// "designer" de outras areas (produto/UX, engenharia, moda, interiores...)
const FORA_DA_AREA = /product designer|\bux\b|\bui\b|user experience|interior|electrical|mechanical|engineer|engenheir|\bcad\b|fashion|moda|instructional|research|landscape|architect|arquitet/;

/**
 * Nota de compatibilidade 0-100 com o perfil, com os motivos.
 * Habilidades 45 · cargo da area 20 · local/regime 20 · nivel 15.
 */
export function avaliar(vaga, perfil) {
  const texto = `${vaga.titulo}\n${vaga.descricao || ''}`;
  const pedidas = habilidadesNoTexto(texto);
  const minhas = new Set(perfil.habilidades || []);
  const tenho = pedidas.filter((h) => minhas.has(h));
  const faltam = pedidas.filter((h) => !minhas.has(h));
  const motivos = [];

  const pHab = pedidas.length ? Math.round((45 * tenho.length) / pedidas.length) : 25;
  motivos.push(pedidas.length ? `Você tem ${tenho.length} de ${pedidas.length} habilidades pedidas` : 'A vaga não lista habilidades claras');

  const cargo = semAcento(vaga.titulo);
  const pCargo = FORA_DA_AREA.test(cargo) ? 0 : AREA.test(cargo) ? 20 : AREA.test(semAcento(vaga.descricao || '')) ? 8 : 0;
  if (pCargo < 20) motivos.push(pCargo ? 'Cargo só em parte da área' : 'Cargo fora da sua área');

  const regime = vaga.regime || regimeDoTexto(texto);
  const prefs = perfil.preferencias || {};
  const cidade = semAcento(prefs.cidade || '').trim();
  const local = semAcento(`${vaga.local || ''} ${vaga.titulo}`);
  const internacional = vaga.fonte === 'Himalayas' || vaga.fonte === 'We Work Remotely';
  let pLocal = 0;
  if (regime === 'remoto') {
    // remota de fora so serve se aceita o Brasil (ou qualquer lugar); "Philippines", "USA Only" etc. nao
    const restrito = internacional && !/brazil|brasil|latam|latin america|south america|americas|anywhere|worldwide|qualquer/.test(semAcento(vaga.local || 'qualquer'));
    pLocal = restrito ? 4 : internacional ? (prefs.internacional === false ? 4 : 16) : 20;
    if (restrito) motivos.push('Remota, mas só para quem mora em outro país');
    else if (internacional) motivos.push('Remota internacional: pede inglês');
  } else if (cidade && local.includes(cidade)) {
    pLocal = prefs.presencial === false ? 6 : 18;
  } else {
    pLocal = regime ? 3 : 8;
    motivos.push(regime ? `${regime[0].toUpperCase() + regime.slice(1)} fora ${prefs.cidade ? `de ${prefs.cidade}` : 'da sua cidade'}` : 'Local não informado');
  }

  // o cargo manda; depois o nivel informado pelo site; por ultimo a descricao
  const nivel = nivelDoTexto(vaga.titulo) || nivelDoTexto(vaga.nivel || '') || nivelDoTexto(vaga.descricao || '');
  const meuNivel = perfil.nivel || 'júnior';
  const ordem = ['estágio', 'júnior', 'pleno', 'sênior'];
  const dist = nivel ? Math.abs(ordem.indexOf(nivel) - ordem.indexOf(meuNivel)) : 1;
  const pNivel = [15, 10, 4, 0][dist];
  if (dist >= 2) motivos.push(`Pede nível ${nivel}`);

  const nota = Math.max(0, Math.min(100, pHab + pCargo + pLocal + pNivel));
  // de onde veio cada ponto (a pagina mostra ao passar o mouse na nota)
  const partes = { habilidades: [pHab, 45], cargo: [pCargo, 20], local: [pLocal, 20], nivel: [pNivel, 15] };
  return { nota, partes, motivos, pedidas, tenho, faltam, regime, nivel, salario: vaga.salario || salarioDoTexto(vaga.descricao || '') };
}

/** O que mais aparece nas vagas e voce ainda nao tem (para estudar ou mostrar no portfolio). */
export function lacunasGerais(vagasAvaliadas, limite = 8) {
  const conta = new Map();
  for (const v of vagasAvaliadas) for (const h of v.analise?.faltam || []) conta.set(h, (conta.get(h) || 0) + 1);
  return [...conta.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([habilidade, vagas]) => ({ habilidade, vagas }));
}

/** Vaga colada pelo usuario (texto copiado do LinkedIn, Indeed etc.). 1a linha = cargo; "Empresa:" se houver. */
export function vagaColada({ texto = '', url = '', site = '' }) {
  const linhas = String(texto)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const empresa = (String(texto).match(/^\s*(?:empresa|company)\s*:\s*(.+)$/im) || [])[1] || '';
  let fonte = site || 'Colada';
  if (!site && url) {
    try {
      fonte = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      /* url invalida: fica "Colada" */
    }
  }
  return {
    fonte,
    titulo: (linhas[0] || 'Vaga colada').slice(0, 140),
    empresa: empresa.trim(),
    logo: '',
    url: /^https?:\/\//.test(url) ? url : '',
    local: '',
    regime: regimeDoTexto(texto),
    contrato: /\bpj\b/i.test(texto) ? 'PJ' : /\bclt\b/i.test(texto) ? 'CLT' : '',
    descricao: linhas.slice(1).join('\n'),
    publicada: new Date().toISOString(),
    salario: salarioDoTexto(texto),
  };
}

/**
 * Trava contra inventar experiencia: habilidades/ferramentas que aparecem no texto gerado e nao no curriculo
 * original. A IA e instruida a nao inventar; isto confere e avisa o usuario.
 */
export function habilidadesInventadas(textoGerado, curriculoOriginal) {
  const original = new Set(habilidadesNoTexto(curriculoOriginal));
  // citar o portfolio nao e afirmar uma habilidade
  return habilidadesNoTexto(textoGerado).filter((h) => !original.has(h) && h !== 'Portfólio');
}
