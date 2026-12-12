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

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Esconde com a animacao de saida (.saindo) e so depois aplica .hidden. */
function sair(n, depois) {
  if (n.classList.contains('hidden')) return depois?.();
  if (quieto()) {
    n.classList.add('hidden');
    return depois?.();
  }
  n.classList.add('saindo');
  n.addEventListener(
    'animationend',
    () => {
      if (!n.classList.contains('saindo')) return; // reaberto no meio da saida
      n.classList.remove('saindo');
      n.classList.add('hidden');
      depois?.();
    },
    { once: true },
  );
}
const mostrar = (n) => n.classList.remove('hidden', 'saindo');

let toastT;
/** Aviso curto. erro: anuncia na hora (role=alert); acao: { texto, fn } vira um botao (ex.: Desfazer). */
function aviso(msg, { erro = false, acao = null } = {}) {
  const t = $('toast');
  t.setAttribute('role', erro ? 'alert' : 'status');
  t.classList.toggle('erro', erro);
  t.replaceChildren(el('span', {}, msg));
  if (acao) t.append(el('button', { class: 'toast-acao', type: 'button', onclick: () => { clearTimeout(toastT); sair(t); acao.fn(); } }, acao.texto));
  mostrar(t);
  clearTimeout(toastT);
  toastT = setTimeout(() => sair(t), acao ? 6500 : 4200);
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
  [...'Radar de Vagas'].forEach((c, i) => alvo.append(el('span', { class: 'letra', style: `--i:${i}` }, c === ' ' ? ' ' : c)));
}

// ---------- filtros ----------
const EM_ANDAMENTO = ['candidatei', 'entrevista', 'resposta'];
const andando = (v) => EM_ANDAMENTO.includes(v.status);
const FILTROS = [
  ['todas', 'Todas', (v) => !andando(v)],
  ['boas', 'Combinam', (v) => v.analise.nota >= 60 && !andando(v)],
  ['remotas', 'Remotas', (v) => v.analise.regime === 'remoto' && !andando(v)],
  ['salvas', 'Salvas', (v) => v.status === 'salva'],
  ['andamento', 'Em andamento', andando],
];
const ETAPAS = [
  ['salva', 'Salva'],
  ['candidatei', 'Candidatei'],
  ['entrevista', 'Entrevista'],
  ['resposta', 'Resposta'],
];
const NOME_ETAPA = Object.fromEntries(ETAPAS);
const SETE_DIAS = 7 * 86400000;
/** Candidatou ou fez entrevista ha mais de 7 dias sem mudar: hora de dar retorno. */
const darRetorno = (v) => ['candidatei', 'entrevista'].includes(v.status) && Date.now() - Date.parse(v.statusEm || v.candidatouEm || 0) > SETE_DIAS;
const nova = (v) => v.encontradaEm && Date.now() - Date.parse(v.encontradaEm) < 86400000;

/** Numero que rola do valor antigo ate o novo (some com "reduzir movimento"). */
function contar(n, para) {
  const de = Number(n.dataset.v ?? para);
  n.dataset.v = para;
  if (de === para || quieto()) return void (n.textContent = para);
  const t0 = performance.now();
  const passo = (t) => {
    const p = Math.min(1, (t - t0) / 600);
    n.textContent = Math.round(de + (para - de) * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

function desenharFiltros() {
  const nav = $('filtros');
  if (!nav.children.length) {
    nav.append(
      el('span', { class: 'filtro-marca', 'aria-hidden': 'true' }),
      ...FILTROS.map(([id, nome]) =>
        el('button', { type: 'button', class: 'pilula', 'data-filtro': id, onclick: () => { filtro = id; desenhar(); } }, nome, ' ', el('em', {}, '0')),
      ),
    );
  }
  for (const [id, , fn] of FILTROS) {
    const b = nav.querySelector(`[data-filtro="${id}"]`);
    b.classList.toggle('on', filtro === id);
    b.setAttribute('aria-pressed', String(filtro === id));
    contar(b.querySelector('em'), E.vagas.filter(fn).length);
  }
  moverMarca();
}
/** O fundo da pilula ativa desliza ate a escolhida. */
function moverMarca() {
  const nav = $('filtros');
  const b = nav.querySelector('.pilula.on');
  const m = nav.querySelector('.filtro-marca');
  if (!b || !m) return;
  const primeira = !m.style.width;
  m.style.transition = primeira ? 'none' : '';
  Object.assign(m.style, { width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px`, transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)` });
}
addEventListener('resize', () => moverMarca());

// ---------- busca e ordem ----------
let termo = '';
let ordem = localStorage.getItem('bv-ordem') || 'nota';
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const valorSalario = (s) => (s ? (s.max || s.min || 0) * ({ annual: 1 / 12, anual: 1 / 12, hourly: 160 }[s.periodo] ?? 1) : -1);
const ORDENS = {
  nota: (a, b) => b.analise.nota - a.analise.nota,
  recentes: (a, b) => String(b.publicada || b.encontradaEm || '').localeCompare(String(a.publicada || a.encontradaEm || '')),
  salario: (a, b) => valorSalario(b.analise.salario) - valorSalario(a.analise.salario) || b.analise.nota - a.analise.nota,
};

// ---------- lista ----------
function miniatura(v) {
  const letra = (v.empresa || v.titulo || '?').trim()[0]?.toUpperCase() || '?';
  const logo = /^https:\/\//.test(v.logo || '') ? v.logo : '';
  const pt = v.analise.partes;
  const explica = pt ? `Habilidades ${pt.habilidades[0]}/45 · Cargo ${pt.cargo[0]}/20 · Local ${pt.local[0]}/20 · Nível ${pt.nivel[0]}/15` : 'Compatibilidade com o seu perfil';
  return el(
    'div',
    { class: 'mini' },
    logo ? el('img', { src: logo, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null,
    el('span', { class: 'mini-letra', 'aria-hidden': 'true' }, letra),
    el('span', { class: `nota ${classeNota(v.analise.nota)}`, style: `--n:${v.analise.nota}`, title: explica }, el('b', {}, v.analise.nota)),
  );
}

function linha(v, i) {
  const a = v.analise;
  const sub = [v.empresa, v.local, a.regime, v.contrato, salarioTxt(a.salario), quando(v.publicada)].filter(Boolean).join(' · ');
  const preparada = Boolean(v.preparo);
  return el(
    'li',
    { class: `vrow${chegaram.has(v.id) ? ' chegou' : ''}`, style: `--i:${Math.min(i, 10)}`, 'data-id': v.id },
    // o fundo desfocado da logo pesa: so nas primeiras linhas, que sao as vistas
    i < 20 && /^https:\/\//.test(v.logo || '') ? el('div', { class: 'vrow-fundo', style: `background-image:url("${encodeURI(v.logo)}")`, 'aria-hidden': 'true' }) : null,
    miniatura(v),
    el(
      'button',
      { class: 'vrow-texto', type: 'button', onclick: (e) => abrirVaga(v.id, false, e.currentTarget), 'aria-label': `${v.titulo}, nota ${a.nota}. Ver análise` },
      el('span', { class: 'titulo' }, v.titulo),
      el('span', { class: 'sub' }, sub),
      el(
        'span',
        { class: 'selos' },
        nova(v) && !v.status ? el('i', { class: 'selo-nova' }, 'nova') : null,
        (v.fontes || [v.fonte]).map((f) => el('i', { class: 'selo-fonte' }, f)),
        preparada ? el('i', { class: 'selo-ok' }, 'currículo pronto') : null,
        v.status === 'salva' ? el('i', { class: 'selo-ok' }, 'salva') : null,
        andando(v) ? el('i', { class: `selo-etapa e-${v.status}` }, `${NOME_ETAPA[v.status]} ${quando(v.statusEm || v.candidatouEm)}`) : null,
        darRetorno(v) ? el('i', { class: 'selo-retorno' }, 'dar retorno') : null,
      ),
    ),
    el(
      'div',
      { class: 'vr-hover' },
      el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: (e) => abrirVaga(v.id, true, e.currentTarget) }, preparada ? 'Candidatar' : 'Preparar'),
      v.status === 'salva'
        ? el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, '') }, 'Tirar dos salvos')
        : andando(v) ? null : el('button', { class: 'botao', type: 'button', onclick: () => status(v.id, 'salva') }, 'Salvar'),
      el('button', { class: 'botao perigo', type: 'button', onclick: () => descartar(v), 'aria-label': 'Descartar vaga' }, 'Descartar'),
    ),
  );
}

function esqueleto() {
  $('lista').replaceChildren(
    ...Array.from({ length: 5 }, (_, i) =>
      el('li', { class: 'vrow ja esqueleto', style: `--i:${i}`, 'aria-hidden': 'true' }, el('div', { class: 'mini sk' }), el('div', { class: 'sk-txt' }, el('i', { class: 'sk' }), el('i', { class: 'sk curto' }))),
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
  else if (termo) vz.replaceChildren(el('p', {}, `Nada com "${termo}" neste filtro.`), el('button', { class: 'botao', type: 'button', onclick: () => { $('busca').value = ''; termo = ''; desenhar(); } }, 'Limpar busca'));
  else vz.replaceChildren(el('p', {}, filtro === 'andamento' ? 'Quando você se candidatar, a vaga aparece aqui e segue as etapas: candidatei, entrevista, resposta.' : 'Nenhuma vaga neste filtro. Escolha "Todas" ou salve uma vaga para ela aparecer aqui.'));
}

function desenharLacunas() {
  const box = $('melhorar');
  box.classList.toggle('hidden', !E.lacunas.length || !E.perfil.temCurriculo);
  $('melhorar-n').textContent = `· ${E.lacunas.length} ${E.lacunas.length === 1 ? 'habilidade' : 'habilidades'} que faltam`;
  $('lacunas').replaceChildren(...E.lacunas.map((l) => el('li', { class: 'chip' }, l.habilidade, ' ', el('em', {}, `${l.vagas} ${l.vagas === 1 ? 'vaga' : 'vagas'}`))));
}

function desenharResumo() {
  const r = E.resumo;
  $('resumo').classList.toggle('hidden', !E.vagas.length);
  for (const id of ['ferramentas']) $(id).classList.toggle('hidden', !E.vagas.length);
  contar($('r-novas'), r.novasHoje);
  contar($('r-combinam'), r.combinam);
  contar($('r-andamento'), r.andamento);
  const al = E.alertas.length;
  $('auto').classList.toggle('hidden', !al);
  if (al) $('auto-txt').textContent = `${al} ${al === 1 ? 'vaga boa chegou' : 'vagas boas chegaram'} na busca automática.`;
}

function desenharEstado() {
  const ocupado = E.buscando || E.preparando.length;
  $('ponto').className = ocupado ? 'ativo' : '';
  let frase;
  if (E.buscando) frase = 'Buscando na Gupy, Himalayas e We Work Remotely…';
  else if (E.preparando.length) frase = 'Escrevendo currículo e carta…';
  else if (!E.perfil.temCurriculo) frase = 'Falta o seu currículo no perfil';
  else if (E.ultimaBusca) frase = `Última busca às ${new Date(E.ultimaBusca).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  else frase = `${E.vagas.length} vagas guardadas`;
  if (E.avisos.length && !E.buscando) frase += ` · ${E.avisos.length} site(s) não responderam`;
  $('estado').textContent = frase;
  const b = $('b-buscar');
  // a espera entre buscas aparece como um anel em volta da lupa
  const falta = Math.max(0, (E.proximaBusca || 0) - Date.now());
  b.classList.toggle('girando', E.buscando);
  b.classList.toggle('esperando', falta > 0 && !E.buscando);
  b.style.setProperty('--espera', String(falta / 120000));
  b.disabled = E.buscando || falta > 0;
  b.title = E.buscando ? 'Buscando…' : falta > 0 ? `Pode buscar de novo em ${Math.ceil(falta / 1000)} s` : 'Buscar vagas agora';
  $('selo-perfil').classList.toggle('hidden', E.perfil.temCurriculo);
}

function listaVisivel() {
  const fn = FILTROS.find((f) => f[0] === filtro)[2];
  const q = semAcento(termo.trim());
  return E.vagas.filter((v) => fn(v) && (!q || semAcento(`${v.titulo} ${v.empresa} ${v.local}`).includes(q))).sort(ORDENS[ordem]);
}

function desenhar() {
  if (!E) return;
  const lista = listaVisivel();
  desenharFiltros();
  desenharResumo();
  desenharLacunas();
  atualizarLista($('lista'), lista, {
    chave: (v) => v.id,
    assinatura: (v) => JSON.stringify([v.titulo, v.empresa, v.local, v.logo, v.status, v.statusEm, Boolean(v.preparo), v.analise.nota, v.fontes, v.publicada, nova(v), darRetorno(v)]),
    criar: linha,
  });
  desenharVazio(lista);
  desenharEstado();
  // a folha aberta so e redesenhada quando a vaga dela muda (antes fechava a descricao e pulava a rolagem a cada 2 s)
  if (folhaAberta?.tipo === 'vaga') {
    const v = E.vagas.find((x) => x.id === folhaAberta.id);
    if (assinaturaFolha(v) !== folhaAberta.k) desenharVaga(folhaAberta.id, false);
  }
}
const assinaturaFolha = (v) => JSON.stringify([v?.status, v?.statusEm, v?.preparo?.resumo, v?.preparo?.carta?.length, E.preparando.includes(v?.id)]);

let chegaram = new Set();
async function carregar() {
  try {
    const antes = E ? new Set(E.vagas.map((v) => v.id)) : null;
    E = await api('/api/estado');
    chegaram = antes ? new Set(E.vagas.filter((v) => !antes.has(v.id)).map((v) => v.id)) : new Set();
    desenhar();
  } catch {
    $('estado').textContent = 'Sem conexão com o servidor do app.';
  }
}

async function buscar() {
  const p = api('/api/buscar', {});
  setTimeout(carregar, 150); // mostra "buscando"
  try {
    const r = await p;
    aviso(r.novas ? `${r.novas} ${r.novas === 1 ? 'vaga nova' : 'vagas novas'}.` : 'Nenhuma vaga nova desde a última busca.');
  } catch (e) {
    aviso(e.message, { erro: true });
  }
  carregar();
}

async function status(id, s) {
  try {
    await api(`/api/vagas/${id}/status`, { status: s });
    carregar();
  } catch (e) {
    aviso(e.message, { erro: true });
  }
}

async function descartar(v) {
  const antes = v.status || '';
  await status(v.id, 'descartada');
  if (folhaAberta?.id === v.id) fecharFolha();
  aviso('Vaga descartada.', { acao: { texto: 'Desfazer', fn: () => status(v.id, antes) } });
}

// ---------- folha ----------
let foco = null;
function abrirFolha(titulo, corpo, tipo, id) {
  foco = document.activeElement;
  folhaAberta = { tipo, id };
  $('folha-t').textContent = titulo;
  $('folha-corpo').replaceChildren(...[corpo].flat());
  mostrar($('folha'));
  mostrar($('veu'));
  $('palco').inert = true; // o foco do Tab fica dentro da folha
  $('folha').querySelector('#fechar').focus();
}
function fecharFolha() {
  if (!folhaAberta) return;
  folhaAberta = null;
  $('palco').inert = false;
  sair($('folha'));
  sair($('veu'));
  foco?.isConnected ? foco.focus() : $('lista').querySelector('.vrow-texto')?.focus();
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
      el('span', { class: `nota grande ${classeNota(a.nota)}`, style: `--n:${a.nota}; view-transition-name: nota-vaga` }, el('b', {}, a.nota)),
      el('div', {}, el('p', { class: 'forte' }, [v.empresa, v.local].filter(Boolean).join(' · ') || v.fonte), el('p', { class: 'mut small' }, [a.regime, v.contrato, a.nivel, salarioTxt(a.salario) || 'salário não informado'].filter(Boolean).join(' · '))),
    ),
    // de onde vem a nota: uma barra por parte
    a.partes
      ? el(
          'ul',
          { class: 'partes', 'aria-label': 'De onde vem a nota' },
          [['habilidades', 'Habilidades'], ['cargo', 'Cargo'], ['local', 'Local'], ['nivel', 'Nível']].map(([k, nome], i) =>
            el('li', { style: `--i:${i}` }, el('span', {}, nome), el('span', { class: 'parte-barra' }, el('i', { style: `--v:${a.partes[k][0] / a.partes[k][1]}` })), el('b', {}, `${a.partes[k][0]}/${a.partes[k][1]}`)),
          ),
        )
      : null,
    el('ul', { class: 'motivos' }, a.motivos.map((m) => el('li', {}, m))),
    a.tenho.length ? [el('h3', {}, 'Você já tem'), chips(a.tenho, 'tem')] : null,
    a.faltam.length ? [el('h3', {}, 'A vaga pede e não está no seu currículo'), chips(a.faltam, 'falta')] : null,
    el('details', { class: 'descricao', open: descAberta, ontoggle: (e) => (descAberta = e.target.open) }, el('summary', {}, 'Descrição da vaga'), el('p', { class: 'pre' }, v.descricao || 'Sem descrição.')),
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
    el('div', { class: 'acoes' }, v.url ? el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => candidatar(v) }, 'Abrir vaga para me candidatar') : el('p', { class: 'mut small' }, 'Esta vaga não tem link.')),
    // funil: em que etapa esta (clicar na etapa atual volta uma)
    el(
      'ol',
      { class: 'funil', 'aria-label': 'Etapa da candidatura' },
      ETAPAS.map(([k, nome], i) => {
        const atual = ETAPAS.findIndex(([x]) => x === v.status);
        return el(
          'li',
          { class: i < atual ? 'feita' : i === atual ? 'agora' : '' },
          el('button', { type: 'button', 'aria-pressed': String(i === atual), onclick: () => status(v.id, i === atual ? (ETAPAS[i - 1]?.[0] ?? '') : k) }, el('i', {}), nome),
        );
      }),
    ),
    darRetorno(v) ? el('p', { class: 'alerta' }, `Faz mais de 7 dias sem notícia desde "${NOME_ETAPA[v.status].toLowerCase()}". Vale mandar uma mensagem curta perguntando do processo.`) : null,
  );
  $('folha-t').textContent = v.titulo;
  const corpo = $('folha-corpo');
  const rolagem = corpo.scrollTop;
  corpo.replaceChildren(...bloco.flat(2).filter(Boolean));
  corpo.scrollTop = rolarTopo ? 0 : rolagem;
  if (folhaAberta?.tipo === 'vaga') folhaAberta.k = assinaturaFolha(v);
}

let descAberta = false;
/** Abre a vaga; com `origem` (a linha clicada), a nota viaja da linha ate a folha (View Transitions). */
function abrirVaga(id, irParaPreparo = false, origem = null) {
  const abrir = () => {
    abaPreparo = 'curriculo';
    descAberta = false;
    abrirFolha('', [], 'vaga', id);
    desenharVaga(id);
    if (irParaPreparo) $('h-preparo')?.scrollIntoView({ block: 'start' });
  };
  const nota = origem?.closest?.('.vrow')?.querySelector('.nota');
  if (!document.startViewTransition || quieto() || !nota) return abrir();
  nota.style.viewTransitionName = 'nota-vaga';
  document.startViewTransition(() => {
    nota.style.viewTransitionName = '';
    abrir();
  });
}

async function prepararVaga(id) {
  E.preparando.push(id);
  desenhar();
  try {
    await api(`/api/vagas/${id}/preparar`, {});
    aviso('Currículo e carta prontos. Confira antes de usar.');
  } catch (e) {
    aviso(e.message, { erro: true });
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
  m.abrirEditor({ api, aviso }).catch((e) => aviso(e.message, { erro: true }));
}

async function pdfDaVaga(v, botao, box) {
  try {
    const m = await import('./editor.js');
    const r = await m.baixarPdf(v.id, botao, api);
    box.replaceChildren(
      el('a', { class: 'botao primario vidro-azul', href: r.url, target: '_blank', rel: 'noopener' }, 'Abrir PDF'),
      el('button', { class: 'botao', type: 'button', onclick: () => api('/api/cv/mostrar', { arquivo: r.arquivo }).catch((e) => aviso(e.message, { erro: true })) }, 'Mostrar na pasta'),
      el('p', { class: 'mut small' }, `${r.arquivo}: arraste para o site da vaga ou anexe no e-mail.`),
    );
  } catch (e) {
    if (/nome/.test(e.message)) return aviso(e.message, { erro: true });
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
    el('div', { class: 'duas' }, el('div', {}, el('label', { for: 'f-cidade' }, 'Cidade'), el('input', { id: 'f-cidade', name: 'cidade', autocomplete: 'address-level2', placeholder: 'Para vagas presenciais', value: pr.cidade || '' })), el('div', {}, el('label', { for: 'f-nivel' }, 'Seu nível'), el('select', { id: 'f-nivel', name: 'nivel' }, ['estágio', 'júnior', 'pleno', 'sênior'].map((n) => el('option', { value: n, selected: p.nivel === n }, n))))),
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
      preferencias: { cidade: String(d.get('cidade') || '').trim(), remoto: d.has('remoto'), presencial: d.has('presencial'), internacional: d.has('internacional') },
    });
    aviso(`Perfil salvo. Reconheci ${r.habilidades.length} habilidades.`);
    await carregar();
    fecharFolha();
  } catch (e) {
    aviso(e.message, { erro: true });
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
          aviso(e.message, { erro: true });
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
// busca e ordem
$('busca').addEventListener('input', (e) => {
  termo = e.target.value;
  desenhar();
});
$('ordem').value = ordem;
$('ordem').addEventListener('change', (e) => {
  ordem = e.target.value;
  localStorage.setItem('bv-ordem', ordem);
  desenhar();
});
// vagas boas da busca automatica
$('auto-ver').addEventListener('click', () => {
  filtro = 'boas';
  api('/api/alertas/visto', {}).then(carregar, () => {});
  desenhar();
  $('lista').scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' });
});
$('auto-fechar').addEventListener('click', () => api('/api/alertas/visto', {}).then(carregar, () => {}));

// atalhos: J/K anda, Enter abre, S salva, D descarta (com desfazer), / busca
const digitando = (n) => n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName));
function linhaAtual() {
  return document.activeElement?.closest?.('#lista .vrow');
}
function vagaDaLinha(li) {
  return li && E?.vagas.find((v) => v.id === li.dataset.id);
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && folhaAberta) return fecharFolha();
  if (e.key === 'Escape' && document.activeElement === $('busca')) return $('busca').blur();
  if (folhaAberta || e.ctrlKey || e.metaKey || e.altKey || digitando(e.target) || !$('editor').classList.contains('hidden')) return;
  const linhas = [...$('lista').querySelectorAll('.vrow:not(.esqueleto):not([data-saindo])')];
  const atual = linhaAtual();
  const k = e.key.toLowerCase();
  if (k === '/') {
    e.preventDefault();
    $('busca').focus();
  } else if (k === 'j' || k === 'k') {
    e.preventDefault();
    const i = linhas.indexOf(atual);
    const prox = linhas[i < 0 ? 0 : Math.max(0, Math.min(linhas.length - 1, i + (k === 'j' ? 1 : -1)))];
    prox?.querySelector('.vrow-texto').focus();
    prox?.scrollIntoView({ block: 'nearest', behavior: quieto() ? 'auto' : 'smooth' });
  } else if (k === 's' && atual) {
    const v = vagaDaLinha(atual);
    if (v && !andando(v)) status(v.id, v.status === 'salva' ? '' : 'salva').then(() => aviso(v.status === 'salva' ? 'Tirada dos salvos.' : 'Vaga salva.'));
  } else if (k === 'd' && atual) {
    const v = vagaDaLinha(atual);
    const vizinha = atual.nextElementSibling || atual.previousElementSibling;
    if (v) descartar(v).then(() => vizinha?.querySelector('.vrow-texto')?.focus());
  }
});

esqueleto();
carregar();
setInterval(() => {
  if (E?.buscando || E?.preparando.length) carregar();
  else if (E && $('b-buscar').classList.contains('esperando')) desenharEstado(); // anel da espera da lupa
}, 1000);
