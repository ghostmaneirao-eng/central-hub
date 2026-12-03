// Gerenciador Steam — pagina. Estado vem de /api/estado; cada vista busca o resto quando abre.
import { atualizarLista } from './lista.js';

const $ = (id) => document.getElementById(id);
let E = null;
let vista = 'biblioteca';
let jogoAtual = null; // { appid, nome, dados }
let abaJogo = 'checklist';
let ultimoFoco = null;
let cartas = null;
const biblio = { busca: '', origem: 'todos', ordem: 'nome', limite: 120 };
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v; // so com SVG fixo deste arquivo
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f.nodeType ? f : String(f));
  return n;
}

const capa = (appid) => `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
const img = (src, attrs = {}) => el('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove(), ...attrs });
const horas = (min) => (!min ? 'nunca jogado' : min < 60 ? `${min} min` : `${(min / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`);
const pct = (c) => (c && c.total ? Math.round((c.feitas / c.total) * 100) : null);
const data = (s) => (s ? new Date(s * 1000).toLocaleDateString('pt-BR') : '');

const SVG = {
  abrir: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  fora: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/></svg>',
  cima: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  baixo: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  lixo: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  jogo: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="13" r="1"/></svg>',
  dado: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/></svg>',
};
const icone = (n) => el('span', { 'aria-hidden': 'true', html: SVG[n] });

async function api(rota, corpo) {
  const r = await fetch(rota, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-GS': '1' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

function aviso(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => t.classList.add('hidden'), 4800);
}

function estadoDock(msg, ativo = false) {
  $('estado').textContent = msg;
  $('ponto').classList.toggle('ativo', ativo);
}

function carregando(msg) {
  return el('div', { class: 'carregando', role: 'status' }, el('span', { 'aria-hidden': 'true', html: SVG.jogo }), msg);
}
const vazio = (msg) => el('p', { class: 'vazio' }, msg);

/* ---------- folha ---------- */
function abrirFolha(titulo, ...conteudo) {
  ultimoFoco = document.activeElement;
  $('folha-t').textContent = titulo;
  $('folha-corpo').replaceChildren(...conteudo.flat(2).filter((n) => n != null && n !== false));
  $('folha').classList.remove('hidden');
  $('veu').classList.remove('hidden');
  $('folha-t').focus();
}
function fecharFolha() {
  $('folha').classList.add('hidden');
  $('veu').classList.add('hidden');
  ultimoFoco?.focus?.();
}

function anel(v, rotulo, cls = 'p') {
  return el('div', { class: `anel ${cls}`, style: `--v:${v ?? 0}`, role: 'img', 'aria-label': `${rotulo}: ${v ?? 0}%` }, el('b', {}, v == null ? '—' : `${v}`), el('small', {}, '%'));
}

/* ---------- biblioteca ---------- */
function jogosOrdenados() {
  const cq = E.conquistas || {};
  const b = biblio.busca.toLocaleLowerCase('pt-BR');
  let l = E.biblioteca.jogos.filter((j) => (biblio.origem === 'todos' || j.origem === biblio.origem || (biblio.origem === 'instalado' && j.instalado)) && (!b || j.nome.toLocaleLowerCase('pt-BR').includes(b)));
  const por = {
    nome: (a, z) => a.nome.localeCompare(z.nome, 'pt-BR'),
    horas: (a, z) => z.minutos - a.minutos,
    recentes: (a, z) => z.ultimo - a.ultimo,
    conquistas: (a, z) => (pct(cq[z.appid]) ?? -1) - (pct(cq[a.appid]) ?? -1),
  };
  return l.sort(por[biblio.ordem]);
}

function linhaJogo(j, i) {
  const c = E.conquistas?.[j.appid];
  const p = pct(c);
  const fora = E.roleta.filtro.excluir.includes(j.appid);
  return el(
    'li',
    { class: 'vrow', style: `--i:${Math.min(i, 12)}` },
    el('span', { class: 'fundo', style: `background-image:url("${capa(j.appid)}")`, 'aria-hidden': 'true' }),
    el('div', { class: 'mini', 'aria-hidden': 'true' }, el('span', { html: SVG.jogo }), img(capa(j.appid))),
    el(
      'button',
      { class: 'vrow-texto', type: 'button', onclick: () => abrirJogo(j) },
      el('span', { class: 'titulo' }, j.nome),
      el('span', { class: 'sub' }, [horas(j.minutos), c ? (c.total ? `${c.feitas}/${c.total} conquistas` : 'sem conquistas') : null].filter(Boolean).join(' · ')),
      el('span', { class: 'selos' }, j.origem === 'familia' ? el('span', { class: 'selo' }, 'Família') : null, j.instalado ? el('span', { class: 'selo feita' }, 'Instalado') : null, fora ? el('span', { class: 'selo neutro' }, 'Fora da roleta') : null),
    ),
    c && c.total ? anel(p, 'Conquistas') : null,
    el(
      'div',
      { class: 'vr-hover' },
      el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => abrirJogo(j) }, icone('abrir'), 'Abrir'),
      el('button', { class: 'botao', type: 'button', onclick: () => alternarExcluir(j.appid) }, icone('fora'), fora ? 'Voltar à roleta' : 'Tirar da roleta'),
    ),
  );
}

function vistaBiblioteca() {
  const v = $('v-biblioteca');
  if (!E.biblioteca.jogos.length) return v.replaceChildren(boasVindas());
  const lista = jogosOrdenados();
  const fam = E.biblioteca.familia;
  const b = E.biblioteca;
  const avisos = [
    b.fonte === 'bot' ? el('p', { class: 'aviso' }, `Biblioteca lida pelo bot nos arquivos da Steam deste PC${b.erroApi ? ` (a Web API falhou: ${b.erroApi})` : ' (sem a chave da Web API)'}. Horas jogadas valem para este PC.`) : null,
    b.origemIncerta ? el('p', { class: 'aviso' }, 'Sem o token da Família, o bot não sabe quais jogos são seus e quais são da Família: todos aparecem como "Meus". Cole o token em Configurar para separar.') : null,
    fam?.erro ? el('p', { class: 'aviso' }, fam.erro) : !fam?.ativa && !b.origemIncerta ? el('p', { class: 'aviso' }, 'Os jogos da Família Steam ainda não aparecem: cole o token da sessão em Configurar (engrenagem).') : null,
  ];
  const n = (o) => E.biblioteca.jogos.filter((j) => (o === 'instalado' ? j.instalado : j.origem === o)).length;
  const pil = (o, t) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(biblio.origem === o), onclick: () => ((biblio.origem = o), (biblio.limite = 120), vistaBiblioteca()) }, t, el('em', {}, o === 'todos' ? E.biblioteca.jogos.length : n(o)));
  const busca = el('input', { class: 'busca', type: 'search', placeholder: 'Buscar jogo', 'aria-label': 'Buscar jogo', value: biblio.busca, autocomplete: 'off', inputmode: 'search' });
  busca.addEventListener('input', () => {
    biblio.busca = busca.value;
    biblio.limite = 120;
    clearTimeout(busca.t);
    busca.t = setTimeout(() => {
      vistaBiblioteca();
      const b = document.querySelector('#v-biblioteca .busca');
      b.focus();
      b.setSelectionRange(b.value.length, b.value.length);
    }, 180);
  });
  const ordem = el('select', { class: 'sel', 'aria-label': 'Ordenar', onchange: (e) => ((biblio.ordem = e.target.value), vistaBiblioteca()) }, ...[['nome', 'Nome'], ['horas', 'Mais horas'], ['recentes', 'Jogados há pouco'], ['conquistas', '% de conquistas']].map(([k, t]) => el('option', { value: k, selected: biblio.ordem === k }, t)));
  // a mesma <ul> continua entre redesenhos: so entra, sai ou muda de lugar o que mudou
  let ul = null;
  if (lista.length) {
    ul = v.querySelector(':scope > ul.lista') || el('ul', { class: 'lista' });
    for (const li of ul.children) li.classList.add('ja'); // recolocar a lista reiniciaria a entrada
    atualizarLista(ul, lista.slice(0, biblio.limite).map((j, i) => [j, i]), {
      chave: ([j]) => String(j.appid),
      assinatura: ([j]) => JSON.stringify([j.nome, j.minutos, j.origem, j.instalado, E.conquistas?.[j.appid]?.feitas, E.conquistas?.[j.appid]?.total, E.roleta.filtro.excluir.includes(j.appid)]),
      criar: ([j, i]) => linhaJogo(j, i),
    });
  }
  v.replaceChildren(...[
    ...avisos,
    el('div', { class: 'barra-ferr' }, busca, ordem),
    el('nav', { class: 'filtros', 'aria-label': 'Origem' }, pil('todos', 'Todos'), pil('meu', 'Meus'), pil('familia', 'Família'), pil('instalado', 'Instalados')),
    ul || vazio('Nenhum jogo com esse nome.'),
    lista.length > biblio.limite ? el('button', { class: 'botao mais', type: 'button', onclick: () => ((biblio.limite += 240), vistaBiblioteca()) }, `Mostrar mais (${lista.length - biblio.limite})`) : null,
  ].filter(Boolean));
}

function boasVindas() {
  return el(
    'div',
    { class: 'cartao fosco' },
    el('h2', {}, 'Traga os seus jogos'),
    el('p', { class: 'mut' }, E.conta.steamid ? 'Toque em "Atualizar agora". Sem chave, o bot lê os jogos nos arquivos da Steam deste PC e as conquistas no seu perfil público. Com a chave da Web API (em Configurar) fica mais completo: nomes de conquistas em português e horas de todos os PCs.' : 'Não achei a Steam neste PC. Abra Configurar e informe a sua conta.'),
    el('div', { class: 'acoes' }, E.conta.steamid ? el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: atualizar }, 'Atualizar agora') : null, el('button', { class: 'botao', type: 'button', onclick: configurar }, 'Configurar')),
  );
}

async function alternarExcluir(appid) {
  const f = { ...E.roleta.filtro };
  f.excluir = f.excluir.includes(appid) ? f.excluir.filter((x) => x !== appid) : [...f.excluir, appid];
  const r = await api('/api/roleta', { filtro: f });
  E.roleta = r.roleta;
  desenhar();
}

/* ---------- roleta ---------- */
let sorteio = null;
function vistaRoleta() {
  const v = $('v-roleta');
  if (!E.biblioteca.jogos.length) return v.replaceChildren(boasVindas());
  const f = E.roleta.filtro;
  const muda = (campo, valor) => {
    E.roleta.filtro = { ...E.roleta.filtro, [campo]: valor };
    api('/api/roleta', { filtro: E.roleta.filtro }).catch((e) => aviso(e.message));
    vistaRoleta();
  };
  const grupo = (titulo, campo, opcoes) => el('fieldset', {}, el('legend', {}, titulo), el('div', { class: 'pilulas' }, opcoes.map(([k, t]) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(f[campo] === k), onclick: () => muda(campo, k) }, t))));
  const numero = (campo, rotulo, max) =>
    el('label', {}, rotulo, el('input', { type: 'number', min: 0, max, step: 1, inputmode: 'numeric', value: f[campo] ?? '', placeholder: '—', onchange: (e) => muda(campo, e.target.value === '' ? null : Number(e.target.value)) }));
  const caixa = (campo, rotulo) => el('label', { class: 'linha' }, el('input', { type: 'checkbox', checked: f[campo], onchange: (e) => muda(campo, e.target.checked) }), rotulo);
  const semContagem = !Object.keys(E.conquistas || {}).length;
  const pre = E.roleta.predefinicoes;
  const filtro = el(
    'div',
    { class: 'cartao fosco filtro' },
    el('h2', {}, 'O que pode sair'),
    grupo('De quem', 'origem', [['todos', 'Todos'], ['meu', 'Meus'], ['familia', 'Família']]),
    grupo('Instalado', 'instalado', [['tanto', 'Tanto faz'], ['sim', 'Só instalados'], ['nao', 'Não instalados']]),
    grupo('Já jogou', 'jogado', [['tanto', 'Tanto faz'], ['nunca', 'Nunca joguei'], ['jogado', 'Já joguei']]),
    el('fieldset', {}, el('legend', {}, 'Horas jogadas'), el('div', { class: 'par' }, numero('horasMin', 'mínimo', 100000), numero('horasMax', 'máximo', 100000))),
    el('fieldset', {}, el('legend', {}, 'Conquistas'), el('div', { class: 'par' }, numero('conquistasMax', 'até % feitas', 100)), caixa('esconderCompletos', 'Esconder os 100%'), caixa('soComConquistas', 'Só jogos com conquistas'), semContagem ? el('p', { class: 'mut small' }, 'Para filtrar por conquistas, conte-as antes (troféu no rodapé).') : null),
    f.excluir.length ? el('p', { class: 'mut small' }, `${f.excluir.length} jogo(s) fora da roleta. `, el('button', { class: 'botao', type: 'button', onclick: () => muda('excluir', []) }, 'Devolver todos')) : null,
    el(
      'fieldset',
      {},
      el('legend', {}, 'Predefinições'),
      pre.length ? el('div', { class: 'pilulas' }, pre.map((p, i) => el('button', { class: 'pilula', type: 'button', title: 'Usar', onclick: () => ((E.roleta.filtro = { ...p.filtro }), api('/api/roleta', { filtro: p.filtro }).catch((e) => aviso(e.message)), vistaRoleta()), oncontextmenu: (e) => (e.preventDefault(), salvarPre(pre.filter((_, k) => k !== i))) }, p.nome))) : el('p', { class: 'mut small' }, 'Salve este filtro para usar de novo.'),
      el(
        'form',
        { class: 'novo-passo', onsubmit: (e) => { e.preventDefault(); const nome = e.target.elements.nome.value.trim(); if (nome) salvarPre([...pre, { nome, filtro: f }]); } },
        el('input', { name: 'nome', type: 'text', placeholder: 'Nome (ex.: Curtinhos instalados)', 'aria-label': 'Nome da predefinição', autocomplete: 'off', maxlength: 40 }),
        el('button', { class: 'botao', type: 'submit' }, 'Salvar'),
      ),
      pre.length ? el('p', { class: 'mut small' }, 'Botão direito numa predefinição apaga.') : null,
    ),
  );
  const fita = el('div', { class: 'rolo-fita', id: 'fita' });
  const palco = el(
    'div',
    { class: 'cartao fosco', style: 'gap: var(--s4)' },
    el('div', { class: 'rolo fosco', 'aria-hidden': 'true' }, fita),
    el('button', { class: 'botao primario vidro-azul girar', type: 'button', id: 'girar', onclick: girar }, icone('dado'), 'Girar a roleta'),
    el('div', { id: 'resultado', 'aria-live': 'polite' }, sorteio ? resultado(sorteio) : el('p', { class: 'mut', style: 'text-align:center' }, 'Escolha os filtros e gire.')),
  );
  v.replaceChildren(el('div', { class: 'roleta-grade' }, filtro, palco));
  if (sorteio?.jogo) fita.replaceChildren(img(capa(sorteio.jogo.appid)));
}

async function salvarPre(predefinicoes) {
  const r = await api('/api/roleta', { predefinicoes });
  E.roleta = r.roleta;
  vistaRoleta();
}

function resultado({ jogo, candidatos }) {
  if (!jogo) return vazio('Nenhum jogo passa nesses filtros. Afrouxe algum.');
  const c = E.conquistas?.[jogo.appid];
  return el(
    'div',
    { class: 'sorteado' },
    img(capa(jogo.appid)),
    el(
      'div',
      { style: 'display:grid;gap:var(--s2)' },
      el('p', { class: 'mut small' }, `Saiu entre ${candidatos} jogo(s):`),
      el('h2', {}, jogo.nome),
      el('p', { class: 'mut small' }, [horas(jogo.minutos), jogo.origem === 'familia' ? 'da Família' : null, jogo.instalado ? 'instalado' : 'não instalado', c?.total ? `${c.feitas}/${c.total} conquistas` : null].filter(Boolean).join(' · ')),
      el(
        'div',
        { class: 'acoes' },
        el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => abrirJogo(jogo) }, 'Abrir o jogo aqui'),
        el('a', { class: 'botao', href: `steam://run/${jogo.appid}` }, jogo.instalado ? 'Jogar na Steam' : 'Instalar na Steam'),
        el('button', { class: 'botao', type: 'button', onclick: async () => { await alternarExcluir(jogo.appid); girar(); } }, 'Nunca mais sortear este'),
      ),
    ),
  );
}

/** Confete saindo do rolo quando o jogo e sorteado. */
function comemorar(origem) {
  if (reduzir.matches) return;
  const r = origem.getBoundingClientRect();
  const cores = ['#f0a93b', '#66c0f4', '#9be15d', '#ff6b8a', '#ffffff'];
  for (let i = 0; i < 40; i++) {
    const c = el('i', { class: 'confete', 'aria-hidden': 'true', style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${cores[i % cores.length]}` });
    document.body.append(c);
    const x = (Math.random() - 0.5) * r.width;
    const sobe = 60 + Math.random() * 140;
    const giro = (Math.random() - 0.5) * 900;
    c.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${x * 0.7}px, ${-sobe}px) rotate(${giro / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x}px, ${sobe}px) rotate(${giro}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
    ).onfinish = () => c.remove();
  }
}

async function girar() {
  const b = $('girar');
  if (b) b.disabled = true;
  try {
    const r = await api('/api/roleta', { filtro: E.roleta.filtro, sortear: true });
    sorteio = { jogo: r.sorteado, candidatos: r.candidatos };
    const fita = $('fita');
    if (!r.sorteado || !fita || reduzir.matches) return vistaRoleta();
    const pool = r.amostra.length ? r.amostra : [r.sorteado.appid];
    const ids = Array.from({ length: 34 }, () => pool[Math.floor(Math.random() * pool.length)]);
    ids.push(r.sorteado.appid, pool[0], pool[pool.length - 1]);
    fita.style.transition = 'none';
    fita.style.transform = 'translateX(0)';
    fita.replaceChildren(...ids.map((id) => img(capa(id), { loading: 'eager' })));
    const larg = 256 + 8;
    const meio = fita.parentElement.clientWidth / 2;
    const alvo = 34 * larg + 128 - meio + (Math.random() * 120 - 60);
    $('resultado').replaceChildren(el('p', { class: 'mut', style: 'text-align:center' }, 'Girando…'));
    void fita.offsetWidth;
    fita.style.transition = 'transform 4200ms cubic-bezier(0.08, 0.82, 0.08, 1)'; // freia devagar no fim
    fita.style.transform = `translateX(${-alvo}px)`;
    fita.addEventListener('transitionend', () => {
      const alvo = $('resultado');
      if (!alvo) return;
      alvo.replaceChildren(resultado(sorteio));
      comemorar(fita.parentElement);
    }, { once: true });
  } catch (e) {
    aviso(e.message);
  } finally {
    setTimeout(() => $('girar') && ($('girar').disabled = false), reduzir.matches ? 0 : 4200);
  }
}

/* ---------- cartas ---------- */
async function vistaCartas(novo = false) {
  const v = $('v-cartas');
  if (!E.conta.steamid) return v.replaceChildren(boasVindas());
  if (!cartas || novo) {
    v.replaceChildren(carregando('Lendo o seu inventário da Steam…'));
    try {
      cartas = await api('/api/cartas' + (novo ? '?novo=1' : ''));
    } catch (e) {
      return v.replaceChildren(el('div', { class: 'cartao fosco' }, el('p', {}, e.message), el('button', { class: 'botao', type: 'button', onclick: () => vistaCartas(true) }, 'Tentar de novo')));
    }
  }
  $('n-cartas').textContent = cartas.jogos.reduce((s, g) => s + g.total, 0) || '';
  const ins = new Map((cartas.insignias?.jogos || []).filter((b) => !b.foil).map((b) => [b.appid, b.nivel]));
  v.replaceChildren(...[
    el(
      'div',
      { class: 'cartao fosco' },
      el(
        'div',
        { class: 'resumo' },
        el('div', {}, el('b', {}, cartas.jogos.reduce((s, g) => s + g.total, 0)), el('span', {}, 'cartas no inventário')),
        el('div', {}, el('b', {}, cartas.jogos.length), el('span', {}, 'jogos com cartas')),
        cartas.insignias?.nivel != null ? el('div', {}, el('b', {}, cartas.insignias.nivel), el('span', {}, 'nível Steam')) : null,
        el('div', {}, el('b', {}, ins.size), el('span', {}, 'insígnias de jogo')),
      ),
      el('p', { class: 'mut small' }, 'Cartas que já viraram insígnia saem do inventário. Para ver as que faltam num jogo, abra o jogo e vá em Cartas.'),
    ),
    cartas.jogos.length
      ? el(
          'ul',
          { class: 'lista' },
          cartas.jogos.map((g, i) =>
            el(
              'li',
              { class: 'vrow', style: `--i:${Math.min(i, 12)}` },
              el('div', { class: 'mini', 'aria-hidden': 'true' }, el('span', { html: SVG.jogo }), img(capa(g.appid))),
              el('button', { class: 'vrow-texto', type: 'button', onclick: () => abrirJogo({ appid: g.appid, nome: g.jogo }, 'cartas') }, el('span', { class: 'titulo' }, g.jogo || `App ${g.appid}`), el('span', { class: 'sub' }, `${g.total} carta(s), ${g.cartas.length} diferente(s)${ins.has(g.appid) ? ` · insígnia nível ${ins.get(g.appid)}` : ''}`)),
              el('div', { class: 'vr-hover' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => abrirJogo({ appid: g.appid, nome: g.jogo }, 'cartas') }, 'Ver o que falta')),
            ),
          ),
        )
      : vazio('Nenhuma carta no inventário agora. Jogar jogos com cartas solta até metade da coleção.'),
  ].filter(Boolean));
}

/* ---------- jogo ---------- */
function abrirJogo(j, aba = 'checklist') {
  const doc = E.biblioteca.jogos.find((x) => x.appid === j.appid);
  jogoAtual = { appid: j.appid, nome: doc?.nome || j.nome || `App ${j.appid}`, jogo: doc || j, dados: null, guias: null, cartas: null };
  abaJogo = aba;
  const p = $('p-jogo');
  p.textContent = jogoAtual.nome.length > 28 ? jogoAtual.nome.slice(0, 27) + '…' : jogoAtual.nome;
  p.classList.remove('hidden');
  trocarVista('jogo');
  carregarJogo();
}

async function carregarJogo() {
  const alvo = jogoAtual;
  $('v-jogo').replaceChildren(carregando('Trazendo as conquistas…'));
  try {
    alvo.dados = await api(`/api/jogo?appid=${alvo.appid}`);
    if (alvo.dados.conquistas) E.conquistas[alvo.appid] = { total: alvo.dados.conquistas.total, feitas: alvo.dados.conquistas.feitas };
  } catch (e) {
    alvo.dados = { erro: e.message, checklist: { itens: [], feitos: 0, total: 0, pct: 0 } };
  }
  if (jogoAtual === alvo) vistaJogo();
}

function vistaJogo() {
  const v = $('v-jogo');
  const J = jogoAtual;
  if (!J) return v.replaceChildren(vazio('Abra um jogo pela Biblioteca, pela Roleta ou pelas Cartas.'));
  if (!J.dados) return;
  const d = J.dados;
  const cq = d.conquistas;
  const aba = (k, t) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(abaJogo === k), onclick: () => ((abaJogo = k), vistaJogo()) }, t);
  const corpo = { checklist: abaChecklist, conquistas: abaConquistas, guias: abaGuias, cartas: abaCartas }[abaJogo]();
  v.replaceChildren(...[
    el(
      'div',
      { class: 'cartao fosco capa-jogo' },
      img(capa(J.appid)),
      el(
        'div',
        { style: 'display:grid;gap:var(--s1)' },
        el('h2', {}, J.nome),
        el('p', { class: 'mut small' }, [J.jogo?.minutos != null ? horas(J.jogo.minutos) : null, J.jogo?.origem === 'familia' ? 'da Família' : null, cq ? (cq.total ? `${cq.feitas} de ${cq.total} conquistas · faltam ${cq.total - cq.feitas}` : 'sem conquistas') : null].filter(Boolean).join(' · ')),
        d.erro || d.erroConquistas ? el('p', { class: 'aviso' }, d.erro || d.erroConquistas) : null,
        el('div', { class: 'acoes' }, el('a', { class: 'botao', href: `steam://run/${J.appid}` }, 'Jogar na Steam'), el('a', { class: 'botao', href: `https://store.steampowered.com/app/${J.appid}/`, target: '_blank', rel: 'noopener' }, 'Loja')),
      ),
      anel(d.checklist.pct, 'Progresso do checklist', ''),
    ),
    el('nav', { class: 'filtros', 'aria-label': 'Partes do jogo' }, aba('checklist', 'Checklist'), aba('conquistas', `Conquistas${cq?.total ? ` ${cq.feitas}/${cq.total}` : ''}`), aba('guias', 'Guias'), aba('cartas', 'Cartas')),
    corpo,
  ].filter(Boolean));
}

async function mudarPasso(acao) {
  try {
    await api('/api/progresso', { appid: jogoAtual.appid, acao });
    await carregarJogo();
  } catch (e) {
    aviso(e.message);
  }
}

function abaChecklist() {
  const ck = jogoAtual.dados.checklist;
  const entrada = el('input', { type: 'text', placeholder: 'Novo passo (ex.: terminar o capítulo 2 sem morrer)', 'aria-label': 'Novo passo', autocomplete: 'off', maxlength: 500 });
  const add = (e) => {
    e.preventDefault();
    if (entrada.value.trim()) mudarPasso({ tipo: 'adicionar', texto: entrada.value });
  };
  const passos = ck.itens.filter((i) => i.tipo === 'passo');
  const faltam = ck.itens.filter((i) => i.tipo === 'conquista' && !i.feito);
  const linhaPasso = (p, i) =>
    el(
      'li',
      { class: `item${p.feito ? ' feito' : ''}` },
      el('input', { type: 'checkbox', checked: p.feito, 'aria-label': `Feito: ${p.texto}`, onchange: (e) => mudarPasso({ tipo: 'marcar', id: p.id, feito: e.target.checked }) }),
      el('div', { class: 'item-texto' }, el('b', {}, p.texto), p.de === 'guia' ? el('span', {}, `do guia${p.secao ? ` · ${p.secao}` : ''}`) : null),
      el(
        'div',
        { class: 'ctl' },
        i > 0 ? el('button', { class: 'botao icone', type: 'button', 'aria-label': 'Subir', onclick: () => mudarPasso({ tipo: 'mover', id: p.id, para: 'cima' }), html: SVG.cima }) : null,
        i < passos.length - 1 ? el('button', { class: 'botao icone', type: 'button', 'aria-label': 'Descer', onclick: () => mudarPasso({ tipo: 'mover', id: p.id, para: 'baixo' }), html: SVG.baixo }) : null,
        el('button', { class: 'botao icone', type: 'button', 'aria-label': 'Remover', onclick: () => mudarPasso({ tipo: 'remover', id: p.id }), html: SVG.lixo }),
      ),
    );
  return el(
    'div',
    { class: 'cartao fosco' },
    el('div', { class: 'cartao-topo' }, el('h2', {}, 'O que fazer'), el('p', { class: 'mut small num' }, `${ck.feitos} de ${ck.total} itens feitos`)),
    el('form', { class: 'novo-passo', onsubmit: add }, entrada, el('button', { class: 'botao primario vidro-azul', type: 'submit' }, 'Adicionar')),
    passos.length ? el('ul', { class: 'itens' }, passos.map(linhaPasso)) : el('p', { class: 'mut small' }, 'Sem passos ainda. Escreva os seus ou traga os de um guia (aba Guias).'),
    faltam.length ? [el('h3', {}, `Conquistas que faltam (${faltam.length}) · marcam sozinhas quando a Steam registra`), el('ul', { class: 'itens' }, faltam.slice(0, 200).map(linhaConquista))] : null,
  );
}

function linhaConquista(c) {
  const icn = c.tipo ? c.icone : c.feita ? c.icone : c.iconeCinza;
  return el(
    'li',
    { class: `item${c.feito || c.feita ? ' feito' : ''}` },
    icn ? img(icn) : el('span', { 'aria-hidden': 'true', html: SVG.jogo }),
    el('div', { class: 'item-texto' }, el('b', {}, c.texto || c.nome), el('span', {}, c.detalhe ?? (c.descricao || (c.oculta ? 'Conquista oculta: a Steam não mostra a descrição' : '')))),
    el('span', { class: 'selos' }, c.raridade != null ? el('span', { class: `selo${c.raridade < 10 ? ' raro' : ' neutro'}` }, `${c.raridade}% dos jogadores`) : null, c.quando ? el('span', { class: 'selo feita' }, data(c.quando)) : null),
  );
}

let filtroCq = 'faltam';
function abaConquistas() {
  const cq = jogoAtual.dados.conquistas;
  if (!cq) return vazio(jogoAtual.dados.erroConquistas || 'Sem dados de conquistas.');
  if (!cq.total) return vazio('Este jogo não tem conquistas na Steam.');
  const l = cq.itens.filter((c) => (filtroCq === 'todas' ? true : filtroCq === 'feitas' ? c.feita : !c.feita));
  const pil = (k, t, n) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(filtroCq === k), onclick: () => ((filtroCq = k), vistaJogo()) }, t, el('em', {}, n));
  return el(
    'div',
    { class: 'cartao fosco' },
    el('nav', { class: 'filtros' }, pil('faltam', 'Faltam', cq.total - cq.feitas), pil('feitas', 'Feitas', cq.feitas), pil('todas', 'Todas', cq.total)),
    el('p', { class: 'mut small' }, cq.fonte === 'bot' ? 'Lidas pelo bot no seu perfil público: nomes no idioma do jogo (com a chave da Web API vêm em português). As que faltam vêm das mais comuns para as mais raras.' : 'As que faltam vêm das mais comuns para as mais raras: comece por cima.'),
    l.length ? el('ul', { class: 'itens' }, l.map(linhaConquista)) : vazio(filtroCq === 'faltam' ? 'Nenhuma faltando. 100%!' : 'Nenhuma ainda.'),
  );
}

function abaGuias() {
  const J = jogoAtual;
  const caixa = el('div', { class: 'cartao fosco' });
  const busca = el('input', { class: 'busca', type: 'search', placeholder: 'Buscar nos guias (ex.: 100%, conquistas, chefe)', 'aria-label': 'Buscar nos guias', autocomplete: 'off' });
  const lista = el('div', {});
  async function buscar() {
    lista.replaceChildren(carregando('Buscando guias da comunidade…'));
    try {
      const r = await api(`/api/guias?appid=${J.appid}&q=${encodeURIComponent(busca.value)}`);
      J.guias = r.guias;
      lista.replaceChildren(
        r.guias.length
          ? el(
              'ul',
              { class: 'lista' },
              r.guias.map((g, i) =>
                el(
                  'li',
                  { class: 'vrow', style: `--i:${Math.min(i, 12)}` },
                  el('div', { class: 'mini', 'aria-hidden': 'true' }, el('span', { html: SVG.jogo }), g.imagem ? img(g.imagem) : null),
                  el('button', { class: 'vrow-texto', type: 'button', onclick: () => abrirGuia(g) }, el('span', { class: 'titulo' }, g.titulo), el('span', { class: 'sub' }, g.resumo.slice(0, 160)), el('span', { class: 'selos' }, g.votos != null ? el('span', { class: 'selo neutro' }, `${g.votos} 👍`) : null, J.dados.guias?.includes(g.id) ? el('span', { class: 'selo feita' }, 'no checklist') : null)),
                  el('div', { class: 'vr-hover' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => abrirGuia(g) }, 'Ler em português'), el('a', { class: 'botao', href: g.link, target: '_blank', rel: 'noopener' }, 'Original')),
                ),
              ),
            )
          : vazio('Nenhum guia achado. Tente outra busca.'),
      );
    } catch (e) {
      lista.replaceChildren(el('p', { class: 'aviso' }, e.message));
    }
  }
  busca.addEventListener('keydown', (e) => e.key === 'Enter' && buscar());
  caixa.append(el('div', { class: 'barra-ferr' }, busca, el('button', { class: 'botao', type: 'button', onclick: buscar }, 'Buscar')), lista);
  buscar();
  return caixa;
}

async function abrirGuia(g) {
  abrirFolha(g.titulo, carregando(E.config.temGemini ? 'Lendo e traduzindo o guia (pode levar um minuto)…' : 'Lendo o guia…'));
  try {
    const r = await api('/api/guia', { id: g.id });
    const t = r.traducao;
    const secoes = t ? t.secoes : r.original.secoes;
    const passos = t ? t.passos : [];
    $('folha-t').textContent = t?.titulo || r.original.titulo || g.titulo;
    $('folha-corpo').replaceChildren(
      ...[
        r.erroTraducao ? el('p', { class: 'aviso' }, `${r.erroTraducao} Mostrando o original.`) : null,
        t?.cortado ? el('p', { class: 'aviso' }, 'Guia muito longo: só a primeira parte foi traduzida. O resto está no original.') : null,
        passos.length
          ? el(
              'div',
              { class: 'passo-cfg' },
              el('h3', {}, `${passos.length} passos para o checklist`),
              el('ol', { class: 'passos-guia' }, passos.map((p) => el('li', {}, p.texto))),
              el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: async () => { await api('/api/progresso', { appid: jogoAtual.appid, acao: { tipo: 'importar', guia: g.id, passos: passos.map((p) => p.texto) } }); aviso('Passos adicionados ao checklist.'); fecharFolha(); abaJogo = 'checklist'; carregarJogo(); } }, 'Adicionar ao checklist'),
            )
          : null,
        el('div', { class: 'guia' }, secoes.flatMap((s) => [s.titulo ? el('h3', {}, s.titulo) : null, el('p', {}, s.texto)])),
        el('a', { class: 'botao', href: g.link, target: '_blank', rel: 'noopener' }, 'Abrir o guia original na Steam'),
      ].filter(Boolean),
    );
  } catch (e) {
    $('folha-corpo').replaceChildren(el('p', { class: 'aviso' }, e.message), el('a', { class: 'botao', href: g.link, target: '_blank', rel: 'noopener' }, 'Abrir o original na Steam'));
  }
}

function abaCartas() {
  const J = jogoAtual;
  const caixa = el('div', { class: 'cartao fosco' }, carregando('Lendo a página de cartas deste jogo…'));
  (J.cartas ? Promise.resolve(J.cartas) : api(`/api/cartas/jogo?appid=${J.appid}`))
    .then((r) => {
      J.cartas = r;
      caixa.replaceChildren(
        el('div', { class: 'cartao-topo' }, el('h2', {}, `${r.total - r.faltam} de ${r.total} cartas`), el('p', { class: 'mut small' }, r.faltam ? `faltam ${r.faltam} para a insígnia` : 'coleção completa: dá para criar a insígnia')),
        el('div', { class: 'cartas' }, r.cartas.map((c) => el('div', { class: `carta${c.tem ? '' : ' falta'}` }, c.img ? img(c.img) : null, el('span', {}, c.nome), el('b', {}, c.tem ? `×${c.qtd}` : 'falta')))),
        el('a', { class: 'botao', href: `https://steamcommunity.com/market/search?appid=753&category_753_Game%5B%5D=tag_app_${J.appid}&category_753_item_class%5B%5D=tag_item_class_2`, target: '_blank', rel: 'noopener' }, 'Ver as cartas no Mercado'),
      );
    })
    .catch((e) => caixa.replaceChildren(el('p', {}, e.message)));
  return caixa;
}

/* ---------- configurar ---------- */
function configurar() {
  const c = E.config;
  const erro = el('p', { class: 'erro', role: 'alert' });
  const chave = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: c.temChave ? 'Chave salva. Cole outra para trocar' : '32 letras e números', 'aria-label': 'Chave da Web API da Steam' });
  const sid = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', value: E.config.steamid || '', placeholder: E.conta.steamid ? `${E.conta.steamid} (achado na Steam deste PC)` : '7656…', 'aria-label': 'SteamID64' });
  const fam = el('textarea', { autocomplete: 'off', spellcheck: 'false', placeholder: 'Cole aqui o texto inteiro da página', 'aria-label': 'Token da Família Steam' });
  async function salvar(corpo, msg) {
    erro.textContent = '';
    try {
      E = await api('/api/config', corpo);
      aviso(msg);
      configurar();
      desenhar();
    } catch (e) {
      erro.textContent = e.message;
    }
  }
  const venc = c.familia?.expira ? new Date(c.familia.expira).toLocaleString('pt-BR') : null;
  const passos = (...itens) => el('ol', { class: 'passos-guia' }, itens.map((t) => el('li', {}, t)));
  const link = (href, t) => el('a', { href, target: '_blank', rel: 'noopener' }, t);
  const perfil = E.conta.steamid ? `https://steamcommunity.com/profiles/${E.conta.steamid}/edit/settings` : 'https://steamcommunity.com/my/edit/settings';
  abrirFolha(
    'Configurar',
    el('p', { class: 'small mut' }, 'O app já funciona sem nada disto: o bot lê os jogos nos arquivos da Steam deste PC e as conquistas e cartas no seu perfil público. Cada passo abaixo deixa tudo mais completo. Faça na ordem; leva uns 5 minutos.'),
    erro,
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '1. Deixe o perfil público (obrigatório para o bot)'),
      el('p', { class: 'small mut' }, 'Sem isso a Steam esconde as conquistas, as horas e as cartas, com ou sem chave.'),
      passos(
        el('span', {}, 'Abra ', link(perfil, 'as configurações de privacidade do seu perfil'), ' (entre na sua conta se pedir).'),
        'Em "Meu perfil", escolha Público.',
        'Em "Detalhes dos jogos", escolha Público. Deixe desmarcado "Sempre manter meu tempo de jogo total privado", senão as horas somem.',
        'Em "Inventário", escolha Público. É dele que vêm as cartas.',
        'A Steam salva sozinha. Volte aqui e toque em atualizar (seta no rodapé).',
      ),
    ),
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '2. Sua conta'),
      el('p', { class: 'small mut' }, E.conta.local ? `Achei a conta ${E.conta.nome || ''} (${E.conta.steamid}) na Steam deste PC. Só preencha abaixo se quiser ver outra conta.` : 'Não achei a Steam neste PC. Informe o SteamID64: são 17 dígitos que começam com 7656 e aparecem no link do seu perfil (steamcommunity.com/profiles/7656…). Se o seu link tem um nome em vez de número, procure o nome em steamid.io para achar o número.'),
      sid,
      el('button', { class: 'botao', type: 'button', onclick: () => salvar({ steamid: sid.value }, 'Conta salva.') }, 'Salvar conta'),
    ),
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '3. Chave da Web API da Steam (recomendado)'),
      c.temChave ? el('p', { class: 'ok-txt' }, 'Chave salva neste PC ✓') : null,
      el('p', { class: 'small mut' }, 'Com ela: conquistas com nome e descrição em português, horas somadas de todos os seus PCs, guias com nota e votos. É grátis e é só sua.'),
      passos(
        el('span', {}, 'Abra ', link('https://steamcommunity.com/dev/apikey', 'steamcommunity.com/dev/apikey'), ' e entre na sua conta.'),
        'Em "Domain Name" (nome do domínio), escreva localhost. Esse campo não muda nada para este app.',
        'Marque que concorda com os termos e toque em "Register". A Steam pode pedir a confirmação pelo app Steam Guard no celular.',
        'Aparece "Key:" seguida de 32 letras e números. Copie só esses 32 caracteres.',
        'Cole no campo abaixo e toque em "Salvar chave". Depois, toque em atualizar (seta no rodapé).',
      ),
      el('p', { class: 'small mut' }, 'A chave fica só em dados/config.json deste app: não vai para o Git, para os logs nem para a página. Não a mostre a ninguém; se vazar, revogue na mesma página.'),
      chave,
      el('div', { class: 'acoes' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => salvar({ chave: chave.value }, 'Chave salva.') }, 'Salvar chave'), c.temChave ? el('button', { class: 'botao', type: 'button', onclick: () => salvar({ chave: '' }, 'Chave apagada.') }, 'Apagar chave') : null),
    ),
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '4. Família Steam (para separar os jogos da Família)'),
      c.familia ? el('p', { class: c.familia.vencido ? 'erro' : 'ok-txt' }, c.familia.vencido ? `O token venceu em ${venc}. Repita os passos para colar um novo.` : `Token salvo, vale até ${venc} ✓`) : null,
      el('p', { class: 'small mut' }, 'A Steam não tem API pública para a Família. O app usa o token da sua sessão no navegador, que vence em cerca de 1 dia: quando vencer, os jogos continuam na lista e só a separação "Meus / Família" para de atualizar.'),
      passos(
        el('span', {}, 'No navegador, entre na sua conta em ', link('https://store.steampowered.com/', 'store.steampowered.com'), ' (precisa estar logado).'),
        el('span', {}, 'Na mesma janela, abra ', link('https://store.steampowered.com/pointssummary/ajaxgetasyncconfig', 'esta página do token'), '. Aparece um texto que começa com {"success":1,"data":{"webapi_token":"…'),
        'Selecione tudo (Ctrl+A), copie (Ctrl+C) e cole no campo abaixo (Ctrl+V). Pode colar o texto inteiro: o app acha o token sozinho.',
        'Toque em "Salvar token" e depois em atualizar (seta no rodapé).',
      ),
      el('p', { class: 'small mut' }, 'Quem tiver esse token age como você na Steam até ele vencer: não compartilhe e não cole em outro lugar. Ele fica só neste PC.'),
      fam,
      el('div', { class: 'acoes' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => salvar({ familia: fam.value }, 'Token salvo. Atualize a biblioteca.') }, 'Salvar token'), c.familia ? el('button', { class: 'botao', type: 'button', onclick: () => salvar({ familia: '' }, 'Token apagado.') }, 'Apagar token') : null),
    ),
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '5. Tradução dos guias (opcional)'),
      c.temGemini
        ? el('p', { class: 'ok-txt' }, 'Gemini ligado (GEMINI_API_KEY do Windows) ✓')
        : passos(
            el('span', {}, 'Abra ', link('https://aistudio.google.com/apikey', 'aistudio.google.com/apikey'), ', entre com a sua conta Google e toque em "Criar chave de API". O plano grátis basta.'),
            'Copie a chave. No Windows, abra Iniciar, digite "variáveis de ambiente" e abra "Editar as variáveis de ambiente para sua conta".',
            'Toque em "Novo…", escreva GEMINI_API_KEY no nome, cole a chave no valor e confirme com OK.',
            'Feche e abra de novo a Central (ou este app) para ele enxergar a chave. Sem ela, os guias aparecem no idioma original.',
          ),
    ),
  );
}

/* ---------- geral ---------- */
/** Troca de aba com transicao do navegador (quando existe e o movimento nao esta reduzido). */
const transicao = (f) => (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(f) : f());

function trocarVista(v) {
  vista = v;
  for (const b of document.querySelectorAll('[data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === v));
  for (const s of document.querySelectorAll('.vista')) s.classList.toggle('hidden', s.id !== `v-${v}`);
  desenhar();
}

function desenhar() {
  $('n-jogos').textContent = E.biblioteca.jogos.length || '';
  if (vista === 'biblioteca') vistaBiblioteca();
  if (vista === 'roleta') vistaRoleta();
  if (vista === 'cartas') vistaCartas();
  if (vista === 'jogo') vistaJogo();
  const vr = E.varredura;
  if (E.atualizando) estadoDock('Atualizando a biblioteca…', true);
  else if (vr && !vr.fim) estadoDock(`Bot vasculhando conquistas: ${vr.feitos} de ${vr.total}`, true);
  else if (vr?.parou) estadoDock(vr.parou);
  else if (E.biblioteca.atualizado) estadoDock(`${E.biblioteca.jogos.length} jogos · ${E.biblioteca.fonte === 'bot' ? 'lidos pelo bot' : 'pela Web API'} · ${new Date(E.biblioteca.atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`);
  else if (!E.conta.steamid) estadoDock('Não achei a sua conta: abra Configurar (engrenagem).');
  else estadoDock('Pronto. Toque em atualizar para trazer os jogos.');
  $('b-atualizar').classList.toggle('girando', Boolean(E.atualizando));
  $('b-varrer').disabled = Boolean(vr && !vr.fim);
}

async function atualizar() {
  const b = $('b-atualizar');
  b.disabled = true;
  b.classList.add('girando');
  estadoDock('Atualizando a biblioteca…', true);
  try {
    E = await api('/api/biblioteca', {});
    aviso(`${E.biblioteca.jogos.length} jogos na biblioteca.`);
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
    desenhar();
  }
}

async function varrer() {
  try {
    await api('/api/varrer', {});
    acompanhar();
  } catch (e) {
    aviso(e.message);
  }
}
async function acompanhar() {
  E = await api('/api/estado');
  desenhar();
  if (E.varredura && !E.varredura.fim) setTimeout(acompanhar, 1500);
}

function nomeSurgindo() {
  const alvo = $('nome');
  alvo.replaceChildren(...[...'Gerenciador Steam'].map((ch, i) => el('span', { class: 'letra', style: `--i:${i}` }, ch === ' ' ? ' ' : ch)));
}

async function iniciar() {
  nomeSurgindo();
  document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => transicao(() => trocarVista(b.dataset.vista))));
  $('b-atualizar').addEventListener('click', atualizar);
  $('b-varrer').addEventListener('click', varrer);
  $('b-config').addEventListener('click', configurar);
  $('fechar').addEventListener('click', fecharFolha);
  $('veu').addEventListener('click', fecharFolha);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('folha').classList.contains('hidden') && fecharFolha());
  try {
    E = await api('/api/estado');
  } catch (e) {
    return estadoDock(e.message);
  }
  desenhar();
  if (E.varredura && !E.varredura.fim) acompanhar();
  if (!E.conta.steamid) configurar();
}
iniciar();
