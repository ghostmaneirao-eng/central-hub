// Registro: logs/servidor.log (tudo), eventos.log (entradas, saidas, erros), diag.log (diagnostico do painel).
// Uma linha JSON por evento; cada arquivo gira em 3 MB (vira .1). Guarda os ultimos 300 na memoria para o painel.
import fs from 'node:fs';
import path from 'node:path';

const LIMITE = 3 * 1024 * 1024;
const MEMORIA = 300;

export function createLogger(dir, { console: eco = true, now = () => new Date() } = {}) {
  const recentes = [];
  const ouvintes = new Set();
  let ok = true;
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    ok = false;
  }

  function gravar(nome, obj) {
    if (!ok) return;
    const arq = path.join(dir, nome);
    try {
      if (fs.existsSync(arq) && fs.statSync(arq).size > LIMITE) fs.renameSync(arq, arq + '.1');
      fs.appendFileSync(arq, JSON.stringify(obj) + '\n');
    } catch {
      /* disco cheio ou arquivo preso: o registro nunca derruba o servidor */
    }
  }

  /** log(texto, nivel?, dados?) — nivel: info | ok | warn | error | evento */
  function log(msg, nivel = 'info', dados) {
    const e = { t: now().toISOString(), nivel, msg: String(msg).slice(0, 500), ...(dados ? { dados } : {}) };
    recentes.push(e);
    if (recentes.length > MEMORIA) recentes.shift();
    gravar('servidor.log', e);
    if (nivel !== 'info') gravar('eventos.log', e);
    if (eco) (nivel === 'error' ? console.error : console.log)(`[${e.t.slice(11, 19)}] ${e.msg}`);
    for (const f of ouvintes) f(e);
    return e;
  }
  log.diag = (dados) => gravar('diag.log', { t: now().toISOString(), ...dados });
  log.recentes = (n = MEMORIA) => recentes.slice(-n);
  log.ouvir = (f) => (ouvintes.add(f), () => ouvintes.delete(f));
  log.diagRecente = (n = 100) => {
    try {
      return fs.readFileSync(path.join(dir, 'diag.log'), 'utf8').trim().split('\n').slice(-n).map((l) => JSON.parse(l));
    } catch {
      return [];
    }
  };
  return log;
}
