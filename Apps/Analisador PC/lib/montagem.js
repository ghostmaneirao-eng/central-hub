// Receita do PC 3D: cada peca com medidas reais (mm), posicao montada, para onde sai ao desmontar e a ordem
// de montagem. Coordenadas do gabinete (mid-tower ATX 210 x 470 x 450 mm): x = largura (vidro em +x),
// y = altura (chao em 0), z = profundidade (frente em +z). Placa-mae presa na parede x = -80.
// O cliente (public/pc3d.js) desenha um modelo generico por tipo ou carrega um .glb quando existe.
import { acharGpu } from './conhecimento.js';

/** Comprimento tipico (mm) das placas de video, para o desenho generico. */
const COMPRIMENTO_GPU = { 'rtx3050-6': 190, 'rtx3050-8': 200, 'rtx3060-12': 235, rtx4060: 245, rtx5050: 230, rtx5060: 240, 'rtx5060ti-16': 250, 'arc-b580': 270 };
const PLACA_Z0 = -200; // borda traseira da placa-mae
const PLACA_TOPO = 440;
const SLOT_PCIE_Y = 255;

/** Polegadas pelo nome do modelo (25UM58G -> 25, 24G2W1G5 -> 24); sem pista, 24. */
export function polegadas(nome = '') {
  const m = /(\d{2})/.exec(nome);
  const n = m ? Number(m[1]) : 0;
  return n >= 17 && n <= 49 ? n : 24;
}

/** Junta nome do monitor (EDID) e resolucao: o ultrawide (UM, UW) fica com a tela mais larga. */
export function monitoresDoSetup(monitores = [], telas = []) {
  const livres = [...telas];
  const tirar = (f) => {
    const i = livres.findIndex(f);
    return i < 0 ? null : livres.splice(i, 1)[0];
  };
  const ordem = [...monitores].sort((a, b) => Number(/UM|UW|ultra/i.test(b.nome)) - Number(/UM|UW|ultra/i.test(a.nome)));
  const pares = ordem.map((m) => {
    const largo = /UM|UW|ultra/i.test(m.nome);
    const t = (largo && tirar((x) => x.largura / x.altura > 2)) || tirar((x) => x.largura / x.altura <= 2) || tirar(() => true) || { largura: 1920, altura: 1080, principal: false };
    const pol = polegadas(m.nome);
    const aspecto = t.largura / t.altura;
    const diagMm = pol * 25.4;
    const largura = Math.round(diagMm * (aspecto / Math.hypot(aspecto, 1)));
    return { nome: `${m.fabricante} ${m.nome}`.trim(), polegadas: pol, resolucao: `${t.largura}×${t.altura}`, principal: t.principal, larguraMm: largura, alturaMm: Math.round(largura / aspecto) };
  });
  if (!pares.length) pares.push({ nome: 'Monitor', polegadas: 24, resolucao: '1920×1080', principal: true, larguraMm: 531, alturaMm: 299 });
  // o principal no centro, os outros dos lados
  return pares.sort((a, b) => Number(b.principal) - Number(a.principal));
}

const peca = (o) => ({ modelo: null, generico: true, ...o });

/** Monta a receita a partir do PC normalizado. `trocas` = { gpu: 'rtx3060-12' } para ver um upgrade no lugar. */
export function receita(pc, { trocas = {}, fonte = null } = {}) {
  const pecas = [];
  pecas.push(peca({ id: 'gabinete', tipo: 'gabinete', nome: 'Gabinete mid-tower (genérico)', analise: null, ordem: 0, fixo: true, dims: [210, 470, 450], pos: [0, 235, 0], saida: [0, 0, 0] }));
  pecas.push(peca({ id: 'vidro', tipo: 'vidro', nome: 'Tampa lateral de vidro', analise: null, ordem: 90, dims: [4, 440, 420], pos: [104, 235, 0], saida: [60, 560, -60] }));
  pecas.push(peca({ id: 'placa', tipo: 'placa', nome: `Placa-mãe ${pc.placa.fabricante} ${pc.placa.modelo}`.trim(), analise: 'placa', ordem: 10, dims: [2, 305, 244], pos: [-81, PLACA_TOPO - 152.5, PLACA_Z0 + 122], saida: [150, 20, 0], info: 'ATX · soquete LGA2011-3' }));

  const socket = [-78, 355, -95];
  pecas.push(peca({ id: 'cpu', tipo: 'cpu', nome: pc.cpu.nome, analise: 'cpu', ordem: 20, dims: [5, 45, 52], pos: socket, saida: [270, 90, 120] }));
  pecas.push(peca({ id: 'cooler', tipo: 'cooler', nome: 'Cooler torre (genérico)', analise: 'cpu', ordem: 30, dims: [150, 125, 75], pos: [-1, 355, -103], saida: [380, 110, -90], info: 'Não dá para detectar o cooler: desenho genérico de torre com ventoinha de 120 mm.' }));

  // memoria: 4 encaixes ao lado do soquete; pentes nos canais A1, B1, C1, D1, nessa ordem
  const slotsZ = [-45, -37, -29, -21];
  const ordemCanais = [0, 2, 1, 3];
  const pentes = pc.ram.pentes.length ? pc.ram.pentes : [{ gb: pc.ram.totalGb }];
  pentes.slice(0, 4).forEach((p, i) => {
    pecas.push(peca({ id: `ram${i + 1}`, tipo: 'ram', nome: `Pente ${p.gb} GB ${pc.ram.tipo}${pc.ram.mhz ? ' ' + pc.ram.mhz + ' MHz' : ''}`, analise: 'ram', ordem: 40 + i, dims: [31, 133, 4], pos: [-63, 355, slotsZ[ordemCanais[i]]], saida: [300, 10, 190 + i * 45], info: pc.ram.pentesConferem ? null : 'A placa informa os pentes errado: confira quantos são de verdade.' }));
  });

  const g = pc.gpus.find((x) => x.vendor === '10DE') || pc.gpus[0];
  const modeloGpu = trocas.gpu ? { id: trocas.gpu } : g ? acharGpu(g.nome, 6) : null;
  const comp = COMPRIMENTO_GPU[modeloGpu?.id] || 220;
  pecas.push(peca({ id: 'gpu', tipo: 'gpu', nome: trocas.gpu ? `Upgrade: ${trocas.nome || trocas.gpu}` : g?.nome || 'Placa de vídeo', analise: 'gpu', ordem: 50, dims: [111, 40, comp], pos: [-23, SLOT_PCIE_Y - 22, PLACA_Z0 - 5 + comp / 2], saida: [340, -90, 150], ventoinhas: comp >= 230 ? 2 : comp >= 180 ? 2 : 1, upgrade: Boolean(trocas.gpu) }));

  pc.discos.slice(0, 4).forEach((d, i) => {
    const nvme = /nvme/i.test(d.barramento);
    pecas.push(nvme
      ? peca({ id: `ssd${i + 1}`, tipo: 'nvme', nome: `${d.nome} (${d.gb} GB)`, analise: 'armazenamento', ordem: 60 + i, dims: [3, 22, 80], pos: [-78, 205 - i * 30, -60], saida: [240, -120, 260] })
      : peca({ id: `ssd${i + 1}`, tipo: 'ssd', nome: `${d.nome} (${d.gb >= 1000 ? Math.round(d.gb / 1000) + ' TB' : d.gb + ' GB'})`, analise: 'armazenamento', ordem: 60 + i, dims: [70, 7, 100], pos: [10, 14 + i * 10, 140], saida: [300, 40 + i * 30, 250] }));
  });

  pecas.push(peca({ id: 'fonte', tipo: 'fonte', nome: fonte?.nome ? `Fonte ${fonte.nome}${fonte.watts ? ' ' + fonte.watts + ' W' : ''}` : 'Fonte', analise: 'fonte', ordem: 70, dims: [150, 86, 180], pos: [0, 53, -130], saida: [320, 0, -200] }));
  [130, 260, 390].forEach((y, i) => pecas.push(peca({ id: `fan${i + 1}`, tipo: 'fan', nome: 'Ventoinha frontal 120 mm', analise: null, ordem: 80 + i, dims: [120, 120, 25], pos: [0, y, 200], saida: [0, 40, 230] })));
  pecas.push(peca({ id: 'fan4', tipo: 'fan', nome: 'Ventoinha traseira 120 mm', analise: null, ordem: 83, dims: [120, 120, 25], pos: [0, 380, -210], saida: [0, 60, -200] }));

  return { pecas, monitores: monitoresDoSetup(pc.monitores, pc.telas) };
}

/** Tipos que aceitam um .glb no lugar do desenho generico (mesa, teclado e monitores ficam genericos). */
export const IDS_MODELO = ['gabinete', 'vidro', 'placa', 'cpu', 'cooler', 'ram', 'gpu', 'ssd', 'nvme', 'fonte', 'fan'];

/** Pista de qual .glb usar: o do usuario (dados/modelos) vence o que vem com o app (public/modelos). */
export function comModelos(r, existe) {
  const achar = (tipo) => (existe('usuario', tipo) ? `/modelos-usuario/${tipo}.glb` : existe('app', tipo) ? `/modelos/${tipo}.glb` : null);
  const pecas = r.pecas.map((p) => {
    const modelo = achar(p.tipo);
    return { ...p, modelo, generico: !modelo };
  });
  return { ...r, pecas };
}
