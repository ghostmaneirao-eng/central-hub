// Monitor do PC: pagina. Estado de /api/estado; graficos de /api/ao-vivo a cada 2 s.
// Os modulos ficam em js/: comum (estado e DOM), vistas, vivo, pc3d-ui e acoes.
import { $, el, fecharFolha } from './js/comum.js';
import { atualizarPrecos, aoVivo, carregar, lacoProcessos, moverIndicador, perfil, reler, rodarTestes, trocarVista } from './js/acoes.js';
import { ligarPc3d } from './js/pc3d-ui.js';
import { desenharVivo, montarVivo } from './js/vivo.js';

function nomeSurgindo() {
  const alvo = $('nome');
  [...'Monitor do PC'].forEach((c, i) => alvo.append(el('span', { class: 'letra', style: `--i:${i}` }, c === ' ' ? ' ' : c)));
}

nomeSurgindo();
montarVivo();
ligarPc3d();
for (const b of document.querySelectorAll('[data-vista]')) b.addEventListener('click', () => trocarVista(b.dataset.vista));
$('b-testes').addEventListener('click', () => {
  trocarVista('vivo');
  rodarTestes();
});
$('b-precos').addEventListener('click', atualizarPrecos);
$('b-reler').addEventListener('click', reler);
$('b-perfil').addEventListener('click', perfil);
$('fechar').addEventListener('click', fecharFolha);
$('veu').addEventListener('click', fecharFolha);
document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('folha').classList.contains('hidden') && fecharFolha());
window.addEventListener('resize', () => {
  desenharVivo();
  moverIndicador();
});
document.fonts?.ready.then(moverIndicador);
moverIndicador();
carregar();
aoVivo();
lacoProcessos();
