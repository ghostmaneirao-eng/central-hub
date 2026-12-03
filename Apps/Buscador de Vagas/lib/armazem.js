// Dados do usuario em dados/ (fora do Git e dos pacotes): perfil.json e vagas.json. Nada de senha ou login de site.
import fs from 'node:fs';
import path from 'node:path';
import { habilidadesNoTexto } from './analise.js';
import { CV_VAZIO, normalizar } from './cv.js';

export const PERFIL_VAZIO = { curriculo: '', portfolio: '', habilidades: [], nivel: 'júnior', ia: 'auto', preferencias: { cidade: '', remoto: true, presencial: true, internacional: true, salarioMin: null } };

export function createArmazem(pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  const arq = (n) => path.join(pasta, n);
  const ler = (n, padrao) => {
    try {
      return JSON.parse(fs.readFileSync(arq(n), 'utf8').replace(/^﻿/, ''));
    } catch (e) {
      // arquivo ilegivel (nao o que so nao existe): guarda uma copia antes que o proximo gravar o substitua
      if (e.code !== 'ENOENT') try { fs.copyFileSync(arq(n), arq(n) + '.bak'); } catch {}
      return structuredClone(padrao);
    }
  };
  const gravar = (n, obj) => {
    const tmp = arq(n) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 1));
    fs.renameSync(tmp, arq(n));
  };
  return {
    // habilidades sempre recalculadas do curriculo (o vocabulario pode crescer entre versoes)
    perfil() {
      const p = { ...structuredClone(PERFIL_VAZIO), ...ler('perfil.json', PERFIL_VAZIO) };
      return { ...p, habilidades: habilidadesNoTexto(p.curriculo) };
    },
    salvarPerfil(dados) {
      const atual = this.perfil();
      const novo = { ...atual, ...dados, preferencias: { ...atual.preferencias, ...(dados.preferencias || {}) } };
      delete novo.habilidades;
      gravar('perfil.json', novo);
      return this.perfil();
    },
    vagas: () => ler('vagas.json', []),
    salvarVagas: (lista) => gravar('vagas.json', lista),
    // curriculo visual (dados/cv.json, com a foto) e os PDFs em dados/curriculos/
    pasta,
    cv: () => normalizar(ler('cv.json', CV_VAZIO)),
    salvarCv(cv) {
      gravar('cv.json', cv);
      return cv;
    },
  };
}
