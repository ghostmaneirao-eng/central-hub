// Ajudantes nativos (C#): compilados na primeira vez com o csc do .NET Framework 4 em bin/; plano B (ADR-005):
// se o csc nao existir ou falhar, usa o .exe pronto que vem no pacote em tools/prebuilt/<nome>.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const CSC = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';

export function usarPronto(root, nome, destino, log = () => {}) {
  const pronto = path.join(root, 'tools', 'prebuilt', nome);
  try {
    if (!fs.existsSync(pronto)) return false;
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.copyFileSync(pronto, destino);
    log(`Usando o ${nome} pronto do pacote.`, 'info');
    return true;
  } catch (e) {
    log(`Não consegui usar o ${nome} pronto: ${e.message}`, 'warn');
    return false;
  }
}

/** Garante bin/<exe> atualizado a partir de tools/<fonte>.cs. Devolve {ok, exe, error}. */
export function criarAjudante({ root, fonte, exe: nomeExe, log = () => {}, platform = process.platform, execImpl = execFile }) {
  const src = path.join(root, 'tools', fonte);
  const exe = path.join(root, 'bin', nomeExe);
  let pronto = null;
  function prepare() {
    if (pronto) return pronto;
    pronto = new Promise((resolve) => {
      if (platform !== 'win32') return resolve({ ok: false, exe, error: 'só no Windows' });
      try {
        if (fs.existsSync(exe) && (!fs.existsSync(src) || fs.statSync(exe).mtimeMs >= fs.statSync(src).mtimeMs)) return resolve({ ok: true, exe });
      } catch {
        /* recompila */
      }
      const planoB = (motivo) => {
        if (usarPronto(root, nomeExe, exe, log)) return resolve({ ok: true, exe });
        log(`${nomeExe} indisponível: ${motivo}`, 'warn');
        resolve({ ok: false, exe, error: motivo });
      };
      if (!fs.existsSync(CSC) || !fs.existsSync(src)) return planoB('compilador do .NET Framework não encontrado');
      fs.mkdirSync(path.dirname(exe), { recursive: true });
      execImpl(CSC, ['/nologo', '/optimize', '/platform:x64', '/out:' + exe, src], { windowsHide: true, timeout: 60_000 }, (e, out, err) => {
        if (e) return planoB(String(err || out || e.message).trim().slice(0, 200));
        log(`${nomeExe} pronto.`, 'ok');
        resolve({ ok: true, exe });
      });
    }).then((r) => {
      if (!r.ok) pronto = null; // tenta de novo na proxima vez
      return r;
    });
    return pronto;
  }
  return { prepare, exe };
}
