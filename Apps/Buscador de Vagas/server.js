// Buscador de Vagas — servidor (1.5.0). node server.js [--open]   (porta 47845 ou PORT)
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './lib/app.js';
import { createArmazem } from './lib/armazem.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 47845;
const url = `http://127.0.0.1:${port}/`;
const log = (msg, nivel = 'info') => console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${nivel === 'info' ? '' : nivel.toUpperCase() + ' '}${msg}`);

function abrir() {
  import('node:child_process').then(({ spawn }) => spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref());
}

const server = http.createServer(createApp({ root, port, log, armazem: createArmazem(path.join(root, 'dados')), automatico: true, encerrar: () => server.close(() => process.exit(0)) }));
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    log(`A porta ${port} já está em uso: o Radar de Vagas provavelmente já está aberto em ${url}`, 'warn');
    if (process.argv.includes('--open')) abrir();
    setTimeout(() => process.exit(1), 300);
  } else log('Erro no servidor: ' + e.message, 'error');
});
server.listen(port, '127.0.0.1', () => {
  log(`Pronto: ${url}`);
  if (process.argv.includes('--open')) abrir();
});
process.on('uncaughtException', (e) => log('Erro inesperado: ' + (e.stack || e.message), 'error'));
