// Chat da sala, igual para quem transmite e quem assiste: lista com as ultimas mensagens e um campo.
// O servidor limita (1 mensagem a cada 0,8 s por pessoa, 300 caracteres) e guarda as ultimas 50.
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function criarChat(raiz, { enviar, meuId = () => '', aoReceber = () => {} }) {
  raiz.classList.add('chat');
  const lista = Object.assign(document.createElement('ol'), { className: 'chat-lista' });
  lista.setAttribute('aria-live', 'polite');
  const vazio = Object.assign(document.createElement('p'), { className: 'chat-vazio', textContent: 'Ninguém escreveu ainda. Diga oi!' });
  const form = Object.assign(document.createElement('form'), { className: 'chat-campo' });
  const campo = Object.assign(document.createElement('input'), { placeholder: 'Escreva uma mensagem…', maxLength: 300, autocomplete: 'off' });
  campo.setAttribute('aria-label', 'Mensagem do chat');
  const botao = Object.assign(document.createElement('button'), { type: 'submit', className: 'botao primario mini', textContent: 'Enviar' });
  form.append(campo, botao);
  raiz.append(lista, vazio, form);

  form.onsubmit = (e) => {
    e.preventDefault();
    const txt = campo.value.trim();
    if (!txt) return;
    enviar(txt);
    campo.value = '';
  };

  const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  function receber(m, animar = true) {
    vazio.remove();
    const li = document.createElement('li');
    if (m.id === meuId()) li.className = 'minha';
    if (m.id === 'host') li.classList.add('anfitriao');
    const de = Object.assign(document.createElement('b'), { textContent: m.de });
    const quando = Object.assign(document.createElement('time'), { textContent: hora(m.em) });
    const txt = Object.assign(document.createElement('span'), { textContent: m.txt });
    li.append(de, quando, txt);
    const noFim = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 40;
    lista.append(li);
    while (lista.children.length > 100) lista.firstElementChild.remove();
    if (animar && !quieto()) li.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    if (noFim) lista.scrollTop = lista.scrollHeight;
    if (animar) aoReceber(m);
  }
  return {
    receber,
    historico: (itens = []) => itens.forEach((m) => receber(m, false)),
    focar: () => campo.focus(),
  };
}
