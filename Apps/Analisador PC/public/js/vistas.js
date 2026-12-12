// Vistas de leitura: visao geral, pecas, upgrades, config ideal e as folhas de explicacao e precos.
import { S, abrirFolha, aviso, anel, data, el, esqueleto, icone, reais, SIT, vazio } from './comum.js';
import { perfil, trocarVista } from './acoes.js';

export function vistaGeral() {
  const a = S.E.analise;
  if (!a) {
    return [S.E.erroPc ? vazio('cpu', 'Não consegui ler as peças', `${S.E.erroPc} Tente "Ler as peças de novo" no rodapé.`) : esqueleto(3, 140)];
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
        el('p', { class: 'small', style: 'margin-top:8px' }, `Nota pensando em ${a.usoTexto}.`),
        el('div', { class: 'acoes-linha', style: 'margin-top:12px' },
          el('button', { class: 'botao', type: 'button', onclick: () => explicar(g) }, 'Entender a peça'),
          el('button', { class: 'botao', type: 'button', onclick: copiarFicha }, 'Copiar a ficha do PC')))),
    el('div', { class: 'grade-2' },
      el('div', { class: 'cartao fosco' },
        el('div', { class: 'cartao-topo' }, el('h2', {}, `Plano para ${reais(S.E.perfil.orcamento)}`), el('span', { class: 'mut small' }, `sobra ${reais(a.plano.sobra)}`)),
        plano.length
          ? el('ul', { class: 'ideal-itens plano-itens' }, plano.map((u) => el('li', {}, el('span', {}, `${u.prioridade}. ${u.titulo}`), el('span', { class: 'num' }, reais(u.custo.medio)), el('small', {}, u.ganhoTexto))))
          : el('p', { class: 'mut' }, 'Nenhuma troca cabe neste orçamento. Aumente o valor no botão de ajustes, no rodapé.'),
        el('button', { class: 'botao', type: 'button', onclick: () => trocarVista('upgrades') }, 'Ver todas as trocas e preços')),
      el('div', { class: 'cartao fosco' },
        el('h2', {}, 'Nota de cada peça'),
        el('ul', { class: 'barras' }, a.pecas.map((p, i) => el('li', { class: p.situacao }, el('span', {}, p.tipo), el('span', { class: 'barra' }, el('i', { style: `--v:${p.nota};--i:${i}` })), el('b', { class: 'num' }, p.nota)))))),
  ];
}

export function explicar(p) {
  abrirFolha(p.tipo,
    el('p', { class: 'titulo' }, p.nome),
    el('div', { class: 'selos' }, el('span', { class: `selo ${p.situacao}` }, `${SIT[p.situacao]} · ${p.nota}/100`)),
    el('h3', {}, 'O que é'), el('p', {}, p.oQueE),
    el('h3', {}, 'Como está'), el('p', {}, p.comoEsta),
    el('h3', {}, 'Vale trocar?'), el('p', {}, p.valeTrocar),
    p.detalhes?.length ? [el('h3', {}, 'Detalhes'), el('ul', { class: 'det' }, p.detalhes.map((d) => el('li', {}, d)))] : null);
}

export function vistaPecas() {
  const a = S.E.analise;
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

export function ofertas(item) {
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

export function verPrecos(u) {
  const item = S.E.catalogo.itens.find((i) => i.id === u.id);
  abrirFolha(u.titulo,
    el('p', {}, `Ganho: ${u.ganhoTexto}.`),
    el('p', { class: 'titulo' }, `Gasto médio: ${reais(u.custo.medio)}`),
    el('h3', {}, 'Compatibilidade'), el('ul', { class: 'det' }, u.compat.map((c) => el('li', {}, c))),
    u.bloqueio ? el('p', { class: 'selo fraco' }, u.bloqueio) : null,
    el('h3', {}, 'Preços'), item ? ofertas(item) : el('p', { class: 'mut' }, 'Sem preços para este item.'),
    faisca(item?.historico));
}

/** Variacao do gasto medio desde a atualizacao anterior: selo "baixou" ou "subiu". */
function tendencia(id) {
  const it = S.E.catalogo.itens.find((i) => i.id === id);
  const ofs = (it?.ofertas || []).map((o) => o.preco).filter((p) => p > 0);
  if (!it?.anterior || !ofs.length) return null;
  const agora = Math.round(ofs.reduce((s, p) => s + p, 0) / ofs.length);
  const d = agora - it.anterior;
  if (Math.abs(d) < 10) return null;
  return el('span', { class: `selo ${d < 0 ? 'baixou' : 'subiu'}` }, `${d < 0 ? 'baixou' : 'subiu'} ${reais(Math.abs(d))}`);
}

/** Mini grafico do gasto medio nas ultimas atualizacoes (SVG, sem biblioteca). */
function faisca(hist) {
  if (!hist || hist.length < 2) return null;
  const v = hist.map((h) => h.medio);
  const mn = Math.min(...v);
  const mx = Math.max(...v);
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * 100},${mx === mn ? 20 : 36 - ((x - mn) / (mx - mn)) * 32}`).join(' ');
  return [el('h3', {}, 'Gasto médio nas últimas atualizações'),
    el('div', { html: `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="De ${reais(v[0])} para ${reais(v.at(-1))}"><polyline points="${pts}" fill="none" stroke="var(--pc)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` }),
    el('p', { class: 'mut small' }, `${data(hist[0].data)}: ${reais(v[0])} → ${data(hist.at(-1).data)}: ${reais(v.at(-1))}`)];
}

export function vistaUpgrades() {
  const a = S.E.analise;
  if (!a) return [];
  if (!a.upgrades.length) return [vazio('gpu', 'Nada para trocar agora', 'Nenhuma troca faz diferença para o seu uso.')];
  return [
    el('div', { class: 'cartao fosco plano' },
      el('div', {}, el('span', { class: 'mut small' }, `Dentro de ${reais(S.E.perfil.orcamento)} · ${a.usoTexto}`), el('br'), el('strong', {}, reais(a.plano.total)), el('span', { class: 'mut' }, ` em ${a.plano.itens.length} troca(s), sobra ${reais(a.plano.sobra)}`)),
      el('button', { class: 'botao', type: 'button', onclick: perfil }, 'Mudar orçamento')),
    el('ul', { class: 'lista' }, a.upgrades.map((u, i) =>
      el('li', { class: 'vrow', style: `--i:${i}` },
        el('div', { class: 'mini' }, el('span', { class: 'prio', 'aria-label': `Prioridade ${u.prioridade}` }, u.prioridade)),
        el('button', { class: 'vrow-texto', type: 'button', onclick: () => verPrecos(u) },
          el('span', { class: 'titulo' }, u.titulo),
          el('span', { class: 'sub' }, `${u.ganhoTexto} · ${u.custoTexto}`),
          el('span', { class: 'selos' },
            u.noPlano ? el('span', { class: 'selo bom' }, 'no plano') : null,
            tendencia(u.id),
            u.bloqueio ? el('span', { class: 'selo fraco' }, 'incompatível') : u.cabe ? null : el('span', { class: 'selo neutro' }, 'acima do orçamento'))),
        el('div', { class: 'vr-hover' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => verPrecos(u) }, 'Ver preços'))))),
  ];
}

export function vistaIdeal() {
  const a = S.E.analise;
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

/** Ficha do PC em texto (para colar no WhatsApp ou num forum): pecas, nota, gargalo e plano. */
const BR = String.fromCharCode(10);
export function fichaTexto() {
  const a = S.E.analise;
  const g = a.pecas.find((p) => p.id === a.gargalo.id);
  return [
    `Meu PC (nota ${a.nota}/100 para ${a.usoTexto})`,
    ...a.pecas.map((p) => `- ${p.tipo}: ${p.nome} (${p.nota}/100)`),
    `Gargalo: ${g.tipo.toLowerCase()} (${g.nome})`,
    a.plano.itens.length ? `Plano até ${reais(S.E.perfil.orcamento)}: ${a.upgrades.filter((u) => u.noPlano).map((u) => `${u.titulo} (~${reais(u.custo.medio)})`).join('; ')}` : null,
    'Feito com o Monitor do PC',
  ].filter(Boolean).join(BR);
}
async function copiarFicha() {
  try {
    await navigator.clipboard.writeText(fichaTexto());
    aviso('Ficha copiada: é só colar.');
  } catch {
    abrirFolha('Ficha do PC', el('p', { class: 'mut small' }, 'Não deu para copiar sozinho: selecione o texto abaixo.'), el('pre', { class: 'ficha' }, fichaTexto()));
  }
}
