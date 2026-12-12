// Analisador PC — servidor. node server.js [--open]   (porta 47850 ou PORT)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, createArmazem } from './lib/app.js';
import { lerInventarioBruto, normalizar } from './lib/coleta.js';
import { createProcessos } from './lib/processos.js';
import { createSensores } from './lib/sensores.js';
import { testeCpu, testeDisco, testeRam } from './lib/testes.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 47850;
const url = `http://127.0.0.1:${port}/`;
const log = (msg, nivel = 'info') => console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${nivel === 'info' ? '' : nivel.toUpperCase() + ' '}${msg}`);

function abrir() {
  import('node:child_process').then(({ spawn }) => spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref());
}

const catalogoBase = JSON.parse(fs.readFileSync(path.join(root, 'lib', 'catalogo-base.json'), 'utf8'));
const sensores = createSensores();
const app = createApp({
  root,
  port,
  log,
  sensores,
  processos: createProcessos(),
  armazem: createArmazem(path.join(root, 'dados'), catalogoBase),
  inventario: async () => normalizar(await lerInventarioBruto()),
  testes: { cpu: testeCpu, ram: testeRam, disco: testeDisco },
  encerrar: () => server.close(() => process.exit(0)),
});
const server = http.createServer(app);
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    log(`A porta ${port} já está em uso: o Monitor do PC provavelmente já está aberto em ${url}`, 'warn');
    if (process.argv.includes('--open')) abrir();
    setTimeout(() => process.exit(1), 300);
  } else log('Erro no servidor: ' + e.message, 'error');
});
server.listen(port, '127.0.0.1', () => {
  log(`Pronto: ${url}`);
  if (process.argv.includes('--open')) abrir();
});
process.on('uncaughtException', (e) => log('Erro inesperado: ' + (e.stack || e.message), 'error'));
