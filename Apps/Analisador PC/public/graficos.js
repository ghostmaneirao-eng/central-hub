// Grafico de linha em canvas (sem biblioteca): serie unica, area suave, escala fixa 0..max,
// deslize entre leituras e ponto atual pulsando.
export function desenharLinha(canvas, valores, { max = 100, cor = '#4c8dff', desl = 1, pulso = 0 } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  // linhas de referencia em 50% e 100%
  g.strokeStyle = 'rgba(255,255,255,0.07)';
  g.lineWidth = 1;
  for (const f of [0.5, 1]) {
    const y = Math.round(h - f * (h - 4)) + 0.5;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }

  const pts = valores.filter((v) => v != null);
  if (pts.length < 2) return;
  // a escala acompanha o historico: com poucas leituras a linha ja ocupa a largura toda (ate ~3 min na tela)
  const n = Math.max(20, Math.min(90, valores.length));
  const vis = valores.slice(-n);
  const passo = w / (n - 1);
  // desl: 0..1 do caminho do ultimo passo; a linha entra pela direita e desliza em vez de pular
  const x0 = w - (vis.length - 1) * passo + (1 - desl) * passo;
  const y = (v) => h - (Math.min(max, Math.max(0, v ?? 0)) / max) * (h - 8) - 4;

  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.beginPath();
  vis.forEach((v, i) => (i ? g.lineTo(x0 + i * passo, y(v)) : g.moveTo(x0, y(v))));
  g.strokeStyle = cor;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.stroke();
  const xFim = x0 + (vis.length - 1) * passo;
  g.lineTo(xFim, h);
  g.lineTo(x0, h);
  g.closePath();
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, cor + '55');
  grad.addColorStop(1, cor + '00');
  g.fillStyle = grad;
  g.fill();
  g.restore();

  // ponto do valor atual, com um halo que pulsa
  const ult = vis.at(-1);
  if (ult != null) {
    const cx = Math.min(w - 4, xFim);
    g.beginPath();
    g.arc(cx, y(ult), 4 + pulso * 5, 0, Math.PI * 2);
    g.fillStyle = cor + Math.round((1 - pulso) * 80).toString(16).padStart(2, '0');
    g.fill();
    g.beginPath();
    g.arc(cx, y(ult), 3.5, 0, Math.PI * 2);
    g.fillStyle = cor;
    g.fill();
  }
}
