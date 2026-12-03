// Analise em portugues simples: cada peca (o que e, como esta, se vale trocar), o gargalo, os upgrades com
// prioridade e custo medio dentro do orcamento, e a "config ideal". Funcao pura: tudo entra por parametro.
import { acharCpu, acharGpu, CPUS, GPUS, NOME_USO, PESOS, PLATAFORMAS, plataformaDa } from './conhecimento.js';
import { resumoDoItem } from './precos.js';

const lim = (x, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(x)));
const situacao = (nota) => (nota >= 75 ? 'bom' : nota >= 55 ? 'ok' : 'fraco');
const reais = (v) => (v == null ? '—' : 'R$ ' + Math.round(v).toLocaleString('pt-BR'));

function pecaCpu(pc, uso, testes) {
  const k = acharCpu(pc.cpu.nome);
  const um = k?.umThread ?? 50;
  const multi = k?.multi ?? 60;
  const alvoUm = uso === 'jogos' ? 85 : 75;
  const pesoUm = uso === 'edicao' ? 0.4 : 0.55;
  const nota = lim(100 * (pesoUm * Math.min(1, um / alvoUm) + (1 - pesoUm) * Math.min(1, multi / 90)));
  const fraseTeste = testes?.cpu ? ` No teste leve, usar todas as threads rendeu ${testes.cpu.escala}× o de uma thread só.` : '';
  return {
    id: 'cpu', tipo: 'Processador', nome: pc.cpu.nome, nota, situacao: situacao(nota),
    detalhes: [`${pc.cpu.nucleos} núcleos / ${pc.cpu.threads} threads`, k ? `${k.base} GHz (até ${k.turbo} GHz em 1 núcleo, ~${k.todos} GHz em todos)` : `${(pc.cpu.mhz / 1000).toFixed(1)} GHz`, `${pc.cpu.l3mb} MB de cache L3`],
    oQueE: 'O cérebro do PC: faz as contas de tudo. Muitos núcleos ajudam a exportar vídeo e renderizar na CPU; a velocidade de cada núcleo (GHz) é o que deixa a linha do tempo do Premiere e do After Effects fluida e segura o FPS nos jogos.',
    comoEsta: k
      ? `Tem muitos núcleos (bom para exportar), mas cada núcleo é lento para os padrões de hoje: chega a ${k.turbo} GHz, contra 5 GHz ou mais dos processadores atuais. Por isso pré-visualização no After Effects e jogos que dependem de 1 núcleo sentem.${fraseTeste}`
      : `Não tenho este processador na minha base, então a nota é uma estimativa.${fraseTeste}`,
    valeTrocar: k?.id === 'e5-2680v4'
      ? 'Sozinho, quase não vale: o melhor que cabe nesta placa (Xeon E5-2690 v4) é uns 7 a 10% mais rápido. O salto de verdade é trocar a plataforma inteira (processador + placa-mãe + memória), o que fica fora deste orçamento.'
      : 'Depende do orçamento: veja a aba Upgrades.',
    conhecido: k,
  };
}

function pecaGpu(pc, uso, medidas) {
  const g = pc.gpus.find((x) => x.vendor === '10DE') || pc.gpus[0];
  if (!g) return { id: 'gpu', tipo: 'Placa de vídeo', nome: 'Não encontrada', nota: 0, situacao: 'fraco', detalhes: [], oQueE: '', comoEsta: 'Não achei placa de vídeo dedicada.', valeTrocar: 'Sim.' };
  const sm = medidas?.gpu;
  const vram = sm?.vramTotal ? Math.round(sm.vramTotal / 1024) : null;
  const k = acharGpu(g.nome, vram ?? 6);
  const alvo = uso === 'edicao' ? 170 : 200;
  let nota = 100 * Math.min(1, (k?.indice ?? 100) / alvo);
  if ((vram ?? k?.vram ?? 8) <= 6 && uso !== 'jogos') nota -= 10;
  nota = lim(nota);
  const vramPico = medidas?.vramPico && sm?.vramTotal ? Math.round((medidas.vramPico / sm.vramTotal) * 100) : null;
  // parada, a placa baixa o PCIe para economizar: o maximo e o que importa
  const pcie = sm ? `PCIe ${sm.pcieGenMax ?? sm.pcieGen}.0 x${sm.pcieLargura}` : null;
  return {
    id: 'gpu', tipo: 'Placa de vídeo', nome: k ? k.nome : g.nome, nota, situacao: situacao(nota),
    detalhes: [vram ? `${vram} GB de memória de vídeo (VRAM)` : null, pcie, sm?.wattsLimite ? `até ${Math.round(sm.wattsLimite)} W` : null, `driver ${g.driver}`].filter(Boolean),
    oQueE: 'Desenha a imagem dos jogos e acelera Blender (Cycles com OptiX), efeitos do Premiere e do After Effects e a exportação em H.264/H.265 (NVENC). A VRAM é a memória dela: quando enche, cenas do Blender não cabem e o jogo engasga.',
    comoEsta: `É a peça mais fraca do PC para o seu uso. ${vram ? `Os ${vram} GB de VRAM enchem rápido em cenas do Blender, composições pesadas e jogos novos.` : ''}${vramPico != null ? ` Desde que o app abriu, a VRAM chegou a ${vramPico}%.` : ''}`.trim(),
    valeTrocar: 'Sim: é a troca que mais muda o dia a dia (Blender, efeitos e jogos). Prefira 12 GB de VRAM ou mais.',
    conhecido: k,
    vram,
  };
}

function pecaRam(pc, uso, plat) {
  const r = pc.ram;
  const canaisPlaca = PLATAFORMAS[plat]?.canais ?? 2;
  const pentes = r.pentesConferem ? r.pentes.length : null;
  const alvoGb = uso === 'jogos' ? 16 : uso === 'edicao' ? 64 : 32;
  let nota = 100 * Math.min(1, r.totalGb / alvoGb);
  if (pentes != null && pentes < canaisPlaca) nota -= 15;
  if (r.mhz && r.mhz < (PLATAFORMAS[plat]?.ramMaxMhz ?? r.mhz)) nota -= 5;
  nota = lim(nota);
  const canais = pentes == null
    ? `A placa informa ${r.pentes.length} pente(s) somando ${r.pentes.reduce((s, p) => s + p.gb, 0)} GB, mas o Windows enxerga ${r.totalGb} GB: placas-mãe genéricas às vezes informam errado. Abra o gabinete e conte os pentes para saber se os ${canaisPlaca} canais estão em uso.`
    : pentes < canaisPlaca
      ? `Com ${pentes} pente(s), a memória usa ${pentes} de ${canaisPlaca} canais: a placa aceita o dobro de velocidade de transferência com ${canaisPlaca} pentes iguais.`
      : `Os ${canaisPlaca} canais estão em uso.`;
  return {
    id: 'ram', tipo: 'Memória RAM', nome: `${r.totalGb} GB ${r.tipo}${r.mhz ? ' ' + r.mhz + ' MHz' : ''}`, nota, situacao: situacao(nota),
    detalhes: [`${r.slots || '?'} encaixes informados pela placa`, r.registrada ? 'tipo servidor (ECC REG)' : 'tipo não informado (comum ou ECC REG)', `placa ${plat || '?'}: ${canaisPlaca} canais`],
    oQueE: 'A mesa de trabalho: guarda o que está aberto agora. No After Effects, mais RAM = mais segundos de prévia sem renderizar de novo. Pentes iguais em todos os canais deixam tudo mais rápido.',
    comoEsta: `${r.totalGb} GB dão conta de edição em 1080p e de jogos. ${canais}`,
    valeTrocar: r.totalGb >= 32 ? 'Não é urgente. Se for mexer, complete os canais com pentes iguais aos seus (ECC REG com ECC REG, comum com comum: não misture), chegando a 64 GB para o After Effects.' : 'Sim: 32 GB é o mínimo confortável para edição.',
  };
}

function pecaArmazenamento(pc, uso, testes) {
  const temNvme = pc.discos.some((d) => /nvme/i.test(d.barramento));
  const ssd = pc.discos.filter((d) => /ssd/i.test(d.tipo)).length;
  const cheios = pc.volumes.filter((v) => v.gb > 0 && v.livreGb / v.gb < 0.15);
  let nota = temNvme ? 90 : ssd ? 72 : 40;
  if (cheios.length) nota -= 15;
  if (uso === 'jogos') nota += 5;
  nota = lim(nota);
  const t = (testes?.discos || []).map((d) => `${d.letra}: grava ${d.gravaMBs} MB/s, lê ${d.leMBs} MB/s`).join('; ');
  return {
    id: 'armazenamento', tipo: 'Armazenamento', nome: pc.discos.map((d) => `${d.nome} (${d.gb >= 1000 ? (d.gb / 1000).toFixed(0) + ' TB' : d.gb + ' GB'})`).join(' + '), nota, situacao: situacao(nota),
    detalhes: [...pc.discos.map((d) => `${d.nome}: ${d.tipo} ${d.barramento}, ${d.saude === 'Healthy' ? 'saudável' : d.saude}`), ...pc.volumes.map((v) => `${v.letra}: ${v.livreGb} GB livres de ${v.gb} GB`)],
    oQueE: 'Onde ficam os arquivos. SSD SATA lê uns 550 MB/s; um SSD NVMe (no encaixe M.2) chega a 3.000 a 6.000 MB/s, o que ajuda o cache de mídia do Premiere e do After Effects e projetos 4K.',
    comoEsta: `${ssd ? 'São SSDs SATA: rápidos o bastante para o Windows, programas e jogos.' : 'Há disco mecânico: é o que mais deixa o PC lento.'}${cheios.length ? ` O disco ${cheios.map((v) => v.letra + ':').join(', ')} está com menos de 15% livre.` : ''}${t ? ` Teste leve: ${t}.` : ''}`,
    valeTrocar: temNvme ? 'Não.' : 'Não é urgente. Um NVMe de 1 TB só para cache e mídia é um bom "próximo passo" (confira se a placa tem encaixe M.2).',
  };
}

function pecaFonte(perfil, gpu, cpu) {
  const f = perfil.fonte || {};
  const consumo = (cpu.conhecido?.watts ?? 120) + (gpu.conhecido?.watts ?? 150) + 80;
  const nota = f.watts ? lim(f.watts >= consumo * 1.5 ? 95 : f.watts >= consumo * 1.2 ? 75 : 45) : 50;
  return {
    id: 'fonte', tipo: 'Fonte', nome: f.nome ? `${f.nome}${f.watts ? ` ${f.watts} W` : ''}` : 'Não informada', nota, situacao: situacao(nota),
    detalhes: [f.selo ? `80 Plus ${f.selo}` : null, f.modular ? 'modular' : null, `consumo estimado do PC em carga: ~${consumo} W`, 'o Windows não consegue ler a fonte: dado informado por você'].filter(Boolean),
    oQueE: 'Transforma a energia da tomada na energia das peças. Uma fonte boa e com folga protege tudo e permite trocar a placa de vídeo sem trocar a fonte.',
    comoEsta: f.watts ? `Sobra muita folga: o PC puxa uns ${consumo} W em carga e a fonte entrega ${f.watts} W${f.selo ? `, com selo ${f.selo} (eficiente)` : ''}.` : 'Informe a fonte no Perfil para eu conferir a folga.',
    valeTrocar: f.watts >= 650 ? 'Não. Ela aguenta qualquer placa de vídeo das sugestões.' : 'Talvez: confira antes de trocar a placa de vídeo.',
  };
}

function pecaPlaca(pc, plat) {
  const p = PLATAFORMAS[plat];
  return {
    id: 'placa', tipo: 'Placa-mãe', nome: `${pc.placa.fabricante} ${pc.placa.modelo}`.trim(), nota: plat === 'X99' ? 60 : 75, situacao: plat === 'X99' ? 'ok' : 'bom',
    detalhes: p ? [`soquete ${p.soquete}`, `${p.ram} em ${p.canais} canais (até ${p.ramMaxMhz} MHz)`, `PCIe ${p.pcie}.0`, p.rebar ? 'Resizable BAR: sim' : 'Resizable BAR: normalmente não'] : [`BIOS ${pc.placa.bios}`],
    oQueE: 'Liga todas as peças. Ela decide que processador, que memória e quantos canais o PC aceita.',
    comoEsta: plat === 'X99' ? 'Plataforma de servidor de 2014–2016 (versão chinesa). Funciona bem, mas trava as escolhas: só Xeon E5 v3/v4, DDR4 e PCIe 3.0. Sem Resizable BAR, placas Intel Arc perdem muito desempenho.' : 'Plataforma atual.',
    valeTrocar: plat === 'X99' ? 'Só junto com processador e memória (troca de plataforma). Sozinha, não muda nada.' : 'Não.',
  };
}

function pecaMonitores(pc) {
  const telas = pc.telas || [];
  const hz = pc.gpus.find((g) => g.hz)?.hz;
  return {
    id: 'monitores', tipo: 'Monitores', nome: pc.monitores.map((m) => `${m.fabricante} ${m.nome}`).join(' + ') || `${telas.length} tela(s)`, nota: 70, situacao: 'ok',
    detalhes: [...telas.map((t) => `${t.largura}×${t.altura}${t.principal ? ` (principal${hz ? `, ${hz} Hz` : ''})` : ''}`), telas.length > 1 ? `área de trabalho de ${telas.reduce((s, t) => s + t.largura, 0)}×${Math.max(...telas.map((t) => t.altura))}` : null].filter(Boolean),
    oQueE: 'Onde você vê o trabalho. Resolução maior mostra mais linha do tempo; mais Hz deixa jogos mais lisos; para cor, painel IPS calibrado faz diferença.',
    comoEsta: 'Dois monitores ajudam muito na edição (linha do tempo num, prévia no outro). Em 1080p, a placa de vídeo atual já sofre em jogos novos; trocar o monitor antes da placa não traz ganho.',
    valeTrocar: 'Não agora: primeiro a placa de vídeo.',
  };
}

function gargaloDe(pecas, pesos) {
  const cands = pecas.filter((p) => pesos[p.id] != null);
  // a peca mais fraca, ponderada por quanto ela pesa no uso
  const pior = cands.reduce((a, b) => ((100 - b.nota) * pesos[b.id] > (100 - a.nota) * pesos[a.id] ? b : a));
  return { id: pior.id, nome: pior.nome, tipo: pior.tipo, porque: pior.comoEsta };
}

function candidatosUpgrade({ pc, plat, gpu, cpu, ram, arm, perfil, catalogo }) {
  const itens = new Map(catalogo.itens.map((i) => [i.id, i]));
  const custo = (id) => resumoDoItem(itens.get(id) || {});
  const lista = [];
  const pf = PLATAFORMAS[plat];
  const fonteW = perfil.fonte?.watts ?? 0;
  const consumoSem = (cpu.conhecido?.watts ?? 120) + 80;

  for (const item of catalogo.itens.filter((i) => i.tipo === 'gpu')) {
    const k = GPUS.find((g) => g.id === item.modelo);
    if (!k) continue;
    const atual = gpu.conhecido?.indice ?? 100;
    if (k.indice < atual * 1.3) continue;
    const compat = [];
    let bloqueio = null;
    if (pf && k.precisaRebar && !pf.rebar) bloqueio = 'Precisa de Resizable BAR, que esta placa-mãe não tem.';
    if (fonteW && fonteW < (consumoSem + k.watts) * 1.2) bloqueio = 'A fonte não tem folga para ela.';
    compat.push(fonteW ? `Fonte de ${fonteW} W: sobra (pede ~${consumoSem + k.watts} W).` : 'Confira a fonte.');
    if (pf) compat.push(k.linhas === 16 ? `Usa PCIe x16: aproveita tudo do PCIe ${pf.pcie}.0.` : `Usa PCIe x8: no PCIe ${pf.pcie}.0 desta placa perde uns 3 a 8%.`);
    if (item.condicao === 'usada') compat.push('Usada: prefira vendedor com reputação e garantia, peça vídeo dela rodando um jogo e confira a temperatura (até ~80 °C) ao receber.');
    const ganho = Math.round((k.indice / atual - 1) * 100);
    const vramBonus = perfil.uso !== 'jogos' && k.vram >= 12 ? 1.35 : 1;
    lista.push({ id: item.id, tipo: 'gpu', modelo: k.id, modeloNome: k.nome, titulo: `Placa de vídeo: ${item.nome}`, ganho, ganhoTexto: `uns ${ganho}% a mais em jogos; ${k.vram} GB de VRAM (hoje ${gpu.vram ?? '?'} GB)`, compat, bloqueio, custo: custo(item.id), valor: (ganho * vramBonus * (PESOS[perfil.uso]?.gpu ?? 0.4)) });
  }

  const c2690 = CPUS.find((c) => c.id === 'e5-2690v4');
  if (plat === 'X99' && cpu.conhecido && cpu.conhecido.id !== 'e5-2690v4' && cpu.conhecido.soquete === c2690.soquete) {
    const ganho = Math.round((c2690.umThread / cpu.conhecido.umThread - 1) * 100);
    lista.push({ id: 'cpu-2690v4', tipo: 'cpu', titulo: 'Processador: Xeon E5-2690 v4', ganho, ganhoTexto: `uns ${ganho}% por núcleo e ~${Math.round((c2690.multi / cpu.conhecido.multi - 1) * 100)}% em todos`, compat: ['Mesmo soquete LGA2011-3: encaixa nesta placa.', 'Placas X99 chinesas às vezes precisam de BIOS atualizada para v4: confira antes.'], custo: custo('cpu-2690v4'), valor: ganho * (PESOS[perfil.uso]?.cpu ?? 0.3) });
  }

  if (plat === 'X99' && (!pc.ram.pentesConferem || pc.ram.pentes.length < PLATAFORMAS.X99.canais)) {
    lista.push({ id: 'ram-ecc-2x16', tipo: 'ram', titulo: 'Memória: completar os 4 canais', ganho: 15, ganhoTexto: 'até o dobro de banda de memória e mais espaço para prévia no After Effects', compat: ['Só se os seus pentes forem ECC REG (servidor). Se forem comuns, compre comuns: não misture.', 'Antes, abra o gabinete e confira quantos pentes há e de quantos GB.'], custo: custo('ram-ecc-2x16'), valor: 15 * (PESOS[perfil.uso]?.ram ?? 0.2) * 1.5 });
  }

  if (arm.nota < 85) {
    lista.push({ id: 'ssd-nvme-1tb', tipo: 'ssd', titulo: 'SSD NVMe 1 TB para cache e mídia', ganho: 10, ganhoTexto: 'cache do Premiere/After Effects e projetos 4K mais rápidos (6× a leitura de um SATA)', compat: ['Precisa de encaixe M.2 na placa (a maioria das X99 chinesas tem; confira). Em PCIe 3.0 ele roda a ~3.500 MB/s.'], custo: custo('ssd-nvme-1tb'), valor: 10 * (PESOS[perfil.uso]?.armazenamento ?? 0.1) * 2 });
  }
  return lista;
}

/** Monta o plano dentro do orcamento: maior valor por real primeiro, uma troca por tipo. */
export function planoNoOrcamento(upgrades, orcamento) {
  const ordem = upgrades
    .filter((u) => !u.bloqueio && u.custo.medio)
    .sort((a, b) => b.valor / b.custo.medio - a.valor / a.custo.medio || b.valor - a.valor);
  const escolhidos = [];
  const tipos = new Set();
  let total = 0;
  // a melhor GPU que cabe vem antes (e a troca que mais muda), depois o resto por valor/real
  const porValor = [...ordem].sort((a, b) => b.valor - a.valor || a.custo.medio - b.custo.medio);
  for (const u of [...porValor.filter((u) => u.tipo === 'gpu'), ...ordem.filter((u) => u.tipo !== 'gpu')]) {
    if (tipos.has(u.tipo) || total + u.custo.medio > orcamento) continue;
    escolhidos.push(u.id);
    tipos.add(u.tipo);
    total += u.custo.medio;
  }
  return { itens: escolhidos, total, sobra: orcamento - total };
}

function configIdeal(catalogo, plat, perfil) {
  const c = (id) => {
    const it = catalogo.itens.find((i) => i.id === id);
    return it ? { id, nome: it.nome, custo: resumoDoItem(it) } : null;
  };
  const soma = (xs) => xs.reduce((s, x) => s + (x?.custo.medio || 0), 0);
  const fica = `Fica: ${perfil.fonte?.nome ? 'a fonte ' + perfil.fonte.nome : 'a fonte'}, os SSDs e os monitores.`;
  const aqui = plat === 'X99' ? [c('gpu-3060-nova'), c('ram-ecc-2x16'), c('ssd-nvme-1tb'), c('cpu-2690v4')].filter(Boolean) : [];
  const nova = [c('cpu-r7-7700'), c('mb-b650'), c('ram-ddr5-32'), c('gpu-5060ti-16')].filter(Boolean);
  return [
    aqui.length && { id: 'x99', titulo: 'O máximo nesta placa (X99)', porque: `Tira tudo da plataforma atual: placa de vídeo com 12 GB, 64 GB em 4 canais, NVMe para cache e o Xeon mais rápido por núcleo que encaixa. ${fica}`, itens: aqui, total: soma(aqui) },
    { id: 'nova', titulo: 'Plataforma nova (AM5)', porque: `Processador ~2× mais rápido por núcleo (linha do tempo e jogos), DDR5 e PCIe 4.0, mais uma placa de 16 GB de VRAM para Blender e After Effects. Se antes você já trocar a placa de vídeo, ela vai junto e sai desta conta. ${fica}`, itens: nova, total: soma(nova) },
  ].filter(Boolean);
}

export function analisar({ pc, medidas = null, testes = null, perfil, catalogo }) {
  const uso = PESOS[perfil.uso] ? perfil.uso : 'equilibrado';
  const pesos = PESOS[uso];
  const cpu = pecaCpu(pc, uso, testes);
  const plat = plataformaDa(pc.placa.modelo, cpu.conhecido);
  const gpu = pecaGpu(pc, uso, medidas);
  const ram = pecaRam(pc, uso, plat);
  const arm = pecaArmazenamento(pc, uso, testes);
  const pecas = [gpu, cpu, ram, arm, pecaPlaca(pc, plat), pecaFonte(perfil, gpu, cpu), pecaMonitores(pc)];
  const geral = lim(Object.entries(pesos).reduce((s, [id, w]) => s + w * (pecas.find((p) => p.id === id)?.nota ?? 50), 0));
  const upgrades = candidatosUpgrade({ pc, plat, gpu, cpu, ram, arm, perfil: { ...perfil, uso }, catalogo });
  const plano = planoNoOrcamento(upgrades, perfil.orcamento ?? 0);
  for (const u of upgrades) {
    u.noPlano = plano.itens.includes(u.id);
    u.cabe = !u.bloqueio && u.custo.medio != null && u.custo.medio <= (perfil.orcamento ?? 0);
  }
  // prioridade: o que esta no plano, depois o que cabe no orcamento, depois o resto; dentro de cada grupo, o que mais ajuda
  upgrades.sort((a, b) => b.noPlano - a.noPlano || b.cabe - a.cabe || !!a.bloqueio - !!b.bloqueio || b.valor - a.valor);
  upgrades.forEach((u, i) => {
    u.prioridade = i + 1;
    u.custoTexto = `${reais(u.custo.medio)} em média${u.custo.n > 1 ? ` (menor ${reais(u.custo.menor)})` : ''}`;
  });
  return {
    uso, usoTexto: NOME_USO[uso], plataforma: plat, nota: geral,
    gargalo: gargaloDe(pecas, pesos),
    pecas, upgrades, plano, ideal: configIdeal(catalogo, plat, perfil),
  };
}
