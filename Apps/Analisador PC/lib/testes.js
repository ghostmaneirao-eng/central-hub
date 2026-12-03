// Testes leves (uns 15 s no total): CPU com 1 thread e com todas, banda de memoria e leitura/gravacao de disco.
// Nao sao benchmarks oficiais: servem para comparar o PC com ele mesmo e achar o que esta fora do esperado.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';

const CODIGO_CPU = `
const { parentPort, workerData } = require('node:worker_threads');
const fim = Date.now() + workerData.ms;
let n = 0, x = 1;
while (Date.now() < fim) {
  for (let i = 0; i < 20000; i++) { x = (x * 1103515245 + 12345) % 2147483648; x ^= x >>> 7; }
  n++;
}
parentPort.postMessage({ n, x });`;

const CODIGO_RAM = `
const { parentPort, workerData } = require('node:worker_threads');
const a = Buffer.alloc(workerData.mb << 20, 1), b = Buffer.alloc(workerData.mb << 20);
const fim = Date.now() + workerData.ms;
let bytes = 0;
while (Date.now() < fim) { a.copy(b); bytes += a.length * 2; }
parentPort.postMessage({ bytes });`;

function rodar(codigo, dados, quantos) {
  return Promise.all(
    Array.from({ length: quantos }, () =>
      new Promise((resolve, reject) => {
        const w = new Worker(codigo, { eval: true, workerData: dados });
        w.once('message', resolve);
        w.once('error', reject);
      }),
    ),
  );
}

/** Pontos de CPU: milhares de voltas por segundo (1 thread e todas). */
export async function testeCpu({ ms = 2500, threads = os.cpus().length } = {}) {
  const [um] = await rodar(CODIGO_CPU, { ms }, 1);
  const todos = await rodar(CODIGO_CPU, { ms }, threads);
  const umPts = Math.round(um.n / (ms / 1000));
  const todosPts = Math.round(todos.reduce((s, r) => s + r.n, 0) / (ms / 1000));
  return { umThread: umPts, todas: todosPts, escala: +(todosPts / Math.max(1, umPts)).toFixed(1), threads };
}

/** Banda de memoria aproximada (GB/s) copiando blocos grandes em varias threads. */
export async function testeRam({ ms = 2000, threads = Math.min(8, os.cpus().length), mb = 64 } = {}) {
  const r = await rodar(CODIGO_RAM, { ms, mb }, threads);
  return { gbs: +(r.reduce((s, x) => s + x.bytes, 0) / (ms / 1000) / 1e9).toFixed(1), threads };
}

function pastaDoTeste(letra) {
  const sistema = (process.env.SystemDrive || 'C:').slice(0, 1).toUpperCase();
  if (!letra || letra.toUpperCase() === sistema) return os.tmpdir();
  return `${letra.toUpperCase()}:\\`;
}

/** Gravacao e leitura sequencial (MB/s) de um arquivo temporario, apagado no fim. A leitura pode vir do cache do Windows. */
export async function testeDisco({ letra, mb = 512 } = {}) {
  const arq = path.join(pastaDoTeste(letra), `.analisador-pc-teste-${process.pid}.tmp`);
  const bloco = Buffer.alloc(8 << 20, 7);
  const vezes = Math.max(1, Math.round(mb / 8));
  try {
    let t = performance.now();
    const fd = fs.openSync(arq, 'w');
    for (let i = 0; i < vezes; i++) fs.writeSync(fd, bloco);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    const grava = (vezes * 8) / ((performance.now() - t) / 1000);
    t = performance.now();
    const fr = fs.openSync(arq, 'r');
    while (fs.readSync(fr, bloco, 0, bloco.length, null) > 0);
    fs.closeSync(fr);
    const le = (vezes * 8) / ((performance.now() - t) / 1000);
    return { letra: (letra || '').toUpperCase() || 'C', gravaMBs: Math.round(grava), leMBs: Math.round(le), mb: vezes * 8 };
  } finally {
    fs.rmSync(arq, { force: true });
  }
}
