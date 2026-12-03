// Rotas do curriculo visual: dados, importacao do texto, pagina de impressao, PDF e HTML para baixar.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { paginaCV } from '../public/cv-render.js';
import { cvParaVaga, importarDoTexto, normalizar } from './cv.js';
import { gerarPdf, nomeArquivo } from './pdf.js';

export function createRotasCv({ root, armazem, port, json, cabecalhos, gerarPdfImpl = gerarPdf, abrirPastaImpl = abrirPasta }) {
  const pub = path.join(root, 'public');
  const pastaPdf = path.join(armazem.pasta, 'curriculos');

  const css = () => fs.readFileSync(path.join(pub, 'cv.css'), 'utf8');
  /** CSS com as fontes embutidas (para o HTML baixado abrir igual em qualquer lugar). */
  const cssEmbutido = () =>
    css().replace(/url\("\/([\w./-]+\.woff2)"\)/g, (m, rel) => {
      try {
        return `url("data:font/woff2;base64,${fs.readFileSync(path.join(pub, rel)).toString('base64')}")`;
      } catch {
        return m;
      }
    });

  function cvDaVaga(idVaga) {
    const cv = armazem.cv();
    if (!idVaga) return { cv, vaga: null };
    const vaga = armazem.vagas().find((v) => v.id === idVaga);
    return { cv: vaga ? cvParaVaga(cv, vaga, vaga.preparo) : cv, vaga };
  }

  function html(res, corpo, extra = {}) {
    cabecalhos(res, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
    res.writeHead(200);
    res.end(corpo);
  }

  /** GETs. Devolve true se atendeu. */
  function get(req, res, rota, params) {
    if (rota === '/cv/imprimir') {
      const { cv } = cvDaVaga(params.get('vaga'));
      html(res, paginaCV(cv, css(), `Currículo — ${cv.nome}`));
      return true;
    }
    if (rota === '/api/cv') {
      json(res, 200, { cv: armazem.cv() });
      return true;
    }
    if (rota === '/api/cv/html') {
      const { cv, vaga } = cvDaVaga(params.get('vaga'));
      const nome = nomeArquivo('Curriculo', cv.nome, vaga?.empresa).replace(/\.pdf$/, '.html');
      html(res, paginaCV(cv, cssEmbutido(), `Currículo — ${cv.nome}`), { 'Content-Disposition': `attachment; filename="${nome}"` });
      return true;
    }
    const m = rota.match(/^\/api\/cv\/arquivo\/([^/]+\.pdf)$/);
    if (m) {
      const alvo = path.join(pastaPdf, path.basename(m[1]));
      if (!fs.existsSync(alvo)) {
        json(res, 404, { erro: 'PDF não encontrado.' });
        return true;
      }
      cabecalhos(res, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${path.basename(alvo)}"`, 'Cache-Control': 'no-store' });
      res.writeHead(200);
      fs.createReadStream(alvo).pipe(res);
      return true;
    }
    return false;
  }

  /** POSTs. Devolve true se atendeu. */
  async function post(res, rota, corpo) {
    if (rota === '/api/cv') {
      json(res, 200, { ok: true, cv: armazem.salvarCv(normalizar(corpo.cv)) });
      return true;
    }
    if (rota === '/api/cv/importar') {
      const perfil = armazem.perfil();
      if (!perfil.curriculo.trim()) {
        json(res, 400, { erro: 'Cole seu currículo no Perfil antes.' });
        return true;
      }
      const atual = armazem.cv();
      const novo = importarDoTexto(perfil.curriculo, atual);
      // o que o texto nao tem continua como o usuario deixou
      for (const k of ['foto', 'aparencia', 'secoes', 'interesses']) novo[k] = atual[k];
      if (perfil.portfolio && !novo.links.some((l) => l.url === perfil.portfolio)) novo.links.push({ tipo: /behance/i.test(perfil.portfolio) ? 'behance' : 'site', rotulo: '', url: perfil.portfolio });
      json(res, 200, { ok: true, cv: normalizar(novo) });
      return true;
    }
    if (rota === '/api/cv/pdf') {
      const { cv, vaga } = cvDaVaga(corpo.vaga);
      if (!cv.nome.trim()) {
        json(res, 400, { erro: 'Preencha pelo menos o seu nome no currículo.' });
        return true;
      }
      fs.mkdirSync(pastaPdf, { recursive: true });
      const nome = nomeArquivo('Curriculo', cv.nome, vaga?.empresa || vaga?.titulo);
      const destino = path.join(pastaPdf, nome);
      try {
        await gerarPdfImpl({ url: `http://127.0.0.1:${port}/cv/imprimir${vaga ? `?vaga=${vaga.id}` : ''}`, destino });
        json(res, 200, { ok: true, arquivo: nome, url: `/api/cv/arquivo/${encodeURIComponent(nome)}` });
      } catch (e) {
        json(res, 500, { erro: e.message });
      }
      return true;
    }
    if (rota === '/api/cv/mostrar') {
      const alvo = path.join(pastaPdf, path.basename(String(corpo.arquivo || '')));
      if (!fs.existsSync(alvo)) json(res, 404, { erro: 'PDF não encontrado.' });
      else {
        abrirPastaImpl(alvo);
        json(res, 200, { ok: true });
      }
      return true;
    }
    return false;
  }

  return { get, post };
}

/** Abre o Explorador com o arquivo selecionado (para arrastar no site da vaga). */
export function abrirPasta(arquivo) {
  execFile('explorer.exe', [`/select,${arquivo}`], { windowsHide: false }, () => {});
}
