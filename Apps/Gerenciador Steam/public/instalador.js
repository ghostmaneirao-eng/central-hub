// Instalador embaixo do resultado: escolhe o SSD (bibliotecas da Steam), baixa e acompanha o download.
import { api, el, gb, icone, imgCapa } from './util.js';

let libEscolhida = localStorage.getItem('gs-lib') || '';
const seguindo = new Map(); // appid -> intervalo do acompanhamento (um por jogo, mesmo redesenhando)

export function instalador(jogo, { aoTerminar } = {}) {
  const caixa = el('section', { class: 'cartao fosco instalador', 'aria-label': 'Instalar' },
    el('div', { class: 'esqueleto', style: 'height: 20px; width: 40%; margin-bottom: var(--s3)' }),
    el('div', { class: 'esqueleto', style: 'height: 60px; width: 100%' }),
    el('div', { class: 'esqueleto', style: 'height: 60px; width: 100%' }));
  let libs = [];

  function desenha(msg) {
    if (!libs.length)
      return caixa.replaceChildren(el('h3', {}, 'Instalar'), el('p', { class: 'mut small' }, 'Não achei bibliotecas da Steam neste PC.'), el('a', { class: 'botao', href: `steam://install/${jogo.appid}` }, 'Abrir a instalação na Steam'));
    if (!libs.some((l) => l.caminho === libEscolhida)) libEscolhida = [...libs].sort((a, b) => b.livre - a.livre)[0].caminho;
    const opcoes = libs.map((l) => {
      const usado = l.total ? 1 - l.livre / l.total : 0;
      return el('button', { class: 'ssd', type: 'button', role: 'radio', 'aria-checked': String(l.caminho === libEscolhida), onclick: () => { libEscolhida = l.caminho; localStorage.setItem('gs-lib', l.caminho); desenha(); } },
        el('span', { class: 'ssd-letra' }, l.caminho.slice(0, 2)),
        el('span', { class: 'ssd-txt' }, el('b', {}, `${gb(l.livre)} livres`), el('small', { class: 'mut' }, `${l.jogos} jogo(s) · ${l.padrao ? 'biblioteca principal' : l.caminho}`)),
        el('span', { class: 'ssd-barra' }, el('i', { style: `--v:${Math.round(usado * 100)}` })));
    });
    caixa.replaceChildren(
      el('div', { class: 'instalador-topo' }, el('h3', {}, 'Baixar em qual SSD?'), el('span', { class: 'mut small' }, 'O download começa na Steam.')),
      el('div', { class: 'ssds', role: 'radiogroup', 'aria-label': 'SSD' }, opcoes),
      listaDoSsd(libEscolhida),
      msg || el('div', { class: 'acoes' }, el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => baixar(false) }, icone('baixar'), `Baixar no ${libEscolhida.slice(0, 2)}`)),
    );
  }

  /** Barra do download, lida do appmanifest a cada 2 s. Termina virando "Jogar agora". */
  function acompanhar() {
    const barra = el('i', { style: '--v:0' });
    const txt = el('span', { class: 'mut small num' }, 'Esperando a Steam começar…');
    const alerta = el('p', { class: 'erro hidden' });
    caixa.replaceChildren(
      el('div', { class: 'instalador-topo' }, el('h3', {}, 'Baixando'), txt),
      el('div', { class: 'progresso' }, barra),
      alerta,
    );
    clearInterval(seguindo.get(jogo.appid));
    const t = setInterval(async () => {
      if (!caixa.isConnected) return clearInterval(t);
      const p = await api(`/api/download/${jogo.appid}`).catch(() => null);
      if (!p || p.estado === 'nenhum') return;
      if (p.estado === 'instalado') {
        clearInterval(t);
        seguindo.delete(jogo.appid);
        caixa.classList.add('pronto');
        caixa.replaceChildren(el('div', { class: 'instalador-topo' }, el('h3', {}, 'Pronto para jogar'), el('span', { class: 'ok-txt' }, `Instalado no ${p.biblioteca.slice(0, 2)}`)),
          el('a', { class: 'botao primario vidro-azul', href: `steam://run/${jogo.appid}` }, icone('jogar'), 'Jogar agora'));
        return aoTerminar?.();
      }
      const pct = p.total ? Math.min(100, (p.baixado / p.total) * 100) : 0;
      barra.style.setProperty('--v', pct.toFixed(1));
      txt.textContent = p.total ? `${gb(p.baixado)} de ${gb(p.total)} · ${Math.floor(pct)}% · ${p.biblioteca.slice(0, 2)}` : 'Na fila de downloads da Steam…';
      alerta.classList.toggle('hidden', !p.falta);
      alerta.textContent = p.falta ? `O jogo tem ${gb(p.total)} e o ${p.biblioteca.slice(0, 2)} não tem espaço para tudo. Libere espaço ou troque de SSD na Steam.` : '';
    }, 2000);
    seguindo.set(jogo.appid, t);
  }

  async function baixar(fecharSteam) {
    desenha(el('p', { class: 'mut small' }, fecharSteam ? 'Fechando a Steam…' : 'Preparando…'));
    try {
      const r = await api('/api/instalar', { appid: jogo.appid, biblioteca: libEscolhida, fecharSteam });
      if (r.precisaFechar)
        return desenha(el('div', { class: 'aviso confirmar' },
          el('p', {}, `A Steam está aberta. Para baixar no ${libEscolhida.slice(0, 2)} ela precisa fechar e abrir de novo (downloads em andamento continuam depois).`),
          el('div', { class: 'acoes' },
            el('button', { class: 'botao primario vidro-azul', type: 'button', onclick: () => baixar(true) }, 'Fechar a Steam e baixar'),
            el('a', { class: 'botao', href: `steam://install/${jogo.appid}` }, 'Escolher na janela da Steam'),
            el('button', { class: 'botao', type: 'button', onclick: () => desenha() }, 'Cancelar'))));
      acompanhar();
    } catch (e) {
      desenha(el('p', { class: 'erro' }, e.message));
    }
  }

  /** Jogos instalados no SSD escolhido: entram de cima para baixo, cada um com "Apagar". */
  function listaDoSsd(caminho) {
    const caixaLista = el('div', { class: 'ssd-jogos', 'aria-live': 'polite' },
      el('div', { class: 'esqueleto', style: 'height: 16px; width: 30%; margin-bottom: var(--s2)' }),
      el('div', { class: 'esqueleto', style: 'height: 48px; width: 100%' }),
      el('div', { class: 'esqueleto', style: 'height: 48px; width: 100%' }),
      el('div', { class: 'esqueleto', style: 'height: 48px; width: 100%' }));
    api('/api/jogos-ssd', { biblioteca: caminho })
      .then(({ jogos }) => {
        if (!caixaLista.isConnected && caixaLista.parentNode) return;
        const total = jogos.reduce((a, j) => a + j.tamanho, 0);
        caixaLista.replaceChildren(
          el('div', { class: 'ssd-jogos-topo' }, el('h4', {}, `Instalados no ${caminho.slice(0, 2)}`), el('span', { class: 'mut small num' }, jogos.length ? `${gb(total)} ocupados` : '')),
          jogos.length ? el('ul', { class: 'lista-cascata' }, jogos.map((j, i) => linhaJogo(j, i))) : el('p', { class: 'mut small' }, 'Nenhum jogo instalado aqui.'),
        );
      })
      .catch((e) => caixaLista.replaceChildren(el('p', { class: 'erro' }, e.message)));
    return caixaLista;
  }

  function linhaJogo(j, i) {
    const acoes = el('div', { class: 'linha-acoes' });
    const li = el('li', { class: 'ssd-jogo', style: `--i:${Math.min(i, 14)}` },
      el('span', { class: 'mini-capa' }, imgCapa(j.appid)),
      el('span', { class: 'ssd-jogo-txt' }, el('b', {}, j.nome), el('small', { class: 'mut num' }, j.baixando ? `baixando · ${gb(j.tamanho)}` : gb(j.tamanho))),
      acoes);
    const normal = () => acoes.replaceChildren(el('button', { class: 'botao peq perigo', type: 'button', 'aria-label': `Apagar ${j.nome}`, onclick: confirmar }, 'Apagar'));
    function confirmar() {
      li.classList.add('confirmando');
      acoes.replaceChildren(
        el('span', { class: 'small' }, `Liberar ${gb(j.tamanho)}?`),
        el('button', { class: 'botao peq perigo cheio', type: 'button', onclick: apagar }, 'Sim, apagar'),
        el('button', { class: 'botao peq', type: 'button', onclick: () => { li.classList.remove('confirmando'); normal(); } }, 'Cancelar'));
    }
    async function apagar() {
      try {
        await api('/api/desinstalar', { appid: j.appid });
      } catch (e) {
        acoes.replaceChildren(el('span', { class: 'erro small' }, e.message));
        return setTimeout(normal, 3000);
      }
      acoes.replaceChildren(el('span', { class: 'mut small' }, 'Confirme na janela da Steam…'));
      // espera a Steam apagar (o manifesto some); ate 2 min
      const fim = Date.now() + 120000;
      const t = setInterval(async () => {
        if (!li.isConnected || Date.now() > fim) {
          clearInterval(t);
          if (li.isConnected) { li.classList.remove('confirmando'); normal(); }
          return;
        }
        const r = await api('/api/jogos-ssd', { biblioteca: libEscolhida }).catch(() => null);
        if (r && !r.jogos.some((x) => x.appid === j.appid)) {
          clearInterval(t);
          li.classList.add('saindo');
          li.addEventListener('animationend', () => li.remove(), { once: true });
          api('/api/bibliotecas').then((x) => { libs = x.bibliotecas; }).catch(() => {});
        }
      }, 3000);
    }
    normal();
    return li;
  }

  // o espaco livre muda a cada download: le de novo sempre que o instalador aparece
  Promise.all([api('/api/bibliotecas'), api(`/api/download/${jogo.appid}`).catch(() => ({ estado: 'nenhum' }))])
    .then(([r, p]) => {
      libs = r.bibliotecas;
      if (p.estado === 'baixando' || p.estado === 'na-fila' || seguindo.has(jogo.appid)) acompanhar();
      else desenha();
    })
    .catch((e) => caixa.replaceChildren(el('p', { class: 'erro' }, e.message)));
  return caixa;
}
