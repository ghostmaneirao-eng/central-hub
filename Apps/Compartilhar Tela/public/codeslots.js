// Codigo em casas animadas (ADR-010; o CodeSlots do React Bits refeito sem React). Um <input> de verdade
// fica por cima, transparente: digitar, colar e o teclado do celular funcionam normalmente.
// Caractere pousa com repique; erro esvazia da ultima para a primeira em vermelho; sucesso = onda.
export function criarCasas(raiz, { tamanho = 6, onCompleto = () => {} } = {}) {
  const input = raiz.querySelector('input');
  const casas = [];
  const grade = document.createElement('div');
  grade.className = 'casas';
  grade.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < tamanho; i++) {
    if (tamanho === 6 && i === 3) grade.append(Object.assign(document.createElement('span'), { className: 'tracinho', textContent: '-' }));
    const c = document.createElement('span');
    c.className = 'casa';
    casas.push(c);
    grade.append(c);
  }
  raiz.prepend(grade);

  const limpo = () => input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

  function desenhar() {
    const v = limpo();
    casas.forEach((c, i) => {
      const ch = v[i] || '';
      if (c.textContent !== ch) {
        c.textContent = ch;
        c.classList.remove('pousa');
        if (ch) {
          void c.offsetWidth; // reinicia a animacao
          c.classList.add('pousa');
        }
      }
      c.classList.toggle('atual', i === Math.min(v.length, tamanho - 1) && document.activeElement === input);
    });
  }

  input.addEventListener('input', () => {
    const v = limpo();
    if (input.value !== v) input.value = v;
    desenhar();
    if (v.length === tamanho) onCompleto(v);
  });
  input.addEventListener('focus', desenhar);
  input.addEventListener('blur', desenhar);

  return {
    valor: limpo,
    definir(v) {
      input.value = String(v || '');
      input.dispatchEvent(new Event('input'));
    },
    /** Erro: as casas ficam vermelhas e esvaziam de tras para frente. */
    erro() {
      raiz.classList.add('erro');
      const n = limpo().length;
      for (let i = n - 1; i >= 0; i--)
        setTimeout(() => {
          input.value = input.value.slice(0, i);
          desenhar();
          if (i === 0) setTimeout(() => raiz.classList.remove('erro'), 250);
        }, (n - 1 - i) * 60 + 300);
    },
    sucesso() {
      casas.forEach((c, i) => setTimeout(() => c.classList.add('onda'), i * 40));
    },
  };
}
