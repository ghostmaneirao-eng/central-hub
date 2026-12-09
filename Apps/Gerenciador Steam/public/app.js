// Gerenciador Steam — a roleta da biblioteca. Estado vem de /api/estado.
const $ = (id) => document.getElementById(id);
let E = null;
let ultimoFoco = null;
let sorteio = null;
let girando = false;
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

const SVG = {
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
function avisos() {
  const b = E.biblioteca;
  const fam = b.familia;
  const p = (t) => el('p', { class: 'aviso' }, t);
  return [
    b.fonte === 'bot' ? p(`Lista lida dos arquivos da Steam deste PC${b.erroApi ? ` (a Web API falhou: ${b.erroApi})` : ' (sem a chave da Web API)'}. Pode faltar jogo que este PC nunca carregou: a chave e o token em Configurar completam a lista.`) : null,
    b.origemIncerta ? p('Sem o token da Família, todos os jogos aparecem como "Meus".') : null,
    b.soLocais ? p(`${b.soLocais} jogo(s) vieram só dos arquivos deste PC e contam como "Família". Cole o token em Configurar para confirmar.`) : null,
    fam?.erro ? p(fam.erro) : null,
  ].filter(Boolean);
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

function quantosEntram() {
  const f = E.roleta.filtro;
  const fora = new Set(f.excluir);
  return E.biblioteca.jogos.filter(
    (j) =>
      !fora.has(j.appid) &&
      (f.origem === 'todos' || j.origem === f.origem) &&
      (f.instalado === 'tanto' || j.instalado === (f.instalado === 'sim')) &&
      (f.jogado === 'tanto' || j.minutos > 0 === (f.jogado === 'jogado')),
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

function vistaRoleta() {
  const v = $('v-roleta');
  if (!E.biblioteca.jogos.length) return v.replaceChildren(boasVindas());
  const f = E.roleta.filtro;
  const muda = (campo, valor) => salvarFiltro({ ...E.roleta.filtro, [campo]: valor });
  const grupo = (titulo, campo, opcoes) => el('fieldset', {}, el('legend', {}, titulo), el('div', { class: 'pilulas' }, opcoes.map(([k, t]) => el('button', { class: 'pilula', type: 'button', 'aria-pressed': String(f[campo] === k), onclick: () => muda(campo, k) }, t))));
  const filtro = el(
    'div',
    { class: 'cartao fosco filtro' },
    el('h2', {}, 'O que pode sair'),
    grupo('De quem', 'origem', [['todos', 'Todos'], ['meu', 'Meus'], ['familia', 'Família']]),
    grupo('Instalado', 'instalado', [['tanto', 'Tanto faz'], ['sim', 'Só instalados'], ['nao', 'Não instalados']]),
    grupo('Já jogou', 'jogado', [['tanto', 'Tanto faz'], ['nunca', 'Nunca joguei'], ['jogado', 'Já joguei']]),
    el('p', { class: 'mut small' }, `${quantosEntram()} de ${E.biblioteca.jogos.length} jogos na roleta.`),
    f.excluir.length ? el('p', { class: 'mut small' }, `${f.excluir.length} jogo(s) tirado(s) por você. `, el('button', { class: 'botao', type: 'button', onclick: () => muda('excluir', []) }, 'Devolver todos')) : null,
  );
  const fita = el('div', { class: 'rolo-fita', id: 'fita' });
  const palco = el(
    'div',
    { class: 'cartao fosco palco-roleta' },
    el('div', { class: 'rolo fosco', 'aria-hidden': 'true' }, fita),
    el('button', { class: 'botao primario vidro-azul girar', type: 'button', id: 'girar', onclick: girar }, icone('dado'), 'Girar a roleta'),
    el('div', { id: 'resultado', 'aria-live': 'polite' }, sorteio ? resultado(sorteio) : el('p', { class: 'mut centro' }, 'Gire para sortear o próximo jogo.')),
  );
  v.replaceChildren(...avisos(), el('div', { class: 'roleta-grade' }, filtro, palco));
  if (sorteio?.jogo) {
    // a capa que saiu volta para baixo do marcador (256 de largura)
    fita.replaceChildren(img(capa(sorteio.jogo.appid), { loading: 'eager' }));
    fita.style.transform = `translateX(${fita.parentElement.clientWidth / 2 - 128}px)`;
  }
}

function resultado({ jogo, candidatos }) {
  if (!jogo) return vazio('Nenhum jogo passa nesses filtros. Afrouxe algum.');
  return el(
    'div',
    { class: 'sorteado' },
    img(capa(jogo.appid)),
    el(
      'div',
      { class: 'sorteado-texto' },
      el('p', { class: 'mut small' }, `Saiu entre ${candidatos} jogo(s):`),
      el('h2', {}, jogo.nome),
      el('p', { class: 'mut small' }, [horas(jogo.minutos), jogo.origem === 'familia' ? 'da Família' : null, jogo.instalado ? 'instalado' : 'não instalado'].filter(Boolean).join(' · ')),
      el(
        'div',
        { class: 'acoes' },
        el('a', { class: 'botao primario vidro-azul', href: `steam://run/${jogo.appid}` }, jogo.instalado ? 'Jogar na Steam' : 'Instalar na Steam'),
        el('button', { class: 'botao', type: 'button', onclick: async () => { sorteio = null; await excluir(jogo.appid); girar(); } }, 'Nunca mais sortear este'),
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
  if (girando) return;
  girando = true;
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
    setTimeout(() => {
      girando = false;
      if ($('girar')) $('girar').disabled = false;
    }, reduzir.matches ? 0 : 4200);
  }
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
  else if (E.biblioteca.atualizado) estadoDock(`${E.biblioteca.jogos.length} jogos · ${E.biblioteca.fonte === 'bot' ? 'lidos deste PC' : 'pela Web API'} · ${new Date(E.biblioteca.atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`);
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
  alvo.replaceChildren(...[...'Roleta Steam'].map((ch, i) => el('span', { class: 'letra', style: `--i:${i}` }, ch === ' ' ? '\u00a0' : ch)));
}

async function iniciar() {
  nomeSurgindo();
  $('b-atualizar').addEventListener('click', atualizar);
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
  if (!E.conta.steamid) configurar();
  else if (!E.biblioteca.atualizado) atualizar();
}
iniciar();
