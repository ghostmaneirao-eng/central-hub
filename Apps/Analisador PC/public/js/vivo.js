// Ao vivo: graficos que correm, threads em mapa de calor, testes leves com antes e depois,
// programas que mais pesam e alerta de temperatura (vale em qualquer aba do app).
import { $, S, abrirFolha, api, aviso, contar, el, reduzido, vazio } from './comum.js';
import { desenharLinha } from '../graficos.js';
import { rodarTestes } from './acoes.js';

const LIMITE = { gtemp: { quente: 75, critico: 83 }, ctemp: { quente: 80, critico: 90 } };

export const GRAFICOS = [
  { id: 'cpu', nome: 'Processador', un: '%', v: (p) => p.cpu, leg: (p) => `núcleo mais ocupado: ${p.cpuMaior}%` },
  { id: 'gpu', nome: 'Placa de vídeo', un: '%', v: (p) => p.gpu?.uso, leg: (p) => (p.gpu ? `${p.gpu.mhz} MHz · ${Math.round(p.gpu.watts)} W de ${Math.round(p.gpu.wattsLimite)} W` : 'sem leitura (driver NVIDIA)') },
  { id: 'ram', nome: 'Memória RAM', un: '%', v: (p) => p.ram, leg: (p) => `${p.ramUsadaGb} GB em uso` },
  { id: 'vram', nome: 'Memória de vídeo', un: '%', v: (p) => (p.gpu ? Math.round((p.gpu.vramUsada / p.gpu.vramTotal) * 100) : null), leg: (p) => (p.gpu ? `${(p.gpu.vramUsada / 1024).toFixed(1)} de ${(p.gpu.vramTotal / 1024).toFixed(0)} GB` : '—') },
  { id: 'gtemp', nome: 'Temperatura da GPU', un: '°C', max: 100, v: (p) => (p.gpu?.temp == null ? null : Math.round(p.gpu.temp)), leg: (p) => (p.gpu ? `ventoinha ${p.gpu.ventoinha ?? '—'}% · acima de 83 °C ela reduz a velocidade` : '—') },
  { id: 'ctemp', nome: 'Temperatura da CPU', un: '°C', max: 100, v: (p) => p.cpuTemp, leg: () => 'acima de 85 °C sob carga, vale limpar e trocar a pasta térmica' },
];

let cor = null; // a cor so e lida uma vez (antes: um canvas novo a cada 2 s)
const corDosGraficos = () => {
  if (cor) return cor;
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--pc').trim() || '#4c8dff';
  return (cor = c.fillStyle.startsWith('#') ? c.fillStyle : '#4c8dff');
};

export function montarVivo() {
  $('graficos').replaceChildren(...GRAFICOS.map((g) =>
    el('div', { class: 'grafico fosco', id: 'g-' + g.id },
      el('header', {}, el('h3', {}, g.nome), el('span', { class: 'calor' }), el('span', { class: 'valor' }, '—')),
      el('canvas', { role: 'img', 'aria-label': `Gráfico de ${g.nome} nos últimos minutos` }),
      el('span', { class: 'legenda' }, ''))));
  const proc = el('div', { class: 'cartao fosco', id: 'processos' },
    el('div', { class: 'cartao-topo' }, el('h2', {}, 'O que está pesando agora'), el('span', { class: 'mut small' }, 'programas abertos, somados por nome')),
    el('div', { class: 'processos' }, el('div', {}, el('h3', {}, 'Processador'), el('ul', { class: 'proc', id: 'proc-cpu' })), el('div', {}, el('h3', {}, 'Memória'), el('ul', { class: 'proc', id: 'proc-mem' }))));
  if (!$('processos')) $('graficos').after(proc);
}

/** Numero que corre do valor anterior ate o novo. */
function rolar(alvo, v, un) {
  if (v == null) {
    delete alvo.dataset.v;
    return alvo.replaceChildren('—');
  }
  const de = alvo.dataset.v === undefined ? v : Number(alvo.dataset.v);
  alvo.dataset.v = v;
  const n = el('span');
  alvo.replaceChildren(n, el('small', {}, un));
  contar(n, v, { de, ms: 600 });
}

function calor(caixa, id, v) {
  const lim = LIMITE[id];
  if (!lim) return;
  const nivel = v == null ? '' : v >= lim.critico ? 'critico' : v >= lim.quente ? 'quente' : '';
  if (caixa.dataset.nivel === nivel) return;
  caixa.dataset.nivel = nivel;
  caixa.classList.toggle('quente', nivel === 'quente');
  caixa.classList.toggle('critico', nivel === 'critico');
  caixa.querySelector('.calor').replaceChildren(nivel === 'critico' ? el('span', { class: 'selo-calor' }, id === 'gtemp' ? 'reduzindo velocidade' : 'muito quente') : '');
}

/* ---------- desenho: a linha desliza um passo a cada leitura e o ponto atual pulsa ---------- */
let chegou = 0;
let laco = 0;
function quadro(t) {
  laco = 0;
  if (S.vista !== 'vivo' || document.hidden || !S.pontos.length) return;
  const desl = reduzido() ? 0 : Math.max(0, 1 - (t - chegou) / 700);
  const pulso = reduzido() ? 0 : (Math.sin(t / 320) + 1) / 2;
  for (const g of GRAFICOS) {
    const caixa = $('g-' + g.id);
    if (caixa && !caixa.classList.contains('vazio-sensor')) desenharLinha(caixa.querySelector('canvas'), S.pontos.map(g.v), { max: g.max || 100, cor: corDosGraficos(), desl: 1 - desl, pulso });
  }
  laco = setTimeout(() => requestAnimationFrame(quadro), 33); // ~30 quadros por segundo bastam
}
const animar = () => {
  if (!laco) laco = requestAnimationFrame(quadro);
};

export function desenharVivo() {
  if (S.vista !== 'vivo' || !S.pontos.length) return;
  const ult = S.pontos.at(-1);
  const semCpuTemp = S.pontos.every((p) => p.cpuTemp == null);
  for (const g of GRAFICOS) {
    const caixa = $('g-' + g.id);
    if (g.id === 'ctemp' && semCpuTemp) {
      if (!caixa.classList.contains('vazio-sensor')) {
        caixa.classList.add('vazio-sensor');
        caixa.replaceChildren(vazio('cpu', 'Temperatura da CPU', 'O Windows não mostra sem um programa de sensores.', el('button', { class: 'botao', type: 'button', onclick: comoAtivar }, 'Como ativar')));
      }
      continue;
    }
    if (caixa.classList.contains('vazio-sensor')) {
      montarVivo();
      return desenharVivo();
    }
    const v = g.v(ult);
    rolar(caixa.querySelector('.valor'), v, g.un);
    calor(caixa, g.id, v);
    caixa.querySelector('.legenda').textContent = g.leg(ult);
  }
  chegou = performance.now();
  animar();
  const nuc = ult.nucleos || [];
  if ($('nucleos').children.length !== nuc.length) $('nucleos').replaceChildren(...nuc.map(() => el('span', {}, el('i'))));
  const maior = nuc.indexOf(Math.max(...nuc));
  nuc.forEach((v, i) => {
    const c = $('nucleos').children[i];
    c.firstChild.style.setProperty('--v', v);
    c.classList.toggle('max', i === maior && v > 30);
  });
  const parados = nuc.filter((v) => v < 10).length;
  $('nucleos-legenda').textContent = `${nuc.length} threads · ${parados} quase paradas agora. Se só 1 ou 2 ficam cheias enquanto você trabalha, o programa depende da velocidade por núcleo.`;
}

function comoAtivar() {
  abrirFolha('Temperatura do processador',
    el('p', {}, 'O Windows não entrega a temperatura da CPU sem um driver. O LibreHardwareMonitor (grátis, código aberto) lê os sensores e o Monitor do PC pega o valor dele.'),
    el('ol', { class: 'det' },
      el('li', {}, 'Baixe o LibreHardwareMonitor no GitHub oficial do projeto e abra como administrador.'),
      el('li', {}, 'Menu Options > Remote Web Server > Run (porta 8085).'),
      el('li', {}, 'Volte aqui: em poucos segundos o gráfico aparece.')));
}

/* ---------- alerta de temperatura: 30 s acima do limite, no maximo um a cada 5 min ---------- */
let ultimoAlerta = 0;
export function vigiarTemperatura() {
  const janela = S.pontos.slice(-15);
  if (janela.length < 15 || Date.now() - ultimoAlerta < 5 * 60000) return;
  const acima = (f, lim) => janela.every((p) => f(p) != null && f(p) >= lim);
  const gpu = acima((p) => p.gpu?.temp, LIMITE.gtemp.critico);
  const cpu = acima((p) => p.cpuTemp, LIMITE.ctemp.critico);
  if (!gpu && !cpu) return;
  ultimoAlerta = Date.now();
  aviso(`${gpu ? 'A placa de vídeo' : 'O processador'} está acima de ${gpu ? LIMITE.gtemp.critico : LIMITE.ctemp.critico} °C há 30 segundos. Veja a ventilação.`);
}

/* ---------- programas que mais pesam (a cada 5 s, so com a aba aberta) ---------- */
let lendoProc = false;
export async function atualizarProcessos() {
  if (S.vista !== 'vivo' || document.hidden || lendoProc) return;
  lendoProc = true;
  try {
    const r = await api('/api/processos');
    const linhas = (lista, valor, max, texto) =>
      lista.map((p) => el('li', {}, el('span', { title: p.nome }, p.nome + (p.qtd > 1 ? ` (${p.qtd})` : '')), el('b', { class: 'num' }, texto(p)), el('span', { class: 'barra' }, el('i', { style: `--v:${Math.min(100, (valor(p) / max) * 100)}` }))));
    const maxMem = Math.max(1, ...r.memoria.map((p) => p.memGb));
    $('proc-cpu').replaceChildren(...linhas(r.cpu, (p) => p.cpu, 100, (p) => `${p.cpu.toLocaleString('pt-BR')}%`));
    $('proc-mem').replaceChildren(...linhas(r.memoria, (p) => p.memGb, maxMem, (p) => `${p.memGb.toLocaleString('pt-BR')} GB`));
  } catch {
    /* sem leitura: a lista fica como estava */
  } finally {
    lendoProc = false;
  }
}

/* ---------- testes leves, com a diferenca para a rodada anterior ---------- */
function delta(agora, antes, maiorMelhor = true) {
  if (antes == null || !agora) return null;
  const pct = Math.round(((agora - antes) / antes) * 100);
  if (!pct) return el('span', { class: 'delta mut' }, 'igual');
  const bom = pct > 0 === maiorMelhor;
  return el('span', { class: `delta ${bom ? 'sobe' : 'desce'}` }, `${pct > 0 ? '+' : ''}${pct}% desde ${new Date(S.E.testesAnterior.quando).toLocaleDateString('pt-BR')}`);
}

export function vistaTestes() {
  const t = S.E.testes;
  const ant = S.E.testesAnterior;
  const filhos = [el('div', { class: 'cartao-topo' }, el('h2', {}, 'Testes leves'), el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: rodarTestes, disabled: S.E.testando }, S.E.testando ? 'Testando…' : t ? 'Rodar de novo' : 'Rodar (~15 s)'))];
  if (!t) {
    filhos.push(el('p', { class: 'mut' }, 'Uns 15 segundos de carga no processador, na memória e nos discos (grava e apaga um arquivo temporário de 512 MB em cada disco). Feche o que estiver pesado antes.'));
  } else {
    const discoAnt = (letra) => ant?.discos?.find((d) => d.letra === letra);
    filhos.push(el('div', { class: 'testes-grade' },
      el('div', { class: 'medida' }, el('b', {}, t.cpu.umThread.toLocaleString('pt-BR')), el('span', {}, 'pontos com 1 thread'), delta(t.cpu.umThread, ant?.cpu?.umThread)),
      el('div', { class: 'medida' }, el('b', {}, t.cpu.todas.toLocaleString('pt-BR')), el('span', {}, `pontos com ${t.cpu.threads} threads (${t.cpu.escala}×)`), delta(t.cpu.todas, ant?.cpu?.todas)),
      el('div', { class: 'medida' }, el('b', {}, `${t.ram.gbs} GB/s`), el('span', {}, 'cópia de memória'), delta(t.ram.gbs, ant?.ram?.gbs)),
      t.discos.map((d) => el('div', { class: 'medida' }, el('b', {}, `${d.gravaMBs} / ${d.leMBs} MB/s`), el('span', {}, `disco ${d.letra}: grava / lê`), delta(d.gravaMBs, discoAnt(d.letra)?.gravaMBs)))));
    filhos.push(el('p', { class: 'mut small' }, ant ? 'A diferença compara com a rodada anterior: rode antes e depois de uma troca.' : 'Servem para comparar o PC com ele mesmo: rode de novo depois de uma troca para ver a diferença.'));
  }
  $('testes').replaceChildren(...filhos);
}
