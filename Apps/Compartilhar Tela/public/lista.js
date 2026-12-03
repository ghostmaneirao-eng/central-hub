// Atualiza uma lista item a item: quem nao mudou fica parado, quem mudou troca no lugar, quem entra aparece,
// quem sai desliza para fora e quem muda de posicao desliza ate o novo lugar. Nada pisca ao recarregar.
const quieto = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const SAIDA = 220;

/** Decide o que fazer com cada item (puro, para testar). */
export function planejar(antes, depois) {
  const velhos = new Map(antes.map((a) => [a.chave, a.assinatura]));
  const novos = new Set(depois.map((d) => d.chave));
  return {
    itens: depois.map((d) => ({ chave: d.chave, acao: !velhos.has(d.chave) ? 'entra' : velhos.get(d.chave) === d.assinatura ? 'fica' : 'troca' })),
    saem: antes.filter((a) => !novos.has(a.chave)).map((a) => a.chave),
  };
}

export function atualizarLista(ul, itens, { chave, assinatura, criar }) {
  const atuais = new Map([...ul.children].filter((n) => n.dataset.chave && !n.dataset.saindo).map((n) => [n.dataset.chave, n]));
  const depois = itens.map((it, i) => ({ chave: String(chave(it)), assinatura: assinatura(it), it, i }));
  const plano = planejar(
    [...atuais.values()].map((n) => ({ chave: n.dataset.chave, assinatura: n.dataset.assinatura })),
    depois,
  );
  const anima = !quieto() && typeof ul.animate === 'function';
  const topo = new Map(anima ? [...atuais].map(([k, n]) => [k, n.offsetTop]) : []);

  for (const k of plano.saem) {
    const n = atuais.get(k);
    if (!anima) {
      n.remove();
      continue;
    }
    // sai do fluxo ja na posicao em que estava, para os outros subirem enquanto ele desliza
    Object.assign(n.style, { position: 'absolute', top: `${n.offsetTop}px`, left: `${n.offsetLeft}px`, width: `${n.offsetWidth}px`, pointerEvents: 'none' });
    n.dataset.saindo = '1';
    n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(48px)' }], { duration: SAIDA, easing: 'ease-in', fill: 'forwards' }).finished.then(() => n.remove(), () => n.remove());
  }

  let cursor = ul.firstElementChild;
  depois.forEach((d, i) => {
    const { acao } = plano.itens[i];
    let n = atuais.get(d.chave);
    if (acao !== 'fica') {
      const novo = criar(d.it, d.i);
      novo.dataset.chave = d.chave;
      novo.dataset.assinatura = d.assinatura;
      if (acao === 'troca') {
        novo.classList.add('ja'); // ja estava na tela: sem animacao de entrada
        if (cursor === n) cursor = novo;
        n.replaceWith(novo);
      } else novo.addEventListener('animationend', (e) => e.target === novo && setTimeout(() => novo.classList.add('ja'), 1000)); // espera o anel da nota (900 ms)
      n = novo;
    }
    while (cursor && cursor.dataset.saindo) cursor = cursor.nextElementSibling;
    if (n === cursor) cursor = cursor.nextElementSibling;
    else {
      if (n.isConnected) n.classList.add('ja'); // mover no DOM reiniciaria a entrada
      ul.insertBefore(n, cursor);
    }
  });
  while (cursor) {
    const prox = cursor.nextElementSibling;
    if (!cursor.dataset.saindo) cursor.remove();
    cursor = prox;
  }

  for (const [k, y] of topo) {
    const n = [...ul.children].find((x) => x.dataset.chave === k && !x.dataset.saindo);
    const d = n ? y - n.offsetTop : 0;
    if (d) n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
}
