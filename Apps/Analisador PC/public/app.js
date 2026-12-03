// Analisador PC — pagina. Estado vem de /api/estado; graficos de /api/ao-vivo a cada 2 s.
import { desenharLinha } from './graficos.js';

const $ = (id) => document.getElementById(id);
let E = null;
let vista = 'geral';
let pontos = [];
let ultimoFoco = null;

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

const reais = (v) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v % 1 ? 2 : 0 }));
const data = (s) => (s ? s.split('-').reverse().join('/') : '—');
const SIT = { bom: 'Bom', ok: 'Ok', fraco: 'Fraco' };

const ICONES = {
  gpu: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="9" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/><path d="M4 17v3M8 17v3"/></svg>',
  cpu: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M10 2v4M14 2v4M10 18v4M14 18v4M2 10h4M2 14h4M18 10h4M18 14h4"/></svg>',
  ram: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 10v3M10 10v3M14 10v3M18 10v3M4 16v2M20 16v2"/></svg>',
  armazenamento: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4"/><circle cx="17" cy="15" r="1"/></svg>',
  placa: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="6" height="6"/><path d="M16 7h2M16 10h2M7 17h10"/></svg>',
  fonte: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="9" cy="12" r="3"/><path d="m16 9-1.5 3h2L15 15"/></svg>',
  monitores: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  ssd: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 12h6M17 12h0"/></svg>',
};
const icone = (tipo) => el('span', { 'aria-hidden': 'true', html: ICONES[tipo] || ICONES.placa });

async function api(rota, corpo) {
  const r = await fetch(rota, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-APC': '1' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}

function aviso(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => t.classList.add('hidden'), 4200);
}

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

/* ---------- vistas ---------- */
function anel(v, cls = '', rotulo) {
  return el('div', { class: `anel ${cls}`, style: `--v:${v}`, role: 'img', 'aria-label': `${rotulo || 'Nota'}: ${v} de 100` }, el('b', {}, v), cls ? null : el('small', {}, 'de 100'));
}

function vistaGeral() {
  const a = E.analise;
  if (!a) {
    return [E.erroPc ? el('div', { class: 'vazio' }, E.erroPc, el('br'), 'Tente "Ler as peças de novo" no rodapé.') : el('div', { class: 'carregando' }, icone('cpu'), 'Lendo as peças pelo Windows (uns 5 segundos)…')];
  }
  const g = a.pecas.find((p) => p.id === a.gargalo.id);
  const plano = a.upgrades.filter((u) => u.noPlano);
  return [
    el('div', { class: 'cartao fosco heroi' },
      anel(a.nota, '', 'Nota geral do PC'),
      el('div', {},
        el('span', { class: 'rotulo' }, 'Gargalo do seu PC'),
        el('h2', {}, `${g.tipo}: ${g.nome}`),
        el('p', {}, a.gargalo.porque),
        el('p', { class: 'small', style: 'margin-top:8px' }, `Nota pensando em ${a.usoTexto}. `, el('button', { class: 'botao', type: 'button', onclick: () => explicar(g) }, 'Entender a peça')))),
    el('div', { class: 'grade-2' },
      el('div', { class: 'cartao fosco' },
        el('div', { class: 'cartao-topo' }, el('h2', {}, `Plano para ${reais(E.perfil.orcamento)}`), el('span', { class: 'mut small' }, `sobra ${reais(a.plano.sobra)}`)),
        plano.length
          ? el('ul', { class: 'ideal-itens' }, plano.map((u) => el('li', {}, el('span', {}, `${u.prioridade}. ${u.titulo}`), el('span', { class: 'num' }, reais(u.custo.medio)))))
          : el('p', { class: 'mut' }, 'Nenhuma troca cabe neste orçamento. Aumente o valor no botão de ajustes, no rodapé.'),
        el('button', { class: 'botao', type: 'button', onclick: () => trocarVista('upgrades') }, 'Ver todas as trocas e preços')),
      el('div', { class: 'cartao fosco' },
        el('h2', {}, 'Nota de cada peça'),
        el('ul', { class: 'barras' }, a.pecas.map((p) => el('li', { class: p.situacao }, el('span', {}, p.tipo), el('span', { class: 'barra' }, el('i', { style: `--v:${p.nota}` })), el('b', { class: 'num' }, p.nota)))))),
  ];
}

function explicar(p) {
  abrirFolha(p.tipo,
    el('p', { class: 'titulo' }, p.nome),
    el('div', { class: 'selos' }, el('span', { class: `selo ${p.situacao}` }, `${SIT[p.situacao]} · ${p.nota}/100`)),
    el('h3', {}, 'O que é'), el('p', {}, p.oQueE),
    el('h3', {}, 'Como está'), el('p', {}, p.comoEsta),
    el('h3', {}, 'Vale trocar?'), el('p', {}, p.valeTrocar),
    p.detalhes?.length ? [el('h3', {}, 'Detalhes'), el('ul', { class: 'det' }, p.detalhes.map((d) => el('li', {}, d)))] : null);
}

function vistaPecas() {
  const a = E.analise;
  if (!a) return [];
  return a.pecas.map((p, i) =>
    el('li', { class: 'vrow', style: `--i:${i}` },
      el('div', { class: 'mini' }, icone(p.id)),
      el('button', { class: 'vrow-texto', type: 'button', onclick: () => explicar(p) },
        el('span', { class: 'sub' }, p.tipo + (a.gargalo.id === p.id ? ' · gargalo' : '')),
        el('span', { class: 'titulo' }, p.nome),
        el('span', { class: 'sub' }, p.detalhes?.slice(0, 2).join(' · '))),
      anel(p.nota, `p ${p.situacao}`, p.tipo),
      el('div', { class: 'vr-hover' }, el('button', { class: 'botao', type: 'button', onclick: () => explicar(p) }, 'Explicar'))));
}

function ofertas(item) {
  const r = item.ofertas || [];
  return [
    el('ul', { class: 'ofertas' }, r.map((o) =>
      el('li', {},
        el('span', {}, el('b', {}, o.loja), o.disponivel === false ? el('span', { class: 'selo neutro', style: 'margin-left:8px' }, 'sem estoque') : null),
        el('span', { class: 'preco' }, reais(o.preco)),
        el('span', { class: 'meta' }, `${o.faixa ? o.faixa + ' · ' : ''}${o.origem || 'pesquisa'} em ${data(o.data)} · `, el('a', { href: o.url, target: '_blank', rel: 'noopener noreferrer' }, 'abrir na loja'))))),
    el('h3', {}, 'Conferir agora nas lojas'),
    el('div', { class: 'links' }, (item.buscar || []).map((l) => el('a', { class: 'botao', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.loja))),
    el('p', { class: 'mut small', style: 'margin-top:12px' }, 'Preços de lojas públicas, com a data em que foram vistos. O app não compra nada: confira no link antes de decidir.'),
  ];
}

function verPrecos(u) {
  const item = E.catalogo.itens.find((i) => i.id === u.id);
  abrirFolha(u.titulo,
    el('p', {}, `Ganho: ${u.ganhoTexto}.`),
    el('p', { class: 'titulo' }, `Gasto médio: ${reais(u.custo.medio)}`),
    el('h3', {}, 'Compatibilidade'), el('ul', { class: 'det' }, u.compat.map((c) => el('li', {}, c))),
    u.bloqueio ? el('p', { class: 'selo fraco' }, u.bloqueio) : null,
    el('h3', {}, 'Preços'), item ? ofertas(item) : el('p', { class: 'mut' }, 'Sem preços para este item.'));
}

function vistaUpgrades() {
  const a = E.analise;
  if (!a) return [];
  if (!a.upgrades.length) return [el('div', { class: 'vazio' }, 'Nenhuma troca faz diferença para o seu uso agora.')];
  return [
    el('div', { class: 'cartao fosco plano' },
      el('div', {}, el('span', { class: 'mut small' }, `Dentro de ${reais(E.perfil.orcamento)} · ${a.usoTexto}`), el('br'), el('strong', {}, reais(a.plano.total)), el('span', { class: 'mut' }, ` em ${a.plano.itens.length} troca(s), sobra ${reais(a.plano.sobra)}`)),
      el('button', { class: 'botao', type: 'button', onclick: perfil }, 'Mudar orçamento')),
    el('ul', { class: 'lista' }, a.upgrades.map((u, i) =>
      el('li', { class: 'vrow', style: `--i:${i}` },
        el('div', { class: 'mini' }, el('span', { class: 'prio', 'aria-label': `Prioridade ${u.prioridade}` }, u.prioridade)),
        el('button', { class: 'vrow-texto', type: 'button', onclick: () => verPrecos(u) },
          el('span', { class: 'titulo' }, u.titulo),
          el('span', { class: 'sub' }, `${u.ganhoTexto} · ${u.custoTexto}`),
          el('span', { class: 'selos' },
            u.noPlano ? el('span', { class: 'selo bom' }, 'no plano') : null,
            u.bloqueio ? el('span', { class: 'selo fraco' }, 'incompatível') : u.cabe ? null : el('span', { class: 'selo neutro' }, 'acima do orçamento'))),
        el('div', { class: 'vr-hover' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => verPrecos(u) }, 'Ver preços'))))),
  ];
}

function vistaIdeal() {
  const a = E.analise;
  if (!a) return [];
  return [
    el('p', { class: 'mut', style: 'text-align:center' }, `Pensado para ${a.usoTexto}. Valores = gasto médio dos preços pesquisados.`),
    el('div', { class: 'grade-2' }, a.ideal.map((c) =>
      el('div', { class: 'cartao fosco' },
        el('h2', {}, c.titulo),
        el('p', { class: 'mut small' }, c.porque),
        el('ul', { class: 'ideal-itens' }, c.itens.map((it) => el('li', {}, el('span', {}, it.nome), el('span', { class: 'num' }, reais(it.custo.medio))))),
        el('div', { class: 'ideal-total' }, el('span', {}, 'Total'), el('span', { class: 'num' }, reais(c.total))),
        el('div', { class: 'links' }, c.itens.map((it) => el('button', { class: 'botao', type: 'button', onclick: () => verPrecos({ id: it.id, titulo: it.nome, ganhoTexto: 'parte da config ideal', custo: it.custo, compat: [] }) }, `Preços: ${it.nome.split(' (')[0]}`)))))),
  ];
}

/* ---------- ao vivo ---------- */
const GRAFICOS = [
  { id: 'cpu', nome: 'Processador', un: '%', v: (p) => p.cpu, leg: (p) => `núcleo mais ocupado: ${p.cpuMaior}%` },
  { id: 'gpu', nome: 'Placa de vídeo', un: '%', v: (p) => p.gpu?.uso, leg: (p) => (p.gpu ? `${p.gpu.mhz} MHz · ${Math.round(p.gpu.watts)} W de ${Math.round(p.gpu.wattsLimite)} W` : 'sem leitura (driver NVIDIA)') },
  { id: 'ram', nome: 'Memória RAM', un: '%', v: (p) => p.ram, leg: (p) => `${p.ramUsadaGb} GB em uso` },
  { id: 'vram', nome: 'Memória de vídeo', un: '%', v: (p) => (p.gpu ? Math.round((p.gpu.vramUsada / p.gpu.vramTotal) * 100) : null), leg: (p) => (p.gpu ? `${(p.gpu.vramUsada / 1024).toFixed(1)} de ${(p.gpu.vramTotal / 1024).toFixed(0)} GB` : '—') },
  { id: 'gtemp', nome: 'Temperatura da GPU', un: '°C', max: 100, v: (p) => (p.gpu?.temp == null ? null : Math.round(p.gpu.temp)), leg: (p) => (p.gpu ? `ventoinha ${p.gpu.ventoinha ?? '—'}% · acima de 83 °C ela reduz a velocidade` : '—') },
  { id: 'ctemp', nome: 'Temperatura da CPU', un: '°C', max: 100, v: (p) => p.cpuTemp, leg: (p) => (p.cpuTemp == null ? 'O Windows não mostra sem driver: abra o LibreHardwareMonitor com o servidor web ligado (porta 8085)' : 'acima de 85 °C sob carga, vale limpar e trocar a pasta térmica') },
];

function montarVivo() {
  $('graficos').replaceChildren(...GRAFICOS.map((g) =>
    el('div', { class: 'grafico fosco', id: 'g-' + g.id },
      el('header', {}, el('h3', {}, g.nome), el('span', { class: 'valor' }, '—')),
      el('canvas', { role: 'img', 'aria-label': `Gráfico de ${g.nome} nos últimos minutos` }),
      el('span', { class: 'legenda' }, ''))));
}

/** Numero que corre do valor anterior ate o novo. */
function rolar(alvo, v, un) {
  if (v == null) {
    delete alvo.dataset.v;
    return alvo.replaceChildren('—');
  }
  const de = alvo.dataset.v === undefined ? v : Number(alvo.dataset.v);
  alvo.dataset.v = v;
  const texto = document.createTextNode(String(v));
  alvo.replaceChildren(texto, el('small', {}, un));
  if (de === v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now();
  const passo = (t) => {
    if (!texto.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - t0) / 600));
    texto.data = String(k < 1 ? Math.round(de + (v - de) * (1 - (1 - k) ** 3)) : v);
    if (k < 1) requestAnimationFrame(passo);
  };
  texto.data = String(Math.round(de));
  requestAnimationFrame(passo);
}

function desenharVivo() {
  if (vista !== 'vivo' || !pontos.length) return;
  const ult = pontos.at(-1);
  const cor = getComputedStyle(document.documentElement).getPropertyValue('--pc').trim();
  const corHex = corEmHex(cor);
  for (const g of GRAFICOS) {
    const caixa = $('g-' + g.id);
    const v = g.v(ult);
    rolar(caixa.querySelector('.valor'), v, g.un);
    caixa.querySelector('.legenda').textContent = g.leg(ult);
    desenharLinha(caixa.querySelector('canvas'), pontos.map(g.v), { max: g.max || 100, cor: corHex });
  }
  const nuc = ult.nucleos || [];
  if ($('nucleos').children.length !== nuc.length) $('nucleos').replaceChildren(...nuc.map(() => el('span', {}, el('i'))));
  nuc.forEach((v, i) => $('nucleos').children[i].firstChild.style.setProperty('--v', v));
  const parados = nuc.filter((v) => v < 10).length;
  $('nucleos-legenda').textContent = `${nuc.length} threads · ${parados} quase paradas agora. Se só 1 ou 2 ficam cheias enquanto você trabalha, o programa depende da velocidade por núcleo.`;
}

function corEmHex(css) {
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = css || '#f0a93b';
  return c.fillStyle.startsWith('#') ? c.fillStyle : '#f0a93b';
}

function vistaTestes() {
  const t = E.testes;
  const filhos = [el('div', { class: 'cartao-topo' }, el('h2', {}, 'Testes leves'), el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: rodarTestes, disabled: E.testando }, E.testando ? 'Testando…' : t ? 'Rodar de novo' : 'Rodar (~15 s)'))];
  if (!t) {
    filhos.push(el('p', { class: 'mut' }, 'Uns 15 segundos de carga no processador, na memória e nos discos (grava e apaga um arquivo temporário de 512 MB em cada disco). Feche o que estiver pesado antes.'));
  } else {
    filhos.push(el('div', { class: 'testes-grade' },
      el('div', { class: 'medida' }, el('b', {}, t.cpu.umThread.toLocaleString('pt-BR')), el('span', {}, 'pontos com 1 thread')),
      el('div', { class: 'medida' }, el('b', {}, t.cpu.todas.toLocaleString('pt-BR')), el('span', {}, `pontos com ${t.cpu.threads} threads (${t.cpu.escala}×)`)),
      el('div', { class: 'medida' }, el('b', {}, `${t.ram.gbs} GB/s`), el('span', {}, 'cópia de memória')),
      t.discos.map((d) => el('div', { class: 'medida' }, el('b', {}, `${d.gravaMBs} / ${d.leMBs} MB/s`), el('span', {}, `disco ${d.letra}: grava / lê`)))));
    filhos.push(el('p', { class: 'mut small' }, 'Servem para comparar o PC com ele mesmo (antes e depois de uma troca). A leitura do disco pode vir do cache do Windows e sair alta.'));
  }
  $('testes').replaceChildren(...filhos);
}

/* ---------- acoes ---------- */
async function rodarTestes() {
  try {
    await api('/api/testes', {});
    aviso('Testes rodando: uns 15 segundos.');
    await carregar();
  } catch (e) {
    aviso(e.message);
  }
}

function perfil() {
  const p = E.perfil;
  const erro = el('span', { class: 'erro', id: 'orc-erro', role: 'alert' });
  const form = el('form', { onsubmit: salvarPerfil },
    el('div', { class: 'campo' }, el('label', { for: 'f-uso' }, 'Uso principal'),
      el('select', { id: 'f-uso', name: 'uso' }, [['equilibrado', 'Edição, motion e jogos (equilibrado)'], ['edicao', 'Edição, motion e design primeiro'], ['jogos', 'Jogos primeiro']].map(([v, t]) => el('option', { value: v, selected: p.uso === v }, t)))),
    el('div', { class: 'campo' }, el('label', { for: 'f-orc' }, 'Orçamento para trocas (R$)'), el('input', { id: 'f-orc', name: 'orcamento', inputmode: 'numeric', autocomplete: 'off', value: p.orcamento, 'aria-describedby': 'orc-erro' }), erro),
    el('h3', {}, 'Fonte (o Windows não consegue ler)'),
    el('div', { class: 'campo' }, el('label', { for: 'f-fn' }, 'Modelo'), el('input', { id: 'f-fn', name: 'fnome', autocomplete: 'off', value: p.fonte?.nome || '' })),
    el('div', { class: 'campo' }, el('label', { for: 'f-fw' }, 'Potência (W)'), el('input', { id: 'f-fw', name: 'fwatts', inputmode: 'numeric', autocomplete: 'off', value: p.fonte?.watts || '' })),
    el('div', { class: 'campo' }, el('label', { for: 'f-fs' }, 'Selo 80 Plus'), el('input', { id: 'f-fs', name: 'fselo', autocomplete: 'off', value: p.fonte?.selo || '' })),
    el('div', { class: 'campo' }, el('button', { class: 'botao primario vidro-azul', type: 'submit' }, 'Salvar')));
  abrirFolha('Uso, orçamento e fonte', form);
}

async function salvarPerfil(ev) {
  ev.preventDefault();
  const f = ev.target;
  const orc = Number(String(f.orcamento.value).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(orc) || orc < 0) {
    $('orc-erro').textContent = 'Digite só o valor, por exemplo 2000.';
    f.orcamento.focus();
    return;
  }
  try {
    E = await api('/api/perfil', { uso: f.uso.value, orcamento: orc, fonte: { nome: f.fnome.value, watts: Number(f.fwatts.value), selo: f.fselo.value, modular: E.perfil.fonte?.modular } });
    fecharFolha();
    render();
    aviso('Salvo. A análise já foi refeita.');
  } catch (e) {
    aviso(e.message);
  }
}

async function atualizarPrecos() {
  const b = $('b-precos');
  b.disabled = true;
  b.classList.add('girando');
  try {
    const r = await api('/api/precos', {});
    E = r.estado;
    render();
    aviso(`${r.lidas} preço(s) lido(s) das páginas das lojas. ${r.falhas ? r.falhas + ' não responderam e ficaram com o preço anterior. ' : ''}Pichau, Terabyte e Mercado Livre bloqueiam leitura automática: confira pelo link.`);
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
  }
}

async function reler() {
  const b = $('b-reler');
  b.disabled = true;
  b.classList.add('girando');
  try {
    E = await api('/api/reler', {});
    render();
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
  }
}

/* ---------- PC 3D ---------- */
const PASSOS = {
  vidro: 'Por último, a tampa de vidro: confira os cabos antes de fechar.',
  placa: 'Parafuse a placa-mãe nos espaçadores do gabinete, com o espelho traseiro (I/O) encaixado antes.',
  cpu: 'Alinhe o triângulo dourado do processador com o do soquete e baixe a alavanca. Sem força.',
  cooler: 'Um grão de arroz de pasta térmica no centro do processador e aperte o cooler em X, aos poucos.',
  ram: 'Pentes nos encaixes do manual (A1, B1…), até as travas estalarem. Pentes iguais em todos os canais rendem mais.',
  gpu: 'Tire as tampinhas traseiras, encaixe no primeiro slot PCIe x16 até travar e parafuse. Ligue os cabos de energia da fonte.',
  ssd: 'Parafuse o SSD no suporte e ligue os cabos SATA (dados na placa-mãe, energia na fonte).',
  nvme: 'Encaixe o NVMe inclinado no M.2, abaixe e prenda com o parafusinho.',
  fonte: 'Fonte com a ventoinha para baixo (puxa ar de fora, pelo filtro) e parafusada atrás.',
  fan: 'Ventoinhas da frente puxam ar para dentro; a de trás joga para fora. A seta na lateral mostra o sentido.',
};
let pc3d = null;
let receita3d = null;
let comUpgrade = false;

const gpuDoPlano = () => {
  const ups = E?.analise?.upgrades.filter((u) => u.tipo === 'gpu' && !u.bloqueio) || [];
  return ups.find((u) => u.noPlano) || ups[0] || null;
};

function legenda3d(...filhos) {
  const l = $('p3-legenda');
  l.replaceChildren(...filhos.flat().filter(Boolean));
  l.classList.toggle('hidden', !filhos.length);
}

function aoEscolher(p) {
  for (const c of $('p3-pecas').children) c.firstChild.setAttribute('aria-pressed', String(c.dataset.id === p?.id));
  if (!p) return legenda3d();
  const daAnalise = E?.analise?.pecas.find((x) => x.id === p.analise);
  legenda3d(
    el('b', {}, p.nome), p.generico ? ' · desenho genérico' : ' · modelo 3D', p.info ? el('br') : null, p.info || null,
    daAnalise ? [' ', el('button', { class: 'botao', type: 'button', style: 'margin-left:8px', onclick: () => explicar(daAnalise) }, 'Explicar')] : null);
}

function aoPasso(p, n, total) {
  $('p3-passo').textContent = n >= total ? 'Montar passo a passo' : 'Próximo passo';
  if (!p) return legenda3d('Tudo desmontado. Clique em ', el('b', {}, 'Próximo passo'), ' para começar pela placa-mãe.');
  legenda3d(`Passo ${n} de ${total}: `, el('b', {}, p.nome), el('br'), PASSOS[p.tipo] || '', n >= total ? [el('br'), 'Pronto: PC montado.'] : null);
}

async function carregar3d() {
  const gpu = comUpgrade ? gpuDoPlano() : null;
  receita3d = await api('/api/montagem' + (gpu ? `?gpu=${encodeURIComponent(gpu.modelo)}&nome=${encodeURIComponent(gpu.modeloNome)}` : ''));
  pc3d.carregar(receita3d);
  $('p3-passo').textContent = 'Montar passo a passo';
  $('p3-carregando').classList.add('hidden');
  $('p3-pecas').replaceChildren(...receita3d.pecas.filter((p) => !p.fixo).map((p) =>
    el('li', { 'data-id': p.id }, el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => pc3d.escolherPorId(p.id) }, p.nome.replace(/^Placa-mãe |^Pente /, ''), p.generico ? null : el('i', {}, '3D')))));
  if (gpu) legenda3d('Placa de vídeo trocada por ', el('b', {}, gpu.modeloNome), ` (${gpu.custoTexto}). Clique nela para ver.`);
  else legenda3d();
}

async function abrirPc3d() {
  try {
    if (!pc3d) {
      const { criarPc3d } = await import('./pc3d.js');
      pc3d = criarPc3d($('palco3d'), { aoEscolher, aoPasso });
      $('palco3d').addEventListener('dica', (ev) => {
        const d = $('p3-dica');
        d.classList.toggle('hidden', !ev.detail);
        if (ev.detail) {
          d.textContent = ev.detail.nome;
          d.style.left = ev.detail.x + 'px';
          d.style.top = ev.detail.y + 'px';
        }
      });
    }
    pc3d.setAtivo(true);
    if (!receita3d) await carregar3d();
  } catch (e) {
    $('p3-carregando').replaceChildren(`Não deu para montar o 3D: ${e.message}`);
  }
}

function camera3d(nome) {
  for (const b of document.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', String(b.dataset.cam === nome));
  pc3d?.vista(nome);
}

function folhaModelos() {
  const nomes = { gabinete: 'Gabinete', vidro: 'Tampa de vidro', placa: 'Placa-mãe', cpu: 'Processador', cooler: 'Cooler', ram: 'Pente de memória', gpu: 'Placa de vídeo', ssd: 'SSD 2,5"', nvme: 'SSD NVMe', fonte: 'Fonte', fan: 'Ventoinha' };
  const tipos = [...new Map((receita3d?.pecas || []).map((p) => [p.tipo, p])).values()];
  const linha = (p) => {
    const entrada = el('input', { type: 'file', accept: '.glb,model/gltf-binary', id: 'glb-' + p.tipo, onchange: (ev) => enviarModelo(p.tipo, ev.target.files[0]) });
    const meu = p.modelo?.startsWith('/modelos-usuario/');
    return el('li', {},
      el('span', {}, el('b', {}, nomes[p.tipo] || p.tipo), el('br'), el('span', { class: 'mut' }, meu ? 'seu modelo' : p.modelo ? 'modelo que veio com o app' : 'desenho genérico')),
      el('span', { class: 'acoes' }, entrada,
        el('label', { class: 'botao', for: 'glb-' + p.tipo, tabindex: '0', onkeydown: (ev) => (ev.key === 'Enter' || ev.key === ' ') && entrada.click() }, 'Enviar .glb'),
        meu ? el('button', { class: 'botao', type: 'button', onclick: () => removerModelo(p.tipo) }, 'Voltar ao genérico') : null));
  };
  abrirFolha('Meus modelos 3D',
    el('p', {}, 'Troque o desenho genérico de qualquer peça por um modelo 3D seu (por exemplo, o seu gabinete). O modelo é ajustado ao tamanho real da peça.'),
    el('p', { class: 'mut small' }, 'Formato .glb (até 60 MB). No Blender: File > Export > glTF 2.0, formato "glTF Binary". Modelos prontos: Sketchfab (filtro "Downloadable") e Poly Pizza; confira a licença.'),
    el('ul', { class: 'modelos' }, tipos.map(linha)));
}

async function enviarModelo(tipo, arquivo) {
  if (!arquivo) return;
  try {
    const r = await fetch(`/api/modelo?tipo=${encodeURIComponent(tipo)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-APC': '1' }, body: arquivo });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
    await carregar3d();
    folhaModelos();
    aviso('Modelo aplicado.');
  } catch (e) {
    aviso(e.message);
  }
}

async function removerModelo(tipo) {
  try {
    await fetch(`/api/modelo?tipo=${encodeURIComponent(tipo)}`, { method: 'DELETE', headers: { 'X-APC': '1' } });
    await carregar3d();
    folhaModelos();
  } catch (e) {
    aviso(e.message);
  }
}

/* ---------- render ---------- */
/** Troca de aba com transicao do navegador (quando existe e o movimento nao esta reduzido). */
const transicao = (f) => (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(f) : f());

function trocarVista(v) {
  if (vista === 'pc3d' && v !== 'pc3d') pc3d?.setAtivo(false);
  if (v === 'pc3d') abrirPc3d();
  vista = v;
  for (const b of document.querySelectorAll('[data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === v));
  for (const s of document.querySelectorAll('.vista')) s.classList.toggle('hidden', s.id !== 'v-' + v);
  render();
  desenharVivo();
}

function render() {
  if (!E) return;
  const a = E.analise;
  $('n-pecas').textContent = a ? a.pecas.length : '';
  $('n-upgrades').textContent = a ? a.upgrades.length : '';
  const ocupado = E.lendo || E.testando || E.atualizandoPrecos;
  $('ponto').classList.toggle('ativo', ocupado || pontos.length > 0);
  $('estado').textContent = E.testando ? 'Rodando os testes leves…' : E.lendo ? 'Lendo as peças…' : a ? `Gargalo: ${a.pecas.find((p) => p.id === a.gargalo.id).tipo.toLowerCase()} · medindo ao vivo` : E.erroPc || 'Lendo as peças…';
  $('b-testes').disabled = E.testando;
  $('b-testes').classList.toggle('girando', E.testando);
  if (vista === 'geral') $('v-geral').replaceChildren(...vistaGeral());
  if (vista === 'pecas') $('lista-pecas').replaceChildren(...vistaPecas());
  if (vista === 'upgrades') $('v-upgrades').replaceChildren(...vistaUpgrades());
  if (vista === 'ideal') $('v-ideal').replaceChildren(...vistaIdeal());
  if (vista === 'vivo') vistaTestes();
}

async function carregar() {
  // aba escondida nao pergunta nada: sem perguntas o servidor para de medir
  if (document.hidden && E) return void setTimeout(carregar, 8000);
  try {
    // so redesenha quando muda o que a pessoa le (nota, plano, testes); o pico de VRAM ao vivo nao reanima as linhas
    const chave = (x) => JSON.stringify([x?.pc, x?.perfil, x?.testes, x?.testando, x?.lendo, x?.analise?.nota, x?.analise?.plano, x?.catalogo?.atualizado]);
    const antes = chave(E);
    E = await api('/api/estado');
    if (chave(E) !== antes) render();
  } catch {
    $('estado').textContent = 'Sem resposta do servidor do Analisador.';
  }
  setTimeout(carregar, E?.lendo || E?.testando ? 1500 : 8000);
}

async function aoVivo() {
  if (document.hidden) return void setTimeout(aoVivo, 2000);
  try {
    pontos = (await api('/api/ao-vivo')).pontos;
    desenharVivo();
  } catch {
    /* o estado ja avisa */
  }
  setTimeout(aoVivo, 2000);
}

function nomeSurgindo() {
  const alvo = $('nome');
  [...'Analisador PC'].forEach((c, i) => alvo.append(el('span', { class: 'letra', style: `--i:${i}` }, c === ' ' ? ' ' : c)));
}

nomeSurgindo();
montarVivo();
for (const b of document.querySelectorAll('[data-vista]')) b.addEventListener('click', () => transicao(() => trocarVista(b.dataset.vista)));
$('b-testes').addEventListener('click', () => {
  trocarVista('vivo');
  rodarTestes();
});
$('b-precos').addEventListener('click', atualizarPrecos);
for (const b of document.querySelectorAll('[data-cam]')) b.addEventListener('click', () => camera3d(b.dataset.cam));
$('p3-desmontar').addEventListener('click', () => {
  pc3d?.desmontar();
  for (const b of document.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', 'false');
});
$('p3-montar').addEventListener('click', () => {
  pc3d?.montar();
  camera3d('gabinete');
});
$('p3-passo').addEventListener('click', () => pc3d?.proximoPasso());
$('p3-modelos').addEventListener('click', folhaModelos);
$('p3-upgrade').addEventListener('click', async () => {
  if (!gpuDoPlano()) return aviso('Nenhuma placa de vídeo nas sugestões.');
  comUpgrade = !comUpgrade;
  $('p3-upgrade').setAttribute('aria-pressed', String(comUpgrade));
  $('p3-upgrade').textContent = comUpgrade ? 'Ver como é hoje' : 'Ver com o upgrade';
  await carregar3d();
  camera3d('gabinete');
});
$('b-reler').addEventListener('click', reler);
$('b-perfil').addEventListener('click', perfil);
$('fechar').addEventListener('click', fecharFolha);
$('veu').addEventListener('click', fecharFolha);
document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('folha').classList.contains('hidden') && fecharFolha());
window.addEventListener('resize', desenharVivo);
carregar();
aoVivo();
