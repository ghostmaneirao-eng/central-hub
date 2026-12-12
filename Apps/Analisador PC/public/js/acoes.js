// Acoes do rodape, troca de vista, render e os lacos de leitura do servidor.
import { $, S, abrirFolha, api, aviso, anel, data, el, fecharFolha, icone, reais, SIT } from './comum.js';
import { vistaGeral, vistaIdeal, vistaPecas, vistaUpgrades } from './vistas.js';
import { atualizarProcessos, desenharVivo, vigiarTemperatura, vistaTestes } from './vivo.js';
import { abrirPc3d, pararPc3d } from './pc3d-ui.js';

/* ---------- acoes ---------- */
export async function rodarTestes() {
  try {
    await api('/api/testes', {});
    aviso('Testes rodando: uns 15 segundos.');
    await carregar();
  } catch (e) {
    aviso(e.message);
  }
}

export function perfil() {
  const p = S.E.perfil;
  const erro = el('span', { class: 'erro', id: 'orc-erro', role: 'alert' });
  const form = el('form', { onsubmit: salvarPerfil },
    el('div', { class: 'campo' }, el('label', { for: 'f-uso' }, 'Uso principal'),
      el('select', { id: 'f-uso', name: 'uso' }, [['equilibrado', 'Edição, motion e jogos (equilibrado)'], ['edicao', 'Edição, motion e design primeiro'], ['jogos', 'Jogos primeiro']].map(([v, t]) => el('option', { value: v, selected: p.uso === v }, t)))),
    el('div', { class: 'campo' }, el('label', { for: 'f-orc' }, 'Orçamento para trocas (R$)'), el('input', { id: 'f-orc', name: 'orcamento', inputmode: 'numeric', autocomplete: 'off', value: p.orcamento, 'aria-describedby': 'orc-erro' }), erro),
    el('h3', {}, 'Fonte (o Windows não consegue ler)'),
    el('div', { class: 'campo' }, el('label', { for: 'f-fn' }, 'Modelo'), el('input', { id: 'f-fn', name: 'fnome', autocomplete: 'off', value: p.fonte?.nome || '' })),
    el('div', { class: 'campo' }, el('label', { for: 'f-fw' }, 'Potência (W)'), el('input', { id: 'f-fw', name: 'fwatts', inputmode: 'numeric', autocomplete: 'off', value: p.fonte?.watts || '' })),
    el('div', { class: 'campo' }, el('label', { for: 'f-fs' }, 'Selo 80 Plus'), el('input', { id: 'f-fs', name: 'fselo', autocomplete: 'off', value: p.fonte?.selo || '' })),
    el('div', { class: 'campo' }, el('button', { class: 'botao primario vidro-azul', type: 'submit' }, 'Salvar')));
  abrirFolha('Uso, orçamento e fonte', form);
}

export async function salvarPerfil(ev) {
  ev.preventDefault();
  const f = ev.target;
  const orc = Number(String(f.orcamento.value).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(orc) || orc < 0) {
    $('orc-erro').textContent = 'Digite só o valor, por exemplo 2000.';
    f.orcamento.focus();
    return;
  }
  try {
    S.E = await api('/api/perfil', { uso: f.uso.value, orcamento: orc, fonte: { nome: f.fnome.value, watts: Number(f.fwatts.value), selo: f.fselo.value, modular: S.E.perfil.fonte?.modular } });
    fecharFolha();
    render();
    aviso('Salvo. A análise já foi refeita.');
  } catch (e) {
    aviso(e.message);
  }
}

export async function atualizarPrecos() {
  const b = $('b-precos');
  b.disabled = true;
  b.classList.add('girando');
  try {
    const r = await api('/api/precos', {});
    S.E = r.estado;
    render();
    aviso(`${r.lidas} preço(s) lido(s) das páginas das lojas. ${r.falhas ? r.falhas + ' não responderam e ficaram com o preço anterior. ' : ''}Pichau, Terabyte e Mercado Livre bloqueiam leitura automática: confira pelo link.`);
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
  }
}

export async function reler() {
  const b = $('b-reler');
  b.disabled = true;
  b.classList.add('girando');
  try {
    S.E = await api('/api/reler', {});
    render();
  } catch (e) {
    aviso(e.message);
  } finally {
    b.disabled = false;
    b.classList.remove('girando');
  }
}

/* ---------- render ---------- */
/** Fundo da aba ativa que desliza ate a aba clicada (antes: transicao do navegador + entrada das linhas, dobrado). */
export function moverIndicador() {
  const nav = $('vistas');
  let ind = nav.querySelector('.indicador');
  if (!ind) {
    ind = el('span', { class: 'indicador', 'aria-hidden': 'true' });
    nav.prepend(ind);
    requestAnimationFrame(() => nav.classList.add('pronto'));
  }
  const b = nav.querySelector('[aria-pressed="true"]');
  if (!b) return;
  ind.style.width = `${b.offsetWidth}px`;
  ind.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
}

export function trocarVista(v) {
  if (S.vista === 'pc3d' && v !== 'pc3d') pararPc3d();
  if (v === 'pc3d') abrirPc3d();
  S.vista = v;
  for (const b of document.querySelectorAll('[data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === v));
  moverIndicador();
  for (const s of document.querySelectorAll('.vista')) s.classList.toggle('hidden', s.id !== 'v-' + v);
  render();
  desenharVivo();
  atualizarProcessos();
}

export function render() {
  if (!S.E) return;
  const a = S.E.analise;
  $('n-pecas').textContent = a ? a.pecas.length : '';
  $('n-upgrades').textContent = a ? a.upgrades.length : '';
  const ocupado = S.E.lendo || S.E.testando || S.E.atualizandoPrecos;
  $('ponto').classList.toggle('ativo', ocupado || S.pontos.length > 0);
  $('estado').textContent = S.E.testando ? 'Rodando os testes leves…' : S.E.lendo ? 'Lendo as peças…' : a ? `Gargalo: ${a.pecas.find((p) => p.id === a.gargalo.id).tipo.toLowerCase()} · medindo ao vivo` : S.E.erroPc || 'Lendo as peças…';
  $('b-testes').disabled = S.E.testando;
  $('b-testes').classList.toggle('girando', S.E.testando);
  if (S.vista === 'geral') $('v-geral').replaceChildren(...vistaGeral());
  if (S.vista === 'pecas') $('lista-pecas').replaceChildren(...vistaPecas());
  if (S.vista === 'upgrades') $('v-upgrades').replaceChildren(...vistaUpgrades());
  if (S.vista === 'ideal') $('v-ideal').replaceChildren(...vistaIdeal());
  if (S.vista === 'vivo') vistaTestes();
}

export async function carregar() {
  // aba escondida nao pergunta nada: sem perguntas o servidor para de medir
  if (document.hidden && S.E) return void setTimeout(carregar, 8000);
  try {
    // so redesenha quando muda o que a pessoa le (nota, plano, testes); o pico de VRAM ao vivo nao reanima as linhas
    const chave = (x) => JSON.stringify([x?.pc, x?.perfil, x?.testes, x?.testando, x?.lendo, x?.analise?.nota, x?.analise?.plano, x?.catalogo?.atualizado]);
    const antes = chave(S.E);
    S.E = await api('/api/estado');
    if (chave(S.E) !== antes) render();
  } catch {
    $('estado').textContent = 'Sem resposta do servidor do Analisador.';
  }
  setTimeout(carregar, S.E?.lendo || S.E?.testando ? 1500 : 8000);
}

export async function aoVivo() {
  if (document.hidden) return void setTimeout(aoVivo, 2000);
  try {
    S.pontos = (await api('/api/ao-vivo')).pontos;
    desenharVivo();
    vigiarTemperatura();
  } catch {
    /* o estado ja avisa */
  }
  setTimeout(aoVivo, 2000);
}


/** Programas que mais pesam: a cada 5 s, so com a aba Ao vivo aberta. */
export function lacoProcessos() {
  atualizarProcessos();
  setTimeout(lacoProcessos, 5000);
}
