// Relogio unico das telas: todo "a cada X ms" passa por aqui. Com a aba escondida os de tela param
// (nada de desenhar numero que ninguem ve) e voltam na hora quando ela aparece. `sempre` = segue rodando.
const tarefas = new Set();

export function aCada(ms, fn, { sempre = false } = {}) {
  const t = { ms, fn, sempre, id: 0 };
  const ligar = () => {
    clearInterval(t.id);
    t.id = setInterval(fn, ms);
  };
  t.ligar = ligar;
  tarefas.add(t);
  if (sempre || !document.hidden) ligar();
  return () => {
    clearInterval(t.id);
    tarefas.delete(t);
  };
}

document.addEventListener('visibilitychange', () => {
  for (const t of tarefas) {
    if (t.sempre) continue;
    if (document.hidden) clearInterval(t.id);
    else {
      t.fn();
      t.ligar();
    }
  }
});

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Numero que desliza do valor antigo ate o novo (300 ms). Texto (ex.: "–") troca direto. */
export function animarNumero(el, alvo, casas = 0) {
  const fim = Number(alvo);
  const ini = Number(el.dataset.v);
  el.dataset.v = Number.isFinite(fim) ? String(fim) : '';
  if (!Number.isFinite(fim) || !Number.isFinite(ini) || quieto() || ini === fim) {
    el.textContent = Number.isFinite(fim) ? fim.toFixed(casas) : String(alvo);
    return;
  }
  cancelAnimationFrame(Number(el.dataset.raf));
  const t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / 300);
    const e = 1 - (1 - k) ** 3;
    el.textContent = (ini + (fim - ini) * e).toFixed(casas);
    if (k < 1) el.dataset.raf = String(requestAnimationFrame(passo));
  };
  el.dataset.raf = String(requestAnimationFrame(passo));
}

/** Mini grafico de linha (ultimos N pontos) num <canvas>. */
export function criarFaisca(canvas, { pontos = 30, cor = '#4c8dff' } = {}) {
  const vals = [];
  return (v) => {
    vals.push(Number(v) || 0);
    if (vals.length > pontos) vals.shift();
    const dpr = devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    const max = Math.max(1, ...vals);
    const x = (i) => (i / (pontos - 1)) * w;
    const y = (v) => h - 2 - (v / max) * (h - 4);
    g.beginPath();
    vals.forEach((v, i) => (i ? g.lineTo(x(i + pontos - vals.length), y(v)) : g.moveTo(x(pontos - vals.length), y(v))));
    g.strokeStyle = cor;
    g.lineWidth = 1.5;
    g.lineJoin = 'round';
    g.stroke();
    g.lineTo(x(pontos - 1), h);
    g.lineTo(x(pontos - vals.length), h);
    g.closePath();
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, cor + '55');
    grad.addColorStop(1, cor + '00');
    g.fillStyle = grad;
    g.fill();
  };
}

/** Emoji que sobe e some dentro de `camada` (reacoes de quem assiste). */
export function soltarReacao(camada, emoji, nome) {
  if (!camada) return;
  const d = document.createElement('span');
  d.className = 'reacao';
  const fig = /^img:([0-5])$/.exec(emoji); // figurinha da sala (servida por /reacao/N)
  if (fig) d.append(Object.assign(document.createElement('img'), { src: `/reacao/${fig[1]}`, alt: '' }));
  else d.textContent = emoji;
  if (nome) d.title = nome;
  d.style.left = `${10 + Math.random() * 80}%`;
  camada.append(d);
  if (quieto()) return setTimeout(() => d.remove(), 1200);
  const lado = (Math.random() - 0.5) * 60;
  d.animate(
    [
      { transform: 'translate(0, 0) scale(0.6)', opacity: 0 },
      { transform: `translate(${lado * 0.3}px, -40px) scale(1.15)`, opacity: 1, offset: 0.15 },
      { transform: `translate(${lado}px, -180px) scale(1)`, opacity: 0 },
    ],
    { duration: 1800 + Math.random() * 600, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' },
  ).onfinish = () => d.remove();
}
