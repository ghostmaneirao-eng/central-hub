// QR surgindo em onda (pedido do usuario, 2026-11-26), igual no Compartilhar Tela e no Controle Remoto.
// Recebe o SVG da biblioteca `qrcode` (um <path> com uma linha por fileira: "M x y h n m dx dy ...") e redesenha
// cada quadradinho como <rect>. Os quadradinhos nascem do centro para fora; ao renovar, o QR antigo se
// desfaz em onda e o novo surge. So transform/opacity. Com "reduzir movimento" troca sem animar.
// Estilos: .qr-onda (no CSS de cada app).

const NS = 'http://www.w3.org/2000/svg';
const PASSO_MS = 26; // atraso por "anel" a partir do centro
const MAX_MS = 520;

/** Le o path do qrcode e devolve {tam, modulos: [[x,y],...]}. */
export function lerModulos(svgTexto) {
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svgTexto);
  const tam = vb ? Number(vb[1]) : 0;
  const caminhos = [...svgTexto.matchAll(/<path[^>]*stroke="([^"]+)"[^>]*d="([^"]+)"/g)];
  // o caminho escuro e o que nao e a cor de fundo (o qrcode desenha o fundo como fill, os modulos como stroke)
  const d = caminhos.length ? caminhos[caminhos.length - 1][2] : '';
  const modulos = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, a, b] of d.matchAll(/([MmHh])\s*(-?[\d.]+)(?:[ ,](-?[\d.]+))?/g)) {
    const n1 = Number(a);
    const n2 = Number(b);
    if (cmd === 'M') {
      x = n1;
      y = n2;
    } else if (cmd === 'm') {
      x += n1;
      y += n2;
    } else {
      const fim = cmd === 'h' ? x + n1 : n1;
      for (let i = Math.round(x); i < Math.round(fim); i++) modulos.push([i, Math.floor(y)]);
      x = fim;
    }
  }
  return { tam, modulos };
}

const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function montar({ tam, modulos }, cor) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${tam} ${tam}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.classList.add('qr-onda');
  const c = tam / 2;
  for (const [x, y] of modulos) {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x);
    r.setAttribute('y', y);
    r.setAttribute('width', 1.02);
    r.setAttribute('height', 1.02);
    r.setAttribute('fill', cor);
    const dist = Math.hypot(x + 0.5 - c, y + 0.5 - c);
    r.style.setProperty('--d', `${Math.min(MAX_MS, Math.round(dist * PASSO_MS))}ms`); // a saida usa 45% deste atraso
    svg.append(r);
  }
  return svg;
}

/**
 * Mostra o QR em `caixa` com a onda. Se ja havia um QR, ele se desfaz antes (do centro para fora).
 * `svgTexto` = saida de QRCode.toString(..., {type:'svg'}). Devolve uma Promise que termina quando o novo surgiu.
 */
export async function mostrarQrEmOnda(caixa, svgTexto, { cor = '#0b0c0f' } = {}) {
  const dados = lerModulos(svgTexto);
  if (!dados.tam || !dados.modulos.length) {
    caixa.innerHTML = svgTexto; // formato inesperado: mostra o original
    return;
  }
  const antigo = caixa.querySelector('svg.qr-onda');
  const novo = montar(dados, cor);
  if (parado()) {
    caixa.replaceChildren(novo);
    novo.classList.add('pronto');
    return;
  }
  if (antigo) {
    antigo.classList.remove('pronto'); // 'pronto' desliga as animacoes e venceria a saida
    antigo.classList.add('sai');
    await new Promise((r) => setTimeout(r, Math.round(MAX_MS * 0.45) + 300));
  }
  caixa.replaceChildren(novo);
  // depois da onda, tira as animacoes (o QR fica estatico e nitido para a camera)
  await new Promise((r) => setTimeout(r, MAX_MS + 480));
  novo.classList.add('pronto');
}
