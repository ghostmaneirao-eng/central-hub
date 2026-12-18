// Biblioteca Steam: a roleta da biblioteca. Estado vem de /api/estado.
import { instalador } from './instalador.js';
import { $, api, aviso, capa, el, horas, icone, imgCapa, reduzir } from './util.js';

let E = null;
let ultimoFoco = null;
let sorteio = null;
let girando = false;

function estadoDock(msg, ativo = false) {
  $('estado').textContent = msg;
  $('ponto').classList.toggle('ativo', ativo);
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

/* ---------- roleta ---------- */
const jogoPorId = (id) => E.biblioteca.jogos.find((j) => j.appid === id);
/** Perfil de quem empresta o jogo (Familia Steam); nada para jogo seu. */
const perfilDono = (j) => (j?.origem === 'familia' ? (j.donos || []).map((s) => E.biblioteca.perfis?.[s]).find(Boolean) || null : null);
const nomeDono = (j) => perfilDono(j)?.nome || '';
/** Bolinha com a foto do dono, por cima da capa. Sem foto (perfil nao lido), a inicial; jogo seu: nada. */
function donoBolinha(j, grande = false) {
  if (j?.origem !== 'familia') return null;
  const p = perfilDono(j);
  const titulo = p?.nome ? `Da Família · de ${p.nome}` : 'Da Família';
  return el('span', { class: `dono${grande ? ' grande' : ''}`, title: titulo, 'aria-label': titulo },
    p?.avatar ? el('img', { src: p.avatar, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('b', {}, (p?.nome || 'F').slice(0, 1).toUpperCase()));
}

function avisos() {
  const b = E.biblioteca;
  const fam = b.familia;
  const p = (t) => el('li', {}, t);
  const itens = [
    b.fonte === 'bot' ? p(`Lista lida dos arquivos da Steam deste PC${b.erroApi ? ` (a Web API falhou: ${b.erroApi})` : ' (sem a chave da Web API)'}. Pode faltar jogo que este PC nunca carregou: a chave e o token em Configurar completam a lista.`) : null,
    b.origemIncerta ? p('Sem o token da Família, todos os jogos aparecem como "Meus".') : null,
    b.soLocais ? p(`${b.soLocais} jogo(s) vieram só dos arquivos deste PC e contam como "Família". Cole o token em Configurar para confirmar.`) : null,
    fam?.erro ? p(fam.erro) : null,
  ].filter(Boolean);
  if (!itens.length) return [];
  return [el('details', { class: 'nota' }, el('summary', {}, icone('info'), `A lista pode estar incompleta · ${itens.length} aviso(s)`), el('ul', {}, itens))];
}

async function salvarFiltro(filtro) {
  try {
    E.roleta = (await api('/api/roleta', { filtro })).roleta;
  } catch (e) {
    aviso(e.message);
  }
  desenhar();
}
const excluir = (appid) => salvarFiltro({ ...E.roleta.filtro, excluir: [...E.roleta.filtro.excluir, appid] });
const devolver = (appid) => salvarFiltro({ ...E.roleta.filtro, excluir: E.roleta.filtro.excluir.filter((x) => x !== appid) });
const ehFavorito = (appid) => E.roleta.filtro.favoritos.includes(appid);
const favoritar = (appid) => {
  const f = E.roleta.filtro;
  return salvarFiltro({ ...f, favoritos: ehFavorito(appid) ? f.favoritos.filter((x) => x !== appid) : [...f.favoritos, appid] });
};

/** Mesmas regras de lib/biblioteca.js#filtrar: a contagem bate com o que o sorteio usa. */
function quantosEntram() {
  const f = E.roleta.filtro;
  const fora = new Set(f.excluir);
  const fav = new Set(f.favoritos);
  const agora = Date.now() / 1000;
  return E.biblioteca.jogos.filter(
    (j) =>
      !fora.has(j.appid) &&
      (f.origem === 'todos' || j.origem === f.origem) &&
      (f.instalado === 'tanto' || j.instalado === (f.instalado === 'sim')) &&
      (f.jogado === 'tanto' || j.minutos > 0 === (f.jogado === 'jogado')) &&
      (f.tempo !== 'pouco' || (j.minutos > 0 && j.minutos < 120)) &&
      (f.tempo !== 'parado' || (j.ultimo > 0 && agora - j.ultimo > 182 * 24 * 3600)) &&
      (!f.soFavoritos || fav.has(j.appid)),
  ).length;
}

function boasVindas() {
  return el(
    'div',
    { class: 'cartao fosco' },
    el('h2', {}, 'Traga os seus jogos'),
    el('p', { class: 'mut' }, E.conta.steamid ? 'Toque em "Atualizar agora" para ler a sua biblioteca.' : 'Não achei a Steam neste PC. Abra Configurar e informe a sua conta.'),
    el('div', { class: 'acoes' }, E.conta.steamid ? el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: atualizar }, 'Atualizar agora') : null, el('button', { class: 'botao', type: 'button', onclick: configurar }, 'Configurar')),
  );
}

/* historico: os ultimos 10 sorteios, so neste navegador */
const HIST = 'gs-historico';
const historico = () => { try { return JSON.parse(localStorage.getItem(HIST)) || []; } catch { return []; } };
function lembrar(jogo) {
  const h = [jogo.appid, ...historico().filter((x) => x !== jogo.appid)].slice(0, 10);
  localStorage.setItem(HIST, JSON.stringify(h));
}
function faixaHistorico() {
  const h = historico().map(jogoPorId).filter(Boolean);
  if (!h.length) return null;
  return el('section', { class: 'historico', 'aria-label': 'Últimos sorteios' },
    el('h3', {}, 'Últimos sorteios'),
    el('div', { class: 'hist-lista lista-cascata' }, h.map((j, i) => el('button', { class: 'hist-item', type: 'button', title: j.nome, style: `--i:${i}`, onclick: () => { sorteio = { jogo: j, candidatos: quantosEntram() }; vistaRoleta(); } },
      el('span', { class: 'capa-nome' }, j.nome), imgCapa(j.appid), donoBolinha(j)))));
}

function filtros() {
  const f = E.roleta.filtro;
  const muda = (campo, valor) => salvarFiltro({ ...E.roleta.filtro, [campo]: valor });
  const grupo = (titulo, campo, opcoes) => el('fieldset', {}, el('legend', {}, titulo), el('div', { class: 'pilulas' }, opcoes.map(([k, t]) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(f[campo] === k), onclick: () => muda(campo, k) }, t))));
  const fora = f.excluir.map(jogoPorId).filter(Boolean);
  return el(
    'aside',
    { class: 'cartao fosco filtro gaveta', id: 'gaveta', 'aria-label': 'Filtros' },
    el('div', { class: 'gaveta-topo' }, el('h2', {}, 'O que pode sair'), el('button', { class: 'botao icone', type: 'button', 'aria-label': 'Esconder filtros', onclick: () => alternarFiltros(false) }, icone('fechar'))),
    grupo('De quem', 'origem', [['todos', 'Todos'], ['meu', 'Meus'], ['familia', 'Família']]),
    grupo('Instalado', 'instalado', [['tanto', 'Tanto faz'], ['sim', 'Só instalados'], ['nao', 'Não instalados']]),
    grupo('Já jogou', 'jogado', [['tanto', 'Tanto faz'], ['nunca', 'Nunca joguei'], ['jogado', 'Já joguei']]),
    grupo('Tempo', 'tempo', [['tanto', 'Tanto faz'], ['pouco', 'Menos de 2 h'], ['parado', 'Parado há 6 meses']]),
    grupo('Sorteio', 'peso', [['igual', 'Chance igual'], ['esquecidos', 'Favorecer esquecidos']]),
    el('label', { class: 'linha' }, el('input', { type: 'checkbox', checked: f.soFavoritos, onchange: (e) => muda('soFavoritos', e.target.checked) }), `Só favoritos (${f.favoritos.length})`),
    el('p', { class: 'mut small' }, `${quantosEntram()} de ${E.biblioteca.jogos.length} jogos na roleta.`),
    el('label', { class: 'linha' }, el('input', { type: 'checkbox', checked: somLigado, onchange: (e) => { somLigado = e.target.checked; localStorage.setItem('gs-som', somLigado ? '1' : '0'); } }), 'Som da roleta'),
    fora.length
      ? el('details', { class: 'excluidos' }, el('summary', {}, `${fora.length} tirado(s) por você`),
        el('ul', { class: 'lista-cascata' }, fora.map((j) => el('li', {}, el('span', {}, j.nome), el('button', { class: 'botao peq', type: 'button', onclick: () => devolver(j.appid) }, 'Devolver')))),
        el('button', { class: 'botao', type: 'button', onclick: () => muda('excluir', []) }, 'Devolver todos'))
      : null,
  );
}

let observador = null; // um so: cada redesenho troca o elemento observado
function vistaRoleta() {
  const v = $('v-roleta');
  if (!E.biblioteca.jogos.length) return v.replaceChildren(boasVindas());
  const fita = el('div', { class: 'rolo-fita', id: 'fita' });
  const rotulo = el('span', { id: 'girar-txt' }, sorteio?.jogo ? 'Girar de novo' : 'Girar a roleta');
  const palco = el(
    'div',
    { class: 'cartao fosco palco-roleta' },
    el('div', { class: 'rolo', id: 'rolo', 'aria-hidden': 'true' }, fita, el('i', { class: 'rolo-mira', id: 'mira' })),
    el('div', { class: 'girar-linha' },
      el('button', { class: sorteio?.jogo ? 'botao girar' : 'botao primario vidro-azul girar', type: 'button', id: 'girar', onclick: girar, 'aria-keyshortcuts': 'Space' }, icone('dado'), rotulo),
      el('span', { class: 'mut small' }, 'ou aperte espaço')),
    el('div', { id: 'resultado', 'aria-live': 'polite' }, sorteio ? resultado(sorteio) : null),
    faixaHistorico(),
  );
  const barra = el('div', { class: 'roleta-barra' },
    el('button', { class: 'pilula filtros-btn', type: 'button', 'aria-expanded': String(filtrosAbertos), 'aria-controls': 'gaveta', onclick: () => alternarFiltros() }, icone('filtro'), 'Filtros', resumoFiltro()),
    ...avisos());
  v.replaceChildren(barra, el('div', { class: `roleta-grade${filtrosAbertos ? ' com-filtros' : ''}`, id: 'grade' }, filtros(), palco));
  // a fita nunca fica vazia: parada, mostra capas da biblioteca com o sorteado (ou uma qualquer) no centro
  const amostra = semVizinhosIguais(embaralhar(E.biblioteca.jogos.map((j) => j.appid)).slice(0, 9));
  if (sorteio?.jogo) amostra[4] = sorteio.jogo.appid;
  montarFita(fita, amostra);
  marcar(fita, 4, !!sorteio?.jogo);
  fita.dataset.alvo = '4';
  centrar(fita, fita.children[4], false);
  observador?.disconnect();
  observador = new ResizeObserver(() => { if (!girando) centrar(fita, fita.children[Number(fita.dataset.alvo)], false); });
  observador.observe(fita.parentElement);
}

let filtrosAbertos = localStorage.getItem('gs-filtros') === '1';
function alternarFiltros(abrir = !filtrosAbertos) {
  filtrosAbertos = abrir;
  localStorage.setItem('gs-filtros', abrir ? '1' : '0');
  $('grade')?.classList.toggle('com-filtros', abrir);
  document.querySelector('.filtros-btn')?.setAttribute('aria-expanded', String(abrir));
}
function resumoFiltro() {
  const f = E.roleta.filtro;
  const n = [f.origem !== 'todos', f.instalado !== 'tanto', f.jogado !== 'tanto', f.tempo !== 'tanto', f.peso !== 'igual', f.soFavoritos].filter(Boolean).length;
  return n ? el('em', {}, String(n)) : null;
}

const embaralhar = (a) => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
/** Nenhuma capa igual colada na outra (com 2+ jogos diferentes). */
function semVizinhosIguais(ids) {
  for (let i = 1; i < ids.length; i++) {
    if (ids[i] !== ids[i - 1]) continue;
    const k = ids.findIndex((x, j) => j > i && x !== ids[i - 1] && x !== ids[j - 1] && x !== ids[j + 1]);
    if (k > 0) [ids[i], ids[k]] = [ids[k], ids[i]];
  }
  return ids;
}
function montarFita(fita, ids) {
  fita.style.transition = 'none';
  fita.replaceChildren(...ids.map((id) => el('div', { class: 'capa' }, el('span', { class: 'capa-nome' }, jogoPorId(id)?.nome || ''), imgCapa(id, { loading: 'eager' }), donoBolinha(jogoPorId(id)))));
}
/** Desloca a fita para o meio do cartao `alvo` ficar sob a mira (mede o DOM: nada de conta com larguras). */
function centrar(fita, alvo, animar, desvio = 0) {
  if (!alvo) return;
  const x = fita.parentElement.clientWidth / 2 - (alvo.offsetLeft + alvo.offsetWidth / 2) + desvio;
  fita.style.transition = animar ? `transform ${GIRO_MS}ms cubic-bezier(0.1, 0.8, 0.1, 1)` : 'none';
  fita.style.transform = `translateX(${x}px)`;
}
function marcar(fita, i, ganhou) {
  [...fita.children].forEach((c, k) => { c.classList.toggle('longe', k !== i); c.classList.toggle('ganhou', ganhou && k === i); });
}

function resultado({ jogo, candidatos }) {
  if (!jogo) return vazio('Nenhum jogo passa nesses filtros. Afrouxe algum.');
  const fav = ehFavorito(jogo.appid);
  const cartao = el(
    'div',
    { class: 'sorteado', style: `--capa: url("${capa(jogo.appid)}")` },
    el('div', { class: 'sorteado-capa' }, imgCapa(jogo.appid, { loading: 'eager' }), donoBolinha(jogo, true)),
    el(
      'div',
      { class: 'sorteado-texto' },
      el('p', { class: 'rotulo-sorte' }, `Saiu entre ${candidatos} jogos`),
      el('h2', {}, jogo.nome),
      el('p', { class: 'mut small' }, [horas(jogo.minutos), jogo.ultimo ? `última vez em ${new Date(jogo.ultimo * 1000).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}` : null, jogo.origem === 'familia' ? `da Família${nomeDono(jogo) ? ` · de ${nomeDono(jogo)}` : ''}` : null].filter(Boolean).join(' · ')),
      el(
        'div',
        { class: 'acoes' },
        jogo.instalado ? el('a', { class: 'botao primario vidro-azul', href: `steam://run/${jogo.appid}` }, icone('jogar'), 'Jogar agora') : null,
        el('button', { class: `botao favorito${fav ? ' ligado' : ''}`, type: 'button', 'aria-pressed': String(fav), onclick: () => favoritar(jogo.appid) }, icone('estrela'), fav ? 'Favorito' : 'Favoritar'),
        el('button', { class: 'botao', type: 'button', onclick: async () => { sorteio = null; await excluir(jogo.appid); girar(); } }, 'Nunca mais sortear este'),
      ),
    ),
  );
  return jogo.instalado ? cartao : el('div', { class: 'resultado-col' }, cartao, instalador(jogo, { aoTerminar: () => { jogo.instalado = true; } }));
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

/* som da roleta (sintetizado, sem arquivo): ligado por padrao, desliga nos filtros */
let somLigado = localStorage.getItem('gs-som') !== '0';
let audio = null;
let ruido = null;
function ctx() {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  if (!ruido) {
    ruido = audio.createBuffer(1, Math.round(audio.sampleRate * 0.03), audio.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  return audio;
}
/** Estalo da lingueta batendo num pino: ruido curto filtrado + um "toc" grave. vel 0..1 deixa mais agudo e forte. */
function estalo(vel = 0.5) {
  if (!somLigado) return;
  const a = ctx();
  const t = a.currentTime;
  const n = a.createBufferSource();
  n.buffer = ruido;
  n.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2200 + vel * 1800;
  f.Q.value = 1.2;
  const g = a.createGain();
  g.gain.value = 0.18 + vel * 0.17;
  n.connect(f).connect(g).connect(a.destination);
  n.start(t);
  const o = a.createOscillator();
  const go = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(340 + vel * 120, t);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.05);
  go.gain.setValueAtTime(0.09, t);
  go.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(go).connect(a.destination);
  o.start(t);
  o.stop(t + 0.07);
}
/** Quando a roleta para: acorde curto subindo (do-mi-sol-do). */
function somGanhou() {
  if (!somLigado) return;
  const a = ctx();
  const t = a.currentTime + 0.05;
  [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = hz;
    const ini = t + i * 0.07;
    g.gain.setValueAtTime(0.0001, ini);
    g.gain.exponentialRampToValueAtTime(0.08, ini + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.9);
    o.connect(g).connect(a.destination);
    o.start(ini);
    o.stop(ini + 1);
  });
}

/** Enquanto a fita corre: desfoque proporcional a velocidade e a mira "estala" a cada capa que passa. */
function acompanharGiro(fita) {
  const mira = $('mira');
  const passo = fita.children[1].offsetLeft - fita.children[0].offsetLeft;
  const meio = fita.parentElement.clientWidth / 2;
  let ultX = null;
  let ultT = 0;
  let ultIdx = null;
  let vivo = true;
  let velAgora = 0;
  const quadro = (t) => {
    if (!vivo || !fita.isConnected) return;
    const x = new DOMMatrixReadOnly(getComputedStyle(fita).transform).m41;
    if (ultX !== null) {
      const vel = Math.abs(x - ultX) / Math.max(1, t - ultT); // px por ms
      velAgora = vel;
      fita.style.setProperty('--blur', `${Math.min(6, vel * 1.6).toFixed(2)}px`);
    }
    const idx = Math.floor((meio - x) / passo);
    if (ultIdx !== null && idx !== ultIdx) {
      mira.classList.remove('estalo');
      void mira.offsetWidth;
      mira.classList.add('estalo');
      estalo(Math.min(1, velAgora / 3));
    }
    ultX = x;
    ultT = t;
    ultIdx = idx;
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  return () => { vivo = false; fita.style.setProperty('--blur', '0px'); };
}

const GIRO_MS = 4400;
async function girar() {
  if (girando) return;
  girando = true;
  const b = $('girar');
  if (b) b.disabled = true;
  const liberar = () => { girando = false; if ($('girar')) $('girar').disabled = false; };
  let r;
  try {
    r = await api('/api/roleta', { filtro: E.roleta.filtro, sortear: true });
  } catch (e) {
    aviso(e.message);
    return liberar(); // erro: libera na hora
  }
  sorteio = { jogo: r.sorteado, candidatos: r.candidatos };
  if (r.sorteado) lembrar(r.sorteado);
  const fita = $('fita');
  if (!r.sorteado || !fita || reduzir.matches) {
    liberar();
    return vistaRoleta();
  }
  const pool = r.amostra.length ? r.amostra : [r.sorteado.appid];
  const ids = Array.from({ length: 34 }, () => pool[Math.floor(Math.random() * pool.length)]);
  ids.push(r.sorteado.appid, pool[0], pool[pool.length - 1], pool[Math.floor(pool.length / 2)]);
  semVizinhosIguais(ids);
  const alvoIdx = ids.lastIndexOf(r.sorteado.appid) === 34 ? 34 : ids.indexOf(r.sorteado.appid, 30);
  montarFita(fita, ids);
  centrar(fita, fita.children[2], false);
  $('resultado').replaceChildren();
  $('girar-txt').textContent = 'Girando…';
  void fita.offsetWidth;
  const parar = acompanharGiro(fita);
  const capaW = fita.children[alvoIdx].offsetWidth;
  centrar(fita, fita.children[alvoIdx], true, (Math.random() - 0.5) * capaW * 0.6); // para em ponto diferente dentro da capa
  let feito = false;
  const finalizar = () => {
    if (feito) return;
    feito = true;
    parar();
    const alvo = $('resultado');
    if (!alvo) return liberar();
    fita.dataset.alvo = String(alvoIdx);
    centrar(fita, fita.children[alvoIdx], true); // assenta no centro
    fita.style.transition = 'transform 380ms cubic-bezier(0.23, 1, 0.32, 1)';
    marcar(fita, alvoIdx, true);
    somGanhou();
    alvo.replaceChildren(resultado(sorteio));
    $('girar-txt').textContent = 'Girar de novo';
    $('girar').classList.remove('primario', 'vidro-azul'); // a ação principal passa a ser jogar ou baixar
    comemorar(fita.parentElement);
    setTimeout(liberar, 400);
  };
  fita.addEventListener('transitionend', finalizar, { once: true });
  setTimeout(finalizar, GIRO_MS + 250); // aba escondida: o transitionend pode nao vir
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
    el('p', { class: 'small mut' }, 'A roleta já funciona sem nada disto, lendo os arquivos da Steam deste PC. Com a chave e o token a lista fica completa (inclusive o que este PC nunca baixou da sua biblioteca).'),
    erro,
    el(
      'div',
      { class: 'passo-cfg' },
      el('h3', {}, '1. Detalhes dos jogos públicos (necessário para a chave)'),
      el('p', { class: 'small mut' }, 'Sem isso a Web API não mostra os seus jogos.'),
      passos(
        el('span', {}, 'Abra ', link(perfil, 'as configurações de privacidade do seu perfil'), ' (entre na sua conta se pedir).'),
        'Em "Meu perfil", escolha Público.',
        'Em "Detalhes dos jogos", escolha Público. Deixe desmarcado "Sempre manter meu tempo de jogo total privado", senão as horas somem.',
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
      el('p', { class: 'small mut' }, 'Com ela a roleta usa a lista oficial de todos os seus jogos, com as horas somadas de todos os PCs. É grátis e é só sua.'),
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
  );
}

/* ---------- geral ---------- */
function desenhar() {
  vistaRoleta();
  if (E.atualizando) estadoDock('Atualizando a biblioteca…', true);
  else if (E.biblioteca.atualizado) estadoDock(`${E.biblioteca.jogos.length} jogos · ${E.biblioteca.fonte === 'bot' ? 'deste PC' : 'Web API'} · ${new Date(E.biblioteca.atualizado).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`);
  else if (!E.conta.steamid) estadoDock('Não achei a sua conta: abra Configurar (engrenagem).');
  else estadoDock('Pronto. Toque em atualizar para trazer os jogos.');
}

async function atualizar() {
  const b = $('b-atualizar');
  b.disabled = true;
  b.classList.add('girando');
  estadoDock('Atualizando a biblioteca…', true);
  try {
    const antes = E.biblioteca.jogos;
    E = await api('/api/biblioteca', {});
    sorteio = null; // o resultado de antes valia para a lista de antes
    const agora = new Set(E.biblioteca.jogos.map((j) => j.appid));
    const saiu = antes.filter((j) => !agora.has(j.appid)).length;
    aviso(`${E.biblioteca.jogos.length} jogos na biblioteca${saiu ? ` (${saiu} saíram da lista)` : ''}.`);
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
    desenhar();
  }
}

function nomeSurgindo() {
  const alvo = $('nome');
  alvo.replaceChildren(...[...'Biblioteca Steam'].map((ch, i) => el('span', { class: 'letra', style: `--i:${i}` }, ch === ' ' ? '\u00a0' : ch)));
}

async function iniciar() {
  nomeSurgindo();
  $('b-atualizar').addEventListener('click', atualizar);
  $('b-config').addEventListener('click', configurar);
  $('fechar').addEventListener('click', fecharFolha);
  $('veu').addEventListener('click', fecharFolha);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('folha').classList.contains('hidden') && fecharFolha());
  document.addEventListener('keydown', (e) => {
    const digitando = /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(document.activeElement?.tagName);
    if ((e.key === ' ' || e.key === 'Enter') && !digitando && $('folha').classList.contains('hidden') && $('girar')) {
      e.preventDefault();
      girar();
    }
  });
  // voltou para a janela: um jogo pode ter terminado de instalar
  window.addEventListener('focus', async () => {
    if (girando || !E) return;
    const novo = await api('/api/estado').catch(() => null);
    if (!novo || novo.biblioteca.jogos.filter((j) => j.instalado).length === E.biblioteca.jogos.filter((j) => j.instalado).length) return;
    E = novo;
    if (sorteio?.jogo) sorteio.jogo = jogoPorId(sorteio.jogo.appid) || sorteio.jogo;
    desenhar();
  });
  try {
    E = await api('/api/estado');
  } catch (e) {
    return estadoDock(e.message);
  }
  desenhar();
  if (!E.conta.steamid) configurar();
  else if (!E.biblioteca.atualizado) atualizar();
}
iniciar();
