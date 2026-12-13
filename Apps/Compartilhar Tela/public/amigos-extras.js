// Pecas da aba Amigos que nao dependem do ponto de encontro: som de aviso, janelas (dialog), recorte de imagem,
// grupos e historico de quem voce assistiu (ficam neste PC, no localStorage do painel).

// ---------- som de aviso ----------
export const som = {
  get volume() {
    const v = Number(localStorage.getItem('ct.amigos.volume'));
    return Number.isFinite(v) && localStorage.getItem('ct.amigos.volume') !== null ? v : 0.6;
  },
  set volume(v) {
    localStorage.setItem('ct.amigos.volume', String(Math.max(0, Math.min(1, v))));
  },
  /** Duas notas curtas (sem arquivo de audio). */
  tocar(tipo = 'vivo') {
    if (!this.volume) return;
    try {
      const ac = (som.ac ||= new AudioContext());
      const t0 = ac.currentTime;
      const notas = tipo === 'chamado' ? [784, 988, 1319] : [660, 990];
      notas.forEach((f, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        const t = t0 + i * 0.12;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.25 * this.volume, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(ac.destination);
        o.start(t);
        o.stop(t + 0.4);
      });
    } catch {}
  },
};

// ---------- janela simples ----------
export function abrirJanela(titulo, ...filhos) {
  const d = document.createElement('dialog');
  d.className = 'janela';
  const h = Object.assign(document.createElement('header'), {});
  h.append(Object.assign(document.createElement('h2'), { textContent: titulo }), Object.assign(document.createElement('span'), { className: 'grow' }));
  const x = Object.assign(document.createElement('button'), { className: 'botao fantasma mini', textContent: 'Fechar', type: 'button' });
  x.onclick = () => d.close();
  h.append(x);
  d.append(h, ...filhos.filter(Boolean));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => e.target === d && d.close());
  document.body.append(d);
  d.showModal();
  return d;
}

// ---------- recorte antes de enviar ----------
/** Mostra a imagem num quadro do tamanho final; arrastar move, a barra da zoom. Devolve um Blob WebP ou null. */
export function recortar(arquivo, [w, h], titulo) {
  return new Promise(async (ok) => {
    const bmp = await createImageBitmap(arquivo);
    const escala = Math.min(1, 480 / w);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h, className: 'recorte-tela' });
    c.style.width = `${w * escala}px`;
    c.style.height = `${h * escala}px`;
    const g = c.getContext('2d');
    const base = Math.max(w / bmp.width, h / bmp.height);
    const e = { zoom: 1, x: 0, y: 0 };
    const desenhar = () => {
      const k = base * e.zoom;
      const dw = bmp.width * k;
      const dh = bmp.height * k;
      e.x = Math.min(0, Math.max(w - dw, e.x));
      e.y = Math.min(0, Math.max(h - dh, e.y));
      g.clearRect(0, 0, w, h);
      g.drawImage(bmp, e.x, e.y, dw, dh);
    };
    e.x = (w - bmp.width * base) / 2;
    e.y = (h - bmp.height * base) / 2;
    desenhar();
    let arraste = null;
    c.onpointerdown = (ev) => {
      arraste = { x: ev.clientX, y: ev.clientY, ox: e.x, oy: e.y };
      c.setPointerCapture(ev.pointerId);
    };
    c.onpointermove = (ev) => {
      if (!arraste) return;
      e.x = arraste.ox + (ev.clientX - arraste.x) / escala;
      e.y = arraste.oy + (ev.clientY - arraste.y) / escala;
      desenhar();
    };
    c.onpointerup = () => (arraste = null);
    const zoom = Object.assign(document.createElement('input'), { type: 'range', min: '1', max: '4', step: '0.01', value: '1', className: 'recorte-zoom' });
    zoom.setAttribute('aria-label', 'Zoom');
    zoom.oninput = () => {
      const cx = (w / 2 - e.x) / (base * e.zoom);
      const cy = (h / 2 - e.y) / (base * e.zoom);
      e.zoom = Number(zoom.value);
      e.x = w / 2 - cx * base * e.zoom;
      e.y = h / 2 - cy * base * e.zoom;
      desenhar();
    };
    let feito = false;
    const usar = Object.assign(document.createElement('button'), { className: 'botao primario', textContent: 'Usar esta parte', type: 'button' });
    const dica = Object.assign(document.createElement('p'), { className: 'mut small', textContent: 'Arraste para mover e use a barra para aproximar.' });
    const linha = Object.assign(document.createElement('div'), { className: 'linha' });
    linha.append(zoom, usar);
    const d = abrirJanela(titulo, c, dica, linha);
    d.classList.add('recorte');
    usar.onclick = () => {
      feito = true;
      c.toBlob((b) => ok(b), 'image/webp', 0.88);
      d.close();
    };
    d.addEventListener('close', () => !feito && ok(null));
  });
}

// ---------- grupos (so neste PC) ----------
export const grupos = {
  todos() {
    try {
      return JSON.parse(localStorage.getItem('ct.grupos') || '{}');
    } catch {
      return {};
    }
  },
  salvar(g) {
    localStorage.setItem('ct.grupos', JSON.stringify(g));
  },
  nomes() {
    return Object.keys(this.todos()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  },
  de(id) {
    return Object.entries(this.todos()).filter(([, ids]) => ids.includes(id)).map(([n]) => n);
  },
  alternar(nome, id) {
    const g = this.todos();
    const ids = new Set(g[nome] || []);
    ids.has(id) ? ids.delete(id) : ids.add(id);
    g[nome] = [...ids];
    this.salvar(g);
  },
  criar(nome) {
    const n = String(nome || '').trim().slice(0, 24);
    if (!n) return '';
    const g = this.todos();
    g[n] ||= [];
    this.salvar(g);
    return n;
  },
  apagar(nome) {
    const g = this.todos();
    delete g[nome];
    this.salvar(g);
  },
};

// ---------- historico de quem voce assistiu (so neste PC) ----------
export const assistidos = {
  lista() {
    try {
      return JSON.parse(localStorage.getItem('ct.assistidos') || '[]');
    } catch {
      return [];
    }
  },
  marcar(a) {
    const l = [...this.lista(), { id: a.id, nome: a.nome, em: Date.now() }].slice(-50);
    localStorage.setItem('ct.assistidos', JSON.stringify(l));
  },
  naSemana() {
    return this.lista().filter((x) => Date.now() - x.em < 7 * 864e5).length;
  },
};

// ---------- texto de tempo ----------
export function quando(t) {
  const d = new Date(t);
  const hoje = new Date();
  const amanha = new Date(Date.now() + 864e5);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoje.toDateString()) return `hoje às ${hora}`;
  if (d.toDateString() === amanha.toDateString()) return `amanhã às ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${hora}`;
}
export function duracao(ms) {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
export function haQuanto(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `há ${Math.max(1, m)} min`;
  if (m < 1440) return `há ${Math.round(m / 60)} h`;
  const d = Math.round(m / 1440);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}
