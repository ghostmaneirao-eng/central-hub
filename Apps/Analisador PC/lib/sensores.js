// Leitura ao vivo: CPU e RAM pelo Node, GPU pelo nvidia-smi, temperatura da CPU pelo LibreHardwareMonitor
// (opcional: o Windows nao expoe a temperatura da CPU sem um driver). Guarda os ultimos ~6 min.
import { execFile } from 'node:child_process';
import os from 'node:os';

export const INTERVALO_MS = 2000;
const MAX_PONTOS = 180;
const CAMPOS_GPU = 'utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit,clocks.gr,clocks.max.gr,pcie.link.gen.current,pcie.link.gen.max,pcie.link.width.current,pcie.link.width.max,fan.speed';

const num = (s) => {
  const n = Number(String(s).trim());
  return Number.isFinite(n) ? n : null;
};

/** Uma linha do nvidia-smi (csv, noheader, nounits) -> objeto. */
export function lerLinhaNvidia(linha) {
  const c = String(linha).split(',').map(num);
  if (c.length < 13 || c[2] == null) return null;
  return { uso: c[0], vramUsada: c[1], vramTotal: c[2], temp: c[3], watts: c[4], wattsLimite: c[5], mhz: c[6], mhzMax: c[7], pcieGen: c[8], pcieGenMax: c[9], pcieLargura: c[10], pcieLarguraMax: c[11], ventoinha: c[12] };
}

/** Procura no JSON do LibreHardwareMonitor (servidor web, porta 8085) a temperatura do pacote da CPU. */
export function tempCpuDoLhm(no) {
  let achada = null;
  (function andar(n, dentroCpu) {
    if (!n || achada != null) return;
    const texto = String(n.Text || '');
    const cpu = dentroCpu || /xeon|core|ryzen|cpu/i.test(texto);
    if (cpu && /package|tctl|tdie|core max|core average/i.test(texto) && /°C/.test(String(n.Value || ''))) achada = num(String(n.Value).replace(/[^\d.,-]/g, '').replace(',', '.'));
    for (const f of n.Children || []) andar(f, cpu);
  })(no, false);
  return achada;
}

function amostraCpu() {
  return os.cpus().map((c) => {
    const t = c.times;
    return { ocupado: t.user + t.nice + t.sys + t.irq, total: t.user + t.nice + t.sys + t.irq + t.idle };
  });
}

export function usoCpu(antes, depois) {
  const nucleos = depois.map((d, i) => {
    const a = antes[i] || { ocupado: 0, total: 0 };
    const tot = d.total - a.total;
    return tot > 0 ? Math.round(((d.ocupado - a.ocupado) / tot) * 100) : 0;
  });
  const media = nucleos.length ? Math.round(nucleos.reduce((s, x) => s + x, 0) / nucleos.length) : 0;
  return { media, nucleos, maior: Math.max(0, ...nucleos) };
}

export function createSensores({ execImpl = execFile, fetchImpl = fetch, intervalo = INTERVALO_MS, ocioso = 10 * 60000 } = {}) {
  const pontos = [];
  let anterior = amostraCpu();
  let temNvidia = true;
  let timer = null;
  let ultimoUso = 0;
  const parar = () => {
    clearInterval(timer);
    timer = null;
  };

  function nvidia() {
    if (!temNvidia) return Promise.resolve(null);
    return new Promise((resolve) => {
      execImpl('nvidia-smi', [`--query-gpu=${CAMPOS_GPU}`, '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 5000 }, (err, out) => {
        if (err) {
          if (err.code === 'ENOENT') temNvidia = false;
          return resolve(null);
        }
        resolve(lerLinhaNvidia(String(out).split(/\r?\n/)[0]));
      });
    });
  }

  async function tempCpu() {
    try {
      const r = await fetchImpl('http://127.0.0.1:8085/data.json', { signal: AbortSignal.timeout(800) });
      return r.ok ? tempCpuDoLhm(await r.json()) : null;
    } catch {
      return null;
    }
  }

  async function medir() {
    const agora = amostraCpu();
    const cpu = usoCpu(anterior, agora);
    anterior = agora;
    const [gpu, cpuTemp] = await Promise.all([nvidia(), tempCpu()]);
    const total = os.totalmem();
    const p = { t: Date.now(), cpu: cpu.media, cpuMaior: cpu.maior, nucleos: cpu.nucleos, cpuTemp, ram: Math.round(((total - os.freemem()) / total) * 100), ramUsadaGb: +((total - os.freemem()) / 1024 ** 3).toFixed(1), gpu };
    pontos.push(p);
    if (pontos.length > MAX_PONTOS) pontos.shift();
    return p;
  }

  return {
    medir,
    /** Chamado a cada leitura da pagina: liga a medicao e a desliga depois de `ocioso` ms sem ninguem. */
    usar() {
      ultimoUso = Date.now();
      if (timer) return;
      anterior = amostraCpu();
      timer = setInterval(() => (Date.now() - ultimoUso > ocioso ? parar() : medir().catch(() => {})), intervalo);
      timer.unref?.();
    },
    medindo: () => Boolean(timer),
    parar,
    pontos: () => pontos.slice(),
    /** Resumo do que foi visto: medias e picos (vai para a analise). */
    resumo() {
      const ult = pontos.at(-1) || null;
      const pico = (f) => (pontos.length ? Math.max(...pontos.map(f).filter((x) => x != null), 0) : null);
      return {
        amostras: pontos.length,
        cpuPico: pico((p) => p.cpu),
        cpuTempPico: pico((p) => p.cpuTemp),
        ramPico: pico((p) => p.ram),
        gpuPico: pico((p) => p.gpu?.uso),
        gpuTempPico: pico((p) => p.gpu?.temp),
        vramPico: pico((p) => p.gpu?.vramUsada),
        temSensorCpu: pontos.some((p) => p.cpuTemp != null),
        gpu: ult?.gpu || null,
      };
    },
  };
}
