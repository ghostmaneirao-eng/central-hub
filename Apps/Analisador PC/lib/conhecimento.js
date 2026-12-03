// O que o app sabe sobre as pecas. Indices APROXIMADOS (medias publicas de jogos e render), so para comparar:
//  - GPU: 1080p em jogos, RTX 3050 6 GB = 100
//  - CPU: Ryzen 7 7700 = 100 (umThread = 1 nucleo; todos = todos os nucleos)

export const GPUS = [
  { id: 'rtx3050-6', nome: 'RTX 3050 6 GB', re: /3050/, vram: 6, indice: 100, linhas: 8, watts: 70 },
  { id: 'rtx3050-8', nome: 'RTX 3050 8 GB', re: /3050/, vram: 8, indice: 130, linhas: 8, watts: 130 },
  { id: 'rtx3060-12', nome: 'RTX 3060 12 GB', re: /3060(?!\s*ti)/i, vram: 12, indice: 185, linhas: 16, watts: 170 },
  { id: 'rtx4060', nome: 'RTX 4060 8 GB', re: /4060(?!\s*ti)/i, vram: 8, indice: 220, linhas: 8, watts: 115 },
  { id: 'rtx5050', nome: 'RTX 5050 8 GB', re: /5050/, vram: 8, indice: 205, linhas: 8, watts: 130 },
  { id: 'rtx5060', nome: 'RTX 5060 8 GB', re: /5060(?!\s*ti)/i, vram: 8, indice: 265, linhas: 8, watts: 145 },
  { id: 'rtx5060ti-16', nome: 'RTX 5060 Ti 16 GB', re: /5060\s*ti/i, vram: 16, indice: 310, linhas: 8, watts: 180 },
  { id: 'arc-b580', nome: 'Intel Arc B580 12 GB', re: /b580/i, vram: 12, indice: 215, linhas: 8, watts: 190, precisaRebar: true },
];

export const CPUS = [
  { id: 'e5-2680v4', nome: 'Xeon E5-2680 v4', re: /E5-2680 v4/i, nucleos: 14, threads: 28, base: 2.4, turbo: 3.3, todos: 2.9, umThread: 45, multi: 72, soquete: 'LGA2011-3', watts: 120 },
  { id: 'e5-2690v4', nome: 'Xeon E5-2690 v4', re: /E5-2690 v4/i, nucleos: 14, threads: 28, base: 2.6, turbo: 3.5, todos: 3.2, umThread: 48, multi: 79, soquete: 'LGA2011-3', watts: 135 },
  { id: 'e5-2697v4', nome: 'Xeon E5-2697 v4', re: /E5-2697 v4/i, nucleos: 18, threads: 36, base: 2.3, turbo: 3.6, todos: 2.8, umThread: 47, multi: 90, soquete: 'LGA2011-3', watts: 145 },
  { id: 'e5-2667v4', nome: 'Xeon E5-2667 v4', re: /E5-2667 v4/i, nucleos: 8, threads: 16, base: 3.2, turbo: 3.6, todos: 3.5, umThread: 50, multi: 52, soquete: 'LGA2011-3', watts: 135 },
  { id: 'r7-7700', nome: 'Ryzen 7 7700', re: /Ryzen 7 7700(?!X)/i, nucleos: 8, threads: 16, base: 3.8, turbo: 5.3, todos: 5.0, umThread: 100, multi: 100, soquete: 'AM5', watts: 65 },
];

/** Plataformas: o que cada placa aceita. */
export const PLATAFORMAS = {
  X99: { soquete: 'LGA2011-3', ram: 'DDR4', canais: 4, ramMaxMhz: 2400, pcie: 3, rebar: false, cpus: ['e5-2680v4', 'e5-2690v4', 'e5-2697v4', 'e5-2667v4'] },
  B650: { soquete: 'AM5', ram: 'DDR5', canais: 2, ramMaxMhz: 6000, pcie: 4, rebar: true, cpus: ['r7-7700'] },
};

export function acharGpu(nome, vramGb) {
  const cands = GPUS.filter((g) => g.re.test(nome));
  if (!cands.length) return null;
  return cands.reduce((a, b) => (Math.abs(b.vram - vramGb) < Math.abs(a.vram - vramGb) ? b : a));
}

export const acharCpu = (nome) => CPUS.find((c) => c.re.test(nome)) || null;

export function plataformaDa(placa = '', cpu = null) {
  if (/x99/i.test(placa) || cpu?.soquete === 'LGA2011-3') return 'X99';
  if (/b650|x670|a620/i.test(placa) || cpu?.soquete === 'AM5') return 'B650';
  return null;
}

/** Uso -> quanto cada parte pesa (somam 1). */
export const PESOS = {
  edicao: { cpu: 0.4, gpu: 0.3, ram: 0.2, armazenamento: 0.1 },
  equilibrado: { cpu: 0.3, gpu: 0.4, ram: 0.2, armazenamento: 0.1 },
  jogos: { cpu: 0.3, gpu: 0.55, ram: 0.1, armazenamento: 0.05 },
};

export const NOME_USO = { edicao: 'edição, motion e design', equilibrado: 'edição, motion, design e jogos (equilibrado)', jogos: 'jogos' };
