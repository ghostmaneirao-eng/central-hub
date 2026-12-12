// Aba PC 3D: carrega o three.js so quando a aba abre e liga a cena aos botoes.
import { $, S, abrirFolha, api, aviso, anel, data, el, fecharFolha, icone, reais, SIT } from './comum.js';
import { explicar } from './vistas.js';

/* ---------- PC 3D ---------- */
export const PASSOS = {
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
export let pc3d = null;
export let receita3d = null;
export let comUpgrade = false;

export const gpuDoPlano = () => {
  const ups = S.E?.analise?.upgrades.filter((u) => u.tipo === 'gpu' && !u.bloqueio) || [];
  return ups.find((u) => u.noPlano) || ups[0] || null;
};

export function legenda3d(...filhos) {
  const l = $('p3-legenda');
  l.replaceChildren(...filhos.flat().filter(Boolean));
  l.classList.toggle('hidden', !filhos.length);
}

export function aoEscolher(p) {
  for (const c of $('p3-pecas').children) c.firstChild.setAttribute('aria-pressed', String(c.dataset.id === p?.id));
  if (!p) return legenda3d();
  const daAnalise = S.E?.analise?.pecas.find((x) => x.id === p.analise);
  legenda3d(
    el('b', {}, p.nome), p.generico ? ' · desenho genérico' : ' · modelo 3D', p.info ? el('br') : null, p.info || null,
    daAnalise ? [' ', el('button', { class: 'botao', type: 'button', style: 'margin-left:8px', onclick: () => explicar(daAnalise) }, 'Explicar')] : null);
}

export function aoPasso(p, n, total) {
  $('p3-passo').textContent = n >= total ? 'Montar passo a passo' : 'Próximo passo';
  if (!p) return legenda3d('Tudo desmontado. Clique em ', el('b', {}, 'Próximo passo'), ' para começar pela placa-mãe.');
  legenda3d(`Passo ${n} de ${total}: `, el('b', {}, p.nome), el('br'), PASSOS[p.tipo] || '', n >= total ? [el('br'), 'Pronto: PC montado.'] : null);
}

export async function carregar3d() {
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

export async function abrirPc3d() {
  try {
    if (!pc3d) {
      const { criarPc3d } = await import('../pc3d.js');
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

export function camera3d(nome) {
  for (const b of document.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', String(b.dataset.cam === nome));
  pc3d?.vista(nome);
}

export function folhaModelos() {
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

export async function enviarModelo(tipo, arquivo) {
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

export async function removerModelo(tipo) {
  try {
    await fetch(`/api/modelo?tipo=${encodeURIComponent(tipo)}`, { method: 'DELETE', headers: { 'X-APC': '1' } });
    await carregar3d();
    folhaModelos();
  } catch (e) {
    aviso(e.message);
  }
}

/** Liga os botoes da aba 3D (chamado uma vez pelo app.js). */
export function ligarPc3d() {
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
  // janela sem foco ou minimizada: o 3D para de desenhar (so volta se a aba 3D estiver aberta)
  const pausar = () => pc3d?.setAtivo(!document.hidden && document.hasFocus() && S.vista === 'pc3d');
  document.addEventListener('visibilitychange', pausar);
  window.addEventListener('blur', pausar);
  window.addEventListener('focus', pausar);
}
export const pararPc3d = () => pc3d?.setAtivo(false);
