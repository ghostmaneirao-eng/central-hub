// Os programas que mais pesam agora: CPU (diferenca do tempo de CPU entre duas leituras) e memoria.
// Le pelo PowerShell (Get-Process), so leitura. A GPU por programa o Windows nao expoe sem contadores lentos.
import { execFile } from 'node:child_process';
import os from 'node:os';

const SCRIPT = 'Get-Process | Where-Object { $_.Id -ne 0 } | Select-Object Id,ProcessName,CPU,WorkingSet64 | ConvertTo-Json -Compress';

/** Lista crua do PowerShell -> [{ id, nome, cpuSeg, memBytes }]. */
export function lerLista(json) {
  let l;
  try {
    l = JSON.parse(json);
  } catch {
    return [];
  }
  return [l].flat().filter(Boolean).map((p) => ({ id: p.Id, nome: String(p.ProcessName || ''), cpuSeg: Number(p.CPU) || 0, memBytes: Number(p.WorkingSet64) || 0 }));
}

/** Junta os processos de mesmo nome (chrome tem dezenas) e calcula o % de CPU entre duas leituras. */
export function agrupar(antes, depois, segundos, nucleos = os.cpus().length) {
  const cpuAntes = new Map(antes.map((p) => [p.id, p.cpuSeg]));
  const grupos = new Map();
  for (const p of depois) {
    if (/^(idle|system idle process)$/i.test(p.nome)) continue;
    const g = grupos.get(p.nome) || { nome: p.nome, cpu: 0, memGb: 0, qtd: 0 };
    const d = cpuAntes.has(p.id) ? Math.max(0, p.cpuSeg - cpuAntes.get(p.id)) : 0;
    g.cpu += segundos > 0 ? (d / segundos / nucleos) * 100 : 0;
    g.memGb += p.memBytes / 1024 ** 3;
    g.qtd++;
    grupos.set(p.nome, g);
  }
  return [...grupos.values()].map((g) => ({ ...g, cpu: Math.round(g.cpu * 10) / 10, memGb: Math.round(g.memGb * 100) / 100 }));
}

export function createProcessos({ execImpl = execFile } = {}) {
  let anterior = null;
  const ler = () =>
    new Promise((resolve) => {
      execImpl('powershell', ['-NoProfile', '-Command', SCRIPT], { windowsHide: true, timeout: 10000, maxBuffer: 8 << 20 }, (e, out) => resolve(e ? [] : lerLista(String(out))));
    });
  return {
    /** { cpu:[top 5], memoria:[top 5] }. A primeira chamada mede duas vezes, com 1 s entre elas. */
    async topo(n = 5) {
      if (!anterior) anterior = { t: Date.now(), lista: await ler(), primeira: true };
      if (anterior.primeira) await new Promise((r) => setTimeout(r, 1000));
      const lista = await ler();
      const agora = Date.now();
      const grupos = agrupar(anterior.lista, lista, (agora - anterior.t) / 1000);
      anterior = { t: agora, lista };
      return {
        cpu: [...grupos].sort((a, b) => b.cpu - a.cpu).slice(0, n),
        memoria: [...grupos].sort((a, b) => b.memGb - a.memGb).slice(0, n),
      };
    },
  };
}
