// Buscador de Vagas — pagina. Texto que vem dos sites entra sempre como texto (nunca innerHTML).
import { mdParaHtml } from './md.js';
import { atualizarLista } from './lista.js';

const $ = (id) => document.getElementById(id);
let E = null; // ultimo /api/estado
let filtro = 'todas';
let folhaAberta = null; // { tipo, id? }

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) n.append(f instanceof Node ? f : String(f));
  return n;
}

async function api(rota, corpo) {
  const r = await fetch(rota, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BV': '1' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

let toastT;
function aviso(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.add('hidden'), 4200);
}

async function copiar(texto, oque) {
  try {
    await navigator.clipboard.writeText(texto);
    aviso(`${oque} copiado.`);
    return true;
  } catch {
    aviso('Não deu para copiar: selecione o texto e use Ctrl+C.');
    return false;
  }
}

// ---------- formatos ----------
const MOEDA = { BRL: 'R$', USD: 'US$', EUR: '€', GBP: '£', CAD: 'CA$' };
function salarioTxt(s) {
  if (!s) return '';
  const f = (n) => (n >= 10000 ? `${Math.round(n / 1000)} mil` : n.toLocaleString('pt-BR'));
  const m = MOEDA[s.moeda] || s.moeda || '';
  const faixa = s.min && s.max && s.min !== s.max ? `${f(s.min)}–${f(s.max)}` : f(s.min || s.max);
  const per = { annual: '/ano', anual: '/ano', monthly: '/mês', mensal: '/mês', hourly: '/hora' }[s.periodo] || '';
  return `${m} ${faixa}${per}`;
}
const quando = (iso) => {
  if (!iso) return '';
  const d = Math.round((Date.now() - new Date(iso)) / 86400000);
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : d < 30 ? `há ${d} dias` : new Date(iso).toLocaleDateString('pt-BR');
};
const NOME_IA = { gemini: 'Gemini (grátis)', claude: 'Claude' };
const SEM_CHAVE = {
  gemini: 'Para esta parte, crie uma chave grátis no Google AI Studio, salve na variável GEMINI_API_KEY do Windows e reabra o app. A nota e a análise funcionam sem ela.',
  claude: 'Para esta parte, defina a chave da API do Claude na variável ANTHROPIC_API_KEY do Windows e reabra o app. A nota e a análise funcionam sem ela.',
};
const classeNota =(n) => (n >= 70 ? 'alta' : n >= 45 ? 'media' : 'baixa');

// ---------- nome surgindo ----------
function nomeSurgindo() {
  const alvo = $('nome');
  [...'Buscador de Vagas'].forEach((c, i) => alvo.append(el('span', { class: 'letra', style: `--i:${i}` }, c === ' ' ? ' ' : c)));
}

// ---------- filtros ----------
const FILTROS = [
  ['todas', 'Todas', (v) => v.status !== 'candidatei'],
  ['boas', 'Combinam', (v) => v.analise.nota >= 60 && v.status !== 'candidatei'],
  ['remotas', 'Remotas', (v) => v.analise.regime === 'remoto' && v.status !== 'candidatei'],
  ['salvas', 'Salvas', (v) => v.status === 'salva'],
  ['candidatei', 'Candidatei', (v) => v.status === 'candidatei'],
];

function desenharFiltros() {
  const nav = $('filtros');
  nav.replaceChildren(
    ...FILTROS.map(([id, nome, fn]) =>
      el(
        'button',
        {
          type: 'button',
          class: `pilula${filtro === id ? ' on' : ''}`,
          'aria-pressed': String(filtro === id),
          onclick: () => {
            filtro = id;
            desenhar();
          },
        },
        nome,
        ' ',
        el('em', {}, E.vagas.filter(fn).length),
      ),
    ),
  );
}

// ---------- lista ----------
function miniatura(v) {
  const letra = (v.empresa || v.titulo || '?').trim()[0]?.toUpperCase() || '?';
  const logo = /^https:\/\//.test(v.logo || '') ? v.logo : '';
  return el(
    'div',
    { class: 'mini' },
    logo ? el('img', { src: logo, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
    el('span', { class: 'mini-letra', 'aria-hidden': 'true' }, letra),
    el('span', { class: `nota ${classeNota(v.analise.nota)}`, style: `--n:${v.analise.nota}`, title: 'Compatibilidade com o seu perfil' }, el('b', {}, v.analise.nota)),
  );
}

function linha(v, i) {
  const a = v.analise;
  const sub = [v.empresa, v.local, a.regime, v.contrato, salarioTxt(a.salario), quando(v.publicada)].filter(Boolean).join(' · ');
  const preparada = Boolean(v.preparo);
  return el(
    'li',
    { class: 'vrow', style: `--i:${Math.min(i, 10)}` },
    /^https:\/\//.test(v.logo || '') ? el('div', { class: 'vrow-fundo', style: `background-image:url("${encodeURI(v.logo)}")`, 'aria-hidden': 'true' }) : null,
    miniatura(v),
    el(
      'button',
      { class: 'vrow-texto', type: 'button', onclick: () => abrirVaga(v.id), 'aria-label': `${v.titulo}, nota ${a.nota}. Ver análise` },
      el('span', { class: 'titulo' }, v.titulo),
      el('span', { class: 'sub' }, sub),
      el(
        'span',
        { class: 'selos' },
        (v.fontes || [v.fonte]).map((f) => el('i', { class: 'selo-fonte' }, f)),
        preparada ? el('i', { class: 'selo-ok' }, 'currículo pronto') : null,
        v.status === 'salva' ? el('i', { class: 'selo-ok' }, 'salva') : null,
        v.status === 'candidatei' ? el('i', { class: 'selo-ok' }, `candidatei ${quando(v.candidatouEm)}`) : null,
      ),
    ),
    el(
      'div',
      { class: 'vr-hover' },
      el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => abrirVaga(v.id, true) }, preparada ? 'Candidatar' : 'Preparar'),
      v.status === 'salva'
        ? el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, '') }, 'Tirar dos salvos')
        : el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, 'salva') }, 'Salvar'),
      el('button', { class: 'botao perigo', type: 'button', onclick: () => status(v.id, 'descartada'), 'aria-label': 'Descartar vaga' }, 'Descartar'),
    ),
  );
}

function desenharVazio(lista) {
  const vz = $('vazio');
  vz.classList.toggle('hidden', lista.length > 0);
  if (lista.length) return;
  if (!E.perfil.temCurriculo)
    vz.replaceChildren(el('p', {}, 'Comece pelo seu perfil: cole o currículo para a nota e o currículo de cada vaga saírem certos.'), el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: abrirPerfil }, 'Abrir perfil'));
  else if (!E.vagas.length)
    vz.replaceChildren(el('p', {}, 'Toque na lupa: eu procuro na Gupy, no Himalayas e no We Work Remotely e trago tudo para cá, sem repetidas.'), el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: buscar }, 'Buscar vagas'));
  else vz.replaceChildren(el('p', {}, filtro === 'candidatei' ? 'Quando você se candidatar, a vaga aparece aqui com a data.' : 'Nenhuma vaga neste filtro. Escolha "Todas" ou salve uma vaga para ela aparecer aqui.'));
}

function desenharLacunas() {
  const box = $('melhorar');
  box.classList.toggle('hidden', !E.lacunas.length || !E.perfil.temCurriculo);
  $('lacunas').replaceChildren(...E.lacunas.map((l) => el('li', { class: 'chip' }, l.habilidade, ' ', el('em', {}, `${l.vagas} ${l.vagas === 1 ? 'vaga' : 'vagas'}`))));
}

function desenharEstado() {
  const ocupado = E.buscando || E.preparando.length;
  $('ponto').className = ocupado ? 'ativo' : '';
  let frase;
  if (E.buscando) frase = 'Buscando na Gupy, Himalayas e We Work Remotely…';
  else if (E.preparando.length) frase = 'Escrevendo currículo e carta…';
  else if (!E.perfil.temCurriculo) frase = 'Falta o seu currículo no perfil';
  else if (E.ultimaBusca) frase = `${E.vagas.length} vagas · última busca ${new Date(E.ultimaBusca).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  else frase = `${E.vagas.length} vagas guardadas`;
  if (E.avisos.length && !E.buscando) frase += ` · ${E.avisos.length} site(s) não responderam`;
  $('estado').textContent = frase;
  $('b-buscar').classList.toggle('girando', E.buscando);
  $('selo-perfil').classList.toggle('hidden', E.perfil.temCurriculo);
}

function desenhar() {
  if (!E) return;
  const fn = FILTROS.find((f) => f[0] === filtro)[2];
  const lista = E.vagas.filter(fn);
  desenharFiltros();
  desenharLacunas();
  atualizarLista($('lista'), lista, {
    chave: (v) => v.id,
    assinatura: (v) => JSON.stringify([v.titulo, v.empresa, v.local, v.logo, v.status, Boolean(v.preparo), v.analise.nota, v.fontes, v.publicada, v.candidatouEm]),
    criar: linha,
  });
  desenharVazio(lista);
  desenharEstado();
  if (folhaAberta?.tipo === 'vaga') desenharVaga(folhaAberta.id, false);
}

async function carregar() {
  try {
    E = await api('/api/estado');
    desenhar();
  } catch (e) {
    $('estado').textContent = 'Sem conexão com o servidor do app.';
  }
}

async function buscar() {
  const p = api('/api/buscar', {});
  setTimeout(carregar, 150); // mostra "buscando"
  try {
    const r = await p;
    aviso(r.novas ? `${r.novas} vagas novas.` : 'Nenhuma vaga nova desde a última busca.');
  } catch (e) {
    aviso(e.message);
  }
  carregar();
}

async function status(id, s) {
  try {
    await api(`/api/vagas/${id}/status`, { status: s });
    if (s === 'descartada') {
      aviso('Vaga descartada.');
      if (folhaAberta?.id === id) fecharFolha();
    }
    carregar();
  } catch (e) {
    aviso(e.message);
  }
}

// ---------- folha ----------
let foco = null;
function abrirFolha(titulo, corpo, tipo, id) {
  foco = document.activeElement;
  folhaAberta = { tipo, id };
  $('folha-t').textContent = titulo;
  $('folha-corpo').replaceChildren(...[corpo].flat());
  $('folha').classList.remove('hidden');
  $('veu').classList.remove('hidden');
  $('folha').querySelector('#fechar').focus();
}
function fecharFolha() {
  folhaAberta = null;
  $('folha').classList.add('hidden');
  $('veu').classList.add('hidden');
  foco?.focus?.();
}

function chips(lista, classe) {
  return el('ul', { class: 'chips' }, lista.map((h) => el('li', { class: `chip ${classe}` }, h)));
}

let abaPreparo = 'curriculo';
function desenharVaga(id, rolarTopo = true) {
  const v = E.vagas.find((x) => x.id === id);
  if (!v) return fecharFolha();
  const a = v.analise;
  const ocupado = E.preparando.includes(v.id);
  const p = v.preparo;
  const bloco = [
    el(
      'div',
      { class: 'resumo-vaga' },
      el('span', { class: `nota grande ${classeNota(a.nota)}`, style: `--n:${a.nota}` }, el('b', {}, a.nota)),
      el('div', {}, el('p', { class: 'forte' }, [v.empresa, v.local].filter(Boolean).join(' · ') || v.fonte), el('p', { class: 'mut small' }, [a.regime, v.contrato, a.nivel, salarioTxt(a.salario) || 'salário não informado'].filter(Boolean).join(' · '))),
    ),
    el('ul', { class: 'motivos' }, a.motivos.map((m) => el('li', {}, m))),
    a.tenho.length ? [el('h3', {}, 'Você já tem'), chips(a.tenho, 'tem')] : null,
    a.faltam.length ? [el('h3', {}, 'A vaga pede e não está no seu currículo'), chips(a.faltam, 'falta')] : null,
    el('details', { class: 'descricao' }, el('summary', {}, 'Descrição da vaga'), el('p', { class: 'pre' }, v.descricao || 'Sem descrição.')),
    el('h3', { id: 'h-preparo' }, 'Currículo e carta para esta vaga'),
  ];
  if (!p) {
    bloco.push(
      el('p', { class: 'mut small' }, E.ia[E.ia.escolhida] ? `Eu reescrevo seu currículo com as palavras desta vaga e escrevo a carta, só com o que é verdade no seu currículo. Quem escreve: ${NOME_IA[E.ia.escolhida]}.` : SEM_CHAVE[E.ia.escolhida]),
      el('button', { class: 'botao primario vidro-azul', type: 'button', disabled: ocupado || !E.perfil.temCurriculo, onclick: () => prepararVaga(v.id) }, ocupado ? 'Escrevendo…' : 'Preparar currículo e carta'),
    );
  } else {
    const abas = [
      ['curriculo', 'Currículo'],
      ['carta', 'Carta'],
      ['melhorar', 'Para ir melhor'],
    ];
    const conteudo = {
      curriculo: () => el('div', { class: 'doc' }, Object.assign(document.createElement('div'), { innerHTML: mdParaHtml(p.curriculo) })),
      carta: () => el('div', { class: 'doc pre' }, p.carta),
      melhorar: () => el('ul', { class: 'motivos' }, (p.melhorar.length ? p.melhorar : ['Nada importante faltando.']).map((m) => el('li', {}, m))),
    };
    bloco.push(
      p.resumo ? el('p', { class: 'mut small' }, p.resumo) : null,
      p.avisos?.length ? el('p', { class: 'alerta' }, `Confira antes de enviar: o texto cita ${p.avisos.join(', ')}, que não está no seu currículo. Apague se não for verdade.`) : null,
      el(
        'div',
        { class: 'tabbar', role: 'tablist' },
        abas.map(([id2, nome]) =>
          el(
            'button',
            {
              type: 'button',
              role: 'tab',
              class: `pilula${abaPreparo === id2 ? ' on' : ''}`,
              'aria-selected': String(abaPreparo === id2),
              onclick: () => {
                abaPreparo = id2;
                desenharVaga(v.id, false);
              },
            },
            nome,
          ),
        ),
      ),
      conteudo[abaPreparo](),
      el(
        'div',
        { class: 'acoes' },
        el('button', { class: 'botao', type: 'button', onclick: () => copiar(p.curriculo, 'Currículo') }, 'Copiar currículo'),
        el('button', { class: 'botao', type: 'button', onclick: () => imprimir(p.curriculo) }, 'Salvar PDF'),
        el('button', { class: 'botao', type: 'button', onclick: () => copiar(p.carta, 'Carta') }, 'Copiar carta'),
        el('button', { class: 'botao', type: 'button', disabled: ocupado, onclick: () => prepararVaga(v.id) }, ocupado ? 'Escrevendo…' : 'Refazer'),
      ),
    );
  }
  const pdfBox = el('div', { class: 'acoes' });
  bloco.push(
    el('h3', {}, 'Currículo visual (PDF)'),
    el('p', { class: 'mut small' }, 'O seu currículo do editor, com o que esta vaga pede primeiro nas habilidades e ferramentas' + (p ? ' e o perfil da versão preparada.' : '.')),
    el(
      'div',
      { class: 'acoes' },
      el('button', { class: 'botao', type: 'button', onclick: (e) => pdfDaVaga(v, e.currentTarget, pdfBox) }, 'Gerar PDF para esta vaga'),
      el('a', { class: 'botao', href: `/api/cv/html?vaga=${encodeURIComponent(v.id)}` }, 'Baixar HTML'),
      el('button', { class: 'botao', type: 'button', onclick: abrirCurriculo }, 'Editar currículo'),
    ),
    pdfBox,
    el('h3', {}, 'Candidatura'),
    el('p', { class: 'mut small' }, 'Eu abro a vaga no navegador e copio a carta. O envio é seu: confira tudo, anexe o PDF do currículo e envie no site. Seu login fica só com você.'),
    el(
      'div',
      { class: 'acoes' },
      v.url ? el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => candidatar(v) }, 'Abrir vaga para me candidatar') : el('p', { class: 'mut small' }, 'Esta vaga não tem link.'),
      v.status === 'candidatei' ? el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, 'salva') }, 'Desfazer "candidatei"') : el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, 'candidatei') }, 'Já me candidatei'),
    ),
  );
  $('folha-t').textContent = v.titulo;
  const corpo = $('folha-corpo');
  const rolagem = corpo.scrollTop;
  corpo.replaceChildren(...bloco.flat(2).filter(Boolean));
  corpo.scrollTop = rolarTopo ? 0 : rolagem;
}

function abrirVaga(id, irParaPreparo = false) {
  abaPreparo = 'curriculo';
  abrirFolha('', [], 'vaga', id);
  desenharVaga(id);
  if (irParaPreparo) $('h-preparo')?.scrollIntoView({ block: 'start' });
}

async function prepararVaga(id) {
  E.preparando.push(id);
  desenhar();
  try {
    await api(`/api/vagas/${id}/preparar`, {});
    aviso('Currículo e carta prontos. Confira antes de usar.');
  } catch (e) {
    aviso(e.message);
  }
  carregar();
}

async function candidatar(v) {
  if (v.preparo) await copiar(v.preparo.carta, 'Carta');
  window.open(v.url, '_blank', 'noopener');
  const caixa = el(
    'div',
    { class: 'confirmar' },
    el('p', {}, 'Você enviou a candidatura no site?'),
    el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => status(v.id, 'candidatei').then(() => caixa.remove()) }, 'Sim, enviei'),
    el('button', { class: 'botao', type: 'button', onclick: () => caixa.remove() }, 'Ainda não'),
  );
  $('folha-corpo').append(caixa);
  caixa.scrollIntoView({ block: 'nearest' });
}

// ---------- curriculo visual ----------
async function abrirCurriculo() {
  if (folhaAberta) fecharFolha();
  const m = await import('./editor.js');
  m.abrirEditor({ api, aviso }).catch((e) => aviso(e.message));
}

async function pdfDaVaga(v, botao, box) {
  try {
    const m = await import('./editor.js');
    const r = await m.baixarPdf(v.id, botao, api);
    box.replaceChildren(
      el('a', { class: 'botao primario vidro-azul', href: r.url, target: '_blank', rel: 'noopener' }, 'Abrir PDF'),
      el('button', { class: 'botao', type: 'button', onclick: () => api('/api/cv/mostrar', { arquivo: r.arquivo }).catch((e) => aviso(e.message)) }, 'Mostrar na pasta'),
      el('p', { class: 'mut small' }, `${r.arquivo}: arraste para o site da vaga ou anexe no e-mail.`),
    );
  } catch (e) {
    if (/nome/.test(e.message)) return aviso(e.message);
    aviso('Não consegui gerar o PDF sozinho. Abri a impressão: escolha "Salvar como PDF".');
    (await import('./editor.js')).imprimirCV(v.id);
  }
}

function imprimir(md) {
  $('impressao').innerHTML = mdParaHtml(md);
  window.print();
}

// ---------- perfil ----------
function abrirPerfil() {
  const p = E.perfil;
  const pr = p.preferencias;
  const f = el(
    'form',
    { class: 'form', onsubmit: salvarPerfil },
    el('label', { for: 'f-cv' }, 'Seu currículo (cole o texto)'),
    el('textarea', { id: 'f-cv', name: 'curriculo', rows: '12', spellcheck: 'false', placeholder: 'Cole aqui o texto completo do seu currículo.' }),
    el('label', { for: 'f-port' }, 'Portfólio'),
    el('input', { id: 'f-port', name: 'portfolio', type: 'url', inputmode: 'url', autocomplete: 'url', placeholder: 'https://www.behance.net/…', value: p.portfolio }),
    el('div', { class: 'duas' }, el('div', {}, el('label', { for: 'f-cidade' }, 'Cidade'), el('input', { id: 'f-cidade', name: 'cidade', autocomplete: 'address-level2', value: pr.cidade || '' })), el('div', {}, el('label', { for: 'f-nivel' }, 'Seu nível'), el('select', { id: 'f-nivel', name: 'nivel' }, ['estágio', 'júnior', 'pleno', 'sênior'].map((n) => el('option', { value: n, selected: p.nivel === n }, n))))),
    el('fieldset', {}, el('legend', {}, 'Aceito vagas'), ...[
      ['remoto', 'Remotas no Brasil'],
      ['presencial', 'Híbridas ou presenciais na minha cidade'],
      ['internacional', 'Remotas de fora (em inglês)'],
    ].map(([k, t]) => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: k, checked: pr[k] !== false }), t))),
    el('label', { for: 'f-ia' }, 'Quem escreve currículo e carta'),
    el(
      'select',
      { id: 'f-ia', name: 'ia' },
      [
        ['auto', 'Automático (Gemini se houver chave, senão Claude)'],
        ['gemini', `Gemini, grátis${E.ia.gemini ? '' : ' (sem chave)'}`],
        ['claude', `Claude${E.ia.claude ? '' : ' (sem chave)'}`],
      ].map(([v, t]) => el('option', { value: v, selected: (p.ia || 'auto') === v }, t)),
    ),
    el('p', { class: 'mut small' }, 'No plano grátis do Gemini, o Google pode usar o que é enviado para melhorar os produtos dele. Por isso eu tiro telefone e e-mail do currículo antes de enviar e coloco de volta depois.'),
    p.habilidades.length ? [el('h3', {}, 'O que eu reconheço no seu currículo'), chips(p.habilidades, 'tem')] : null,
    el('div', { class: 'acoes' }, el('button', { class: 'botao primario vidro-azul', type: 'submit' }, 'Salvar perfil')),
  );
  f.querySelector('#f-cv').value = p.curriculo;
  abrirFolha('Seu perfil', f, 'perfil');
}

async function salvarPerfil(ev) {
  ev.preventDefault();
  const d = new FormData(ev.target);
  try {
    const r = await api('/api/perfil', {
      curriculo: d.get('curriculo'),
      portfolio: d.get('portfolio'),
      nivel: d.get('nivel'),
      ia: d.get('ia'),
      preferencias: { cidade: String(d.get('cidade') || '').trim() || '', remoto: d.has('remoto'), presencial: d.has('presencial'), internacional: d.has('internacional') },
    });
    aviso(`Perfil salvo. Reconheci ${r.habilidades.length} habilidades.`);
    await carregar();
    fecharFolha();
  } catch (e) {
    aviso(e.message);
  }
}

// ---------- colar vaga / outros sites ----------
function abrirColar() {
  const f = el(
    'form',
    {
      class: 'form',
      onsubmit: async (ev) => {
        ev.preventDefault();
        const d = new FormData(ev.target);
        try {
          const r = await api('/api/colar', { url: d.get('url'), texto: d.get('texto') });
          await carregar();
          abrirVaga(r.id);
          aviso('Vaga adicionada.');
        } catch (e) {
          aviso(e.message);
        }
      },
    },
    el('p', { class: 'mut small' }, 'Para LinkedIn, Indeed, Glassdoor, Catho e InfoJobs (que não deixam buscar automaticamente): abra a vaga, copie o texto todo e cole aqui. A primeira linha vira o cargo; uma linha "Empresa: …" vira a empresa.'),
    el('label', { for: 'c-url' }, 'Link da vaga'),
    el('input', { id: 'c-url', name: 'url', type: 'url', inputmode: 'url', autocomplete: 'off', placeholder: 'https://…' }),
    el('label', { for: 'c-txt' }, 'Texto da vaga'),
    el('textarea', { id: 'c-txt', name: 'texto', rows: '12', required: true, placeholder: 'Motion Designer Pleno\nEmpresa: …\nRequisitos: …' }),
    el('div', { class: 'acoes' }, el('button', { class: 'botao primario vidro-azul', type: 'submit' }, 'Adicionar vaga')),
  );
  abrirFolha('Colar vaga', f, 'colar');
}

let termoSites = 'motion designer';
function abrirSites() {
  const desenharSites = () =>
    $('folha-corpo').replaceChildren(
      el('p', { class: 'mut small' }, 'Estes sites não permitem busca automática. Eu abro a busca pronta; achou uma boa? Copie o texto e use "Colar vaga".'),
      el(
        'div',
        { class: 'tabbar' },
        Object.keys(E.links).map((t) =>
          el(
            'button',
            {
              type: 'button',
              class: `pilula${termoSites === t ? ' on' : ''}`,
              onclick: () => {
                termoSites = t;
                desenharSites();
              },
            },
            t,
          ),
        ),
      ),
      el('ul', { class: 'sites' }, (E.links[termoSites] || []).map((l) => el('li', {}, el('a', { class: 'botao', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.site)))),
      el('div', { class: 'acoes' }, el('button', { class: 'botao', type: 'button', onclick: abrirColar }, 'Colar vaga')),
    );
  abrirFolha('Outros sites', [], 'sites');
  desenharSites();
}

// ---------- ligar ----------
nomeSurgindo();
$('b-buscar').addEventListener('click', buscar);
$('b-colar').addEventListener('click', abrirColar);
$('b-sites').addEventListener('click', abrirSites);
$('b-perfil').addEventListener('click', abrirPerfil);
$('b-curriculo').addEventListener('click', abrirCurriculo);
$('fechar').addEventListener('click', fecharFolha);
$('veu').addEventListener('click', fecharFolha);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && folhaAberta) fecharFolha();
});
carregar();
setInterval(() => {
  if (E?.buscando || E?.preparando.length) carregar();
}, 2000);
