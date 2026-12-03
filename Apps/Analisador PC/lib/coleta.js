// Inventario das pecas: roda inventario.ps1 (CIM/WMI, so leitura) e normaliza num formato simples.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const GB = 1024 ** 3;
const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const limpo = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function lerInventarioBruto() {
  return new Promise((resolve, reject) => {
    execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(aqui, 'inventario.ps1')], { windowsHide: true, timeout: 60_000, maxBuffer: 4 << 20 }, (err, out) => {
      if (err) return reject(new Error('Não consegui ler as peças pelo Windows: ' + err.message));
      try {
        resolve(JSON.parse(out.replace(/^﻿/, '')));
      } catch {
        reject(new Error('O Windows devolveu um inventário ilegível.'));
      }
    });
  });
}

/** Fabricantes de monitor pelo codigo EDID (os mais comuns). */
const FAB_MONITOR = { GSM: 'LG', AOC: 'AOC', SAM: 'Samsung', DEL: 'Dell', ACI: 'ASUS', AUS: 'ASUS', BNQ: 'BenQ', PHL: 'Philips', HWP: 'HP', LEN: 'Lenovo', AOP: 'AOC', ACR: 'Acer', MSI: 'MSI', GBT: 'Gigabyte' };

export function normalizar(b) {
  const cpu = lista(b.cpu)[0] || {};
  const pentes = lista(b.ram).filter((p) => Number(p.Capacity) > 0);
  const somaPentes = pentes.reduce((s, p) => s + Number(p.Capacity), 0);
  const totalSo = Number(b.ramTotal) || somaPentes;
  // placas genericas as vezes informam pentes errados: o total que o Windows enxerga manda
  const pentesConferem = Math.abs(somaPentes - totalSo) < 2 * GB;
  const gpus = lista(b.gpu)
    .filter((g) => /^PCI\\/i.test(g.PNPDeviceID || ''))
    .map((g) => {
      const m = /VEN_([0-9A-F]{4})&DEV_([0-9A-F]{4})/i.exec(g.PNPDeviceID || '') || [];
      return { nome: limpo(g.Name), driver: g.DriverVersion || '', vendor: (m[1] || '').toUpperCase(), device: (m[2] || '').toUpperCase(), hz: Number(g.CurrentRefreshRate) || 0 };
    });
  // o Windows nao liga o nome do monitor (EDID) a tela: ficam em listas separadas
  const monitores = lista(b.monitores).map((m) => ({ nome: limpo(m.nome), fabricante: FAB_MONITOR[m.fabricante] || limpo(m.fabricante) }));
  const telas = lista(b.telas).map((t) => ({ largura: Number(t.largura) || 0, altura: Number(t.altura) || 0, principal: Boolean(t.principal) }));
  return {
    cpu: {
      nome: limpo(cpu.Name).replace(/\(R\)|\(TM\)|CPU /g, '').replace(/\s+/g, ' ').trim(),
      nucleos: Number(cpu.NumberOfCores) || 0,
      threads: Number(cpu.NumberOfLogicalProcessors) || 0,
      mhz: Number(cpu.MaxClockSpeed) || 0,
      l3mb: Math.round((Number(cpu.L3CacheSize) || 0) / 1024),
      soquetes: lista(b.cpu).length,
    },
    placa: { fabricante: limpo(b.placa?.Manufacturer), modelo: limpo(b.placa?.Product), bios: limpo(b.bios?.SMBIOSBIOSVersion) },
    ram: {
      totalGb: Math.round(totalSo / GB),
      mhz: Math.max(0, ...pentes.map((p) => Number(p.ConfiguredClockSpeed) || Number(p.Speed) || 0)),
      tipo: pentes.some((p) => Number(p.SMBIOSMemoryType) === 26) ? 'DDR4' : pentes.some((p) => Number(p.SMBIOSMemoryType) === 34) ? 'DDR5' : 'DDR',
      registrada: pentes.some((p) => (Number(p.TypeDetail) & 8192) !== 0),
      pentes: pentes.map((p) => ({ gb: Math.round(Number(p.Capacity) / GB), slot: limpo(p.DeviceLocator) })),
      pentesConferem,
      slots: Number(b.slots) || 0,
    },
    gpus,
    discos: lista(b.discos).map((d) => ({ nome: limpo(d.FriendlyName), tipo: limpo(d.MediaType), barramento: limpo(d.BusType), gb: Math.round(Number(d.Size) / 1e9), saude: limpo(d.HealthStatus) })),
    volumes: lista(b.volumes).map((v) => ({ letra: v.DriveLetter, nome: limpo(v.FileSystemLabel), gb: Math.round(Number(v.Size) / 1e9), livreGb: Math.round(Number(v.SizeRemaining) / 1e9) })),
    monitores,
    telas,
    so: { nome: limpo(b.so?.Caption), versao: limpo(b.so?.Version) },
  };
}
