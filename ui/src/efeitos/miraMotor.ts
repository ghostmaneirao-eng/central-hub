// Motor do cursor da Central sem React: a mira (quatro cantos que seguem o mouse por molas e enquadram o
// alvo) e as faiscas no clique. Uma fonte so para:
// - a Central (CursorMira.tsx / FaiscaClique.tsx sao embrulhos finos deste arquivo);
// - as paginas dos apps (iframes dentro da Central, janelas de app e paginas abertas por link), pelo
//   `cursor-central.js` gerado de cursor-vanilla.ts (ferramentas/gerar-fios-apps.mjs) e injetado
//   pelo Tauri em todos os frames.
// So existe com mouse de verdade (hover: hover e pointer: fine). Com "reduzir movimento" a mira nao gira
// e as faiscas nao aparecem.

const ANGULOS = [0, 90, 180, 270];
const QUARTO = Math.PI / 2;

/** Alvos padrao da mira (o que e clicavel). */
export const ALVOS_PADRAO = 'button:not(:disabled), a[href], [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], select, summary, .sqr, label.item';

interface Mola {
  x: number;
  v: number;
}
/** Um passo de mola amortecida (2 subpassos). */
const molar = (m: Mola, alvo: number, k: number, c: number, dt: number) => {
  const h = dt / 2;
  for (let i = 0; i < 2; i++) {
    m.v += (k * (alvo - m.x) - c * m.v) * h;
    m.x += m.v * h;
  }
};

export interface OpcoesMira {
  targetSelector?: string;
  cursorColor?: string;
  spinDuration?: number;
  hoverDuration?: number;
  parallaxOn?: boolean;
  hideDefaultCursor?: boolean;
  size?: number;
  cornerSize?: number;
  thickness?: number;
  padding?: number;
  matchRadius?: boolean;
  dotSize?: number;
  blendMode?: string;
  showLabel?: boolean;
  clickEffect?: boolean;
}

/** A mira da Central (mesmos valores em todo lugar). */
export const MIRA_DA_CENTRAL: OpcoesMira = {
  targetSelector: ALVOS_PADRAO,
  hideDefaultCursor: true,
  parallaxOn: true,
  spinDuration: 0,
  hoverDuration: 0.35,
  size: 30,
  cornerSize: 10,
  thickness: 1.5,
  padding: 8,
};

const css = <T extends HTMLElement>(el: T, s: string): T => {
  el.style.cssText = s;
  return el;
};

/** Monta a mira no `document.body`. Devolve a funcao que desmonta. */
export function montarMira(o: OpcoesMira = {}): () => void {
  const c = {
    targetSelector: o.targetSelector ?? ".cursor-target",
    cursorColor: o.cursorColor ?? "#ffffff",
    spinDuration: o.spinDuration ?? 2,
    hoverDuration: Math.max(0.05, o.hoverDuration ?? 0.2),
    parallaxOn: o.parallaxOn ?? true,
    hideDefaultCursor: o.hideDefaultCursor ?? true,
    size: Math.max(4, o.size ?? 36),
    cornerSize: Math.max(2, o.cornerSize ?? 12),
    thickness: Math.max(0.5, o.thickness ?? 3),
    padding: o.padding ?? 6,
    matchRadius: o.matchRadius ?? true,
    dotSize: Math.max(0, o.dotSize ?? 4),
    showLabel: o.showLabel ?? true,
    clickEffect: o.clickEffect ?? true,
  };
  // DOM com estilo proprio (inline): funciona em qualquer pagina, com ou sem o CSS da Central
  const el = css(document.createElement("div"), `position:fixed;inset:0;z-index:2147483647;pointer-events:none;opacity:0;mix-blend-mode:${o.blendMode ?? "difference"}`);
  el.className = "target-cursor";
  el.setAttribute("aria-hidden", "true");
  const cantos = ANGULOS.map(() => {
    const s = css(document.createElement("span"), `position:absolute;top:0;left:0;box-sizing:border-box;border-style:solid;border-color:${c.cursorColor};transform-origin:0 0;will-change:transform;width:${c.cornerSize}px;height:${c.cornerSize}px;border-width:${c.thickness}px 0 0 ${c.thickness}px`);
    s.className = "target-cursor__corner";
    el.append(s);
    return s;
  });
  const ponto = css(document.createElement("span"), `position:absolute;top:0;left:0;border-radius:50%;background:${c.cursorColor};will-change:transform;width:${c.dotSize}px;height:${c.dotSize}px`);
  ponto.className = "target-cursor__dot";
  const rotulo = css(document.createElement("span"), `position:absolute;top:0;left:0;color:${c.cursorColor};font:500 12px/1 system-ui,sans-serif;white-space:nowrap;opacity:0;will-change:transform,opacity`);
  rotulo.className = "target-cursor__label";
  el.append(ponto, rotulo);
  document.body.append(el);

  const poucoMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const estilo = document.createElement("style");
  document.head.append(estilo);
  const mouse = { x: 0, y: 0, dentro: false, visto: false, apertado: false };
  const px: Mola = { x: 0, v: 0 };
  const py: Mola = { x: 0, v: 0 };
  const meiaL: Mola = { x: 0, v: 0 };
  const meiaA: Mola = { x: 0, v: 0 };
  const raio: Mola = { x: 0, v: 0 };
  const giro: Mola = { x: 0, v: 0 };
  const emAlvo: Mola = { x: 0, v: 0 };
  const clique: Mola = { x: 0, v: 0 };
  const presenca: Mola = { x: 0, v: 0 };
  let alvo: Element | null = null;
  let raioAlvo = 0;
  let quartos = 0;
  let velGiro = 0;
  let raf = 0;
  let ultimo = 0;
  let ultimoRotulo = "";

  const esconderCursor = () => {
    // campos de texto mantem o I-beam (onde clicar para digitar)
    const t = c.hideDefaultCursor && mouse.dentro ? "html, html *:not(input):not(textarea):not([contenteditable='true']) { cursor: none !important; }" : "";
    if (estilo.textContent !== t) estilo.textContent = t;
  };
  const achar = (x: number, y: number, e?: EventTarget | null) => ((e as Element | null) || document.elementFromPoint(x, y))?.closest?.(c.targetSelector) || null;
  const mirar = (novo: Element | null) => {
    if (novo === alvo) return;
    alvo = novo;
    if (alvo) {
      quartos = Math.round(giro.x / QUARTO);
      raioAlvo = parseFloat(getComputedStyle(alvo).borderTopLeftRadius) || 0;
      velGiro = 0;
    }
  };

  const quadro = (t: number) => {
    raf = 0;
    const dt = ultimo ? Math.min(0.05, (t - ultimo) / 1000) : 1 / 60;
    ultimo = t;
    if (alvo && !alvo.isConnected) mirar(null);
    const r = alvo ? alvo.getBoundingClientRect() : null;
    const noAlvo = !!r && mouse.dentro;
    const w = 4.6 / c.hoverDuration;
    const k = w * w;
    const amort = 2 * 0.62 * w;
    molar(presenca, mouse.dentro ? 1 : 0, 260, 32, dt);
    molar(emAlvo, noAlvo ? 1 : 0, k, 2 * w, dt);
    molar(clique, mouse.apertado && c.clickEffect ? 1 : 0, 900, 40, dt);

    let x = mouse.x;
    let y = mouse.y;
    let mw = c.size / 2;
    let mh = c.size / 2;
    let rc = Math.min(2, c.cornerSize / 4);
    if (noAlvo) {
      const cx = r!.left + r!.width / 2;
      const cy = r!.top + r!.height / 2;
      const par = c.parallaxOn ? 0.08 : 0;
      x = cx + (mouse.x - cx) * par;
      y = cy + (mouse.y - cy) * par;
      const deitado = Math.abs(quartos) % 2 === 1;
      const lw = r!.width / 2 + c.padding;
      const lh = r!.height / 2 + c.padding;
      mw = deitado ? lh : lw;
      mh = deitado ? lw : lh;
      rc = c.matchRadius ? Math.min(raioAlvo + Math.max(0, c.padding), c.cornerSize) : 0;
    }
    if (!mouse.dentro && presenca.x < 0.01) mouse.visto = false;
    if (!mouse.visto) {
      px.x = x;
      py.x = y;
      meiaL.x = mw;
      meiaA.x = mh;
      mouse.visto = mouse.dentro;
    }
    const kPos = noAlvo ? k : 2200;
    const cPos = noAlvo ? amort : 2 * Math.sqrt(2200);
    molar(px, x, kPos, cPos, dt);
    molar(py, y, kPos, cPos, dt);
    molar(meiaL, mw, k, amort, dt);
    molar(meiaA, mh, k, amort, dt);
    molar(raio, rc, k, 2 * w, dt);
    if (noAlvo) molar(giro, quartos * QUARTO, k, amort, dt);
    else {
      const alvoGiro = c.spinDuration > 0 && !poucoMovimento ? (Math.PI * 2) / c.spinDuration : 0;
      velGiro += (alvoGiro - velGiro) * (1 - Math.exp(-dt * 3));
      giro.v = velGiro;
      giro.x += velGiro * dt;
    }

    const aperto = 1 - clique.x * 0.14;
    const cos = Math.cos(giro.x);
    const sin = Math.sin(giro.x);
    const hw = Math.max(0, meiaL.x) * aperto;
    const hh = Math.max(0, meiaA.x) * aperto;
    const quinas = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    const raioCanto = Math.max(0, Math.min(raio.x, c.cornerSize));
    const graus = (giro.x * 180) / Math.PI;
    let minX = Infinity;
    let minY = Infinity;
    cantos.forEach((canto, i) => {
      const [qx, qy] = quinas[i];
      const cx = px.x + qx * cos - qy * sin;
      const cy = py.x + qx * sin + qy * cos;
      minX = Math.min(minX, cx);
      minY = Math.min(minY, cy);
      canto.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) rotate(${(ANGULOS[i] + graus).toFixed(2)}deg)`;
      canto.style.borderTopLeftRadius = `${raioCanto.toFixed(2)}px`;
    });
    ponto.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0) translate(-50%, -50%) scale(${(1 - clique.x * 0.35).toFixed(3)})`;
    const texto = (c.showLabel && alvo && alvo.getAttribute("data-cursor-label")) || "";
    if (texto && texto !== ultimoRotulo) rotulo.textContent = texto;
    if (texto) ultimoRotulo = texto;
    const vis = texto ? Math.max(0, Math.min(1, emAlvo.x)) : 0;
    rotulo.style.transform = `translate3d(${minX.toFixed(2)}px, ${(minY - 8).toFixed(2)}px, 0) translateY(-100%) translateY(${((1 - vis) * 4).toFixed(2)}px)`;
    rotulo.style.opacity = vis.toFixed(3);
    el.style.opacity = Math.max(0, Math.min(1, presenca.x)).toFixed(3);

    const parado = !mouse.dentro && presenca.x < 0.002 && Math.abs(presenca.v) < 0.002 && Math.abs(emAlvo.x) < 0.002 && Math.abs(clique.x) < 0.002;
    const girando = mouse.dentro && !noAlvo && velGiro > 1e-4;
    const mexendo =
      Math.abs(px.v) + Math.abs(py.v) + Math.abs(meiaL.v) + Math.abs(meiaA.v) + Math.abs(giro.v) > 0.01 ||
      Math.abs(x - px.x) + Math.abs(y - py.x) > 0.05 ||
      Math.abs(emAlvo.v) + Math.abs(clique.v) + Math.abs(presenca.v) > 0.001;
    if (!parado && (girando || mexendo || noAlvo)) raf = requestAnimationFrame(quadro);
    else ultimo = 0;
  };
  const acordar = () => {
    if (!raf) raf = requestAnimationFrame(quadro);
  };

  const sair = () => {
    mouse.dentro = false;
    mouse.apertado = false;
    mirar(null);
    esconderCursor();
    acordar();
  };
  const mover = (e: PointerEvent) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    // entrou num iframe: a pagina de dentro desenha a propria mira (cursor-central.js)
    if ((e.target as Element | null)?.tagName === "IFRAME") return sair();
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!mouse.dentro) {
      mouse.dentro = true;
      esconderCursor();
    }
    mirar(achar(mouse.x, mouse.y, e.target));
    acordar();
  };
  const entrouEmIframe = (e: PointerEvent) => {
    if ((e.target as Element | null)?.tagName === "IFRAME") sair();
  };
  const apertar = (e: PointerEvent) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    mouse.apertado = true;
    acordar();
  };
  const soltar = () => {
    mouse.apertado = false;
    acordar();
  };
  const rolar = () => {
    if (mouse.dentro) {
      mirar(achar(mouse.x, mouse.y));
      acordar();
    }
  };
  addEventListener("pointermove", mover, { passive: true });
  addEventListener("pointerover", entrouEmIframe, { passive: true });
  addEventListener("pointerdown", apertar, { passive: true });
  addEventListener("pointerup", soltar, { passive: true });
  addEventListener("scroll", rolar, { passive: true, capture: true });
  document.documentElement.addEventListener("pointerleave", sair);
  addEventListener("blur", sair);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("pointermove", mover);
    removeEventListener("pointerover", entrouEmIframe);
    removeEventListener("pointerdown", apertar);
    removeEventListener("pointerup", soltar);
    removeEventListener("scroll", rolar, { capture: true });
    document.documentElement.removeEventListener("pointerleave", sair);
    removeEventListener("blur", sair);
    estilo.remove();
    el.remove();
  };
}

export interface OpcoesFaisca {
  cor?: string;
  raio?: number;
  quantidade?: number;
  duracao?: number;
}

/** Faiscas no clique (inspirado no "Click Spark" da React Bits): um canvas por cima de tudo, sem pegar o mouse. */
export function montarFaisca({ cor = "#ffffff", raio = 18, quantidade = 8, duracao = 420 }: OpcoesFaisca = {}): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const cv = css(document.createElement("canvas"), "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483646;pointer-events:none");
  cv.className = "faisca-canvas";
  cv.setAttribute("aria-hidden", "true");
  document.body.append(cv);
  const g = cv.getContext("2d");
  if (!g) {
    cv.remove();
    return () => {};
  }
  const faiscas: { x: number; y: number; a: number; t0: number }[] = [];
  let raf = 0;
  const medir = () => {
    const dpr = devicePixelRatio || 1;
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  medir();
  const desenhar = (agora: number) => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = faiscas.length - 1; i >= 0; i--) {
      const f = faiscas[i];
      const p = (agora - f.t0) / duracao;
      if (p >= 1) {
        faiscas.splice(i, 1);
        continue;
      }
      const e = 1 - (1 - p) ** 3; // sai rapido e freia
      const dist = e * raio;
      const comp = 9 * (1 - e);
      g.strokeStyle = cor;
      g.globalAlpha = 1 - p;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(f.x + dist * Math.cos(f.a), f.y + dist * Math.sin(f.a));
      g.lineTo(f.x + (dist + comp) * Math.cos(f.a), f.y + (dist + comp) * Math.sin(f.a));
      g.stroke();
    }
    g.globalAlpha = 1;
    raf = faiscas.length ? requestAnimationFrame(desenhar) : 0;
  };
  const clique = (e: PointerEvent) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const agora = performance.now();
    for (let i = 0; i < quantidade; i++) faiscas.push({ x: e.clientX, y: e.clientY, a: (2 * Math.PI * i) / quantidade, t0: agora });
    if (!raf) raf = requestAnimationFrame(desenhar);
  };
  addEventListener("pointerdown", clique, { passive: true });
  addEventListener("resize", medir);
  return () => {
    removeEventListener("pointerdown", clique);
    removeEventListener("resize", medir);
    cancelAnimationFrame(raf);
    cv.remove();
  };
}

type ComCursor = Window & { __cursorCentral?: boolean };

/**
 * O cursor completo da Central (mira + faiscas), uma vez por pagina: se ja foi montado (por exemplo,
 * injetado pelo Tauri antes do React), nao monta de novo. So com mouse de verdade; acompanha a troca
 * de dispositivo (ex.: notebook com tela de toque).
 */
export function montarCursorCentral(opcoes: { mira?: OpcoesMira; cor?: string } = {}): () => void {
  const w = window as ComCursor;
  if (w.__cursorCentral) return () => {};
  w.__cursorCentral = true;
  const mq = matchMedia("(hover: hover) and (pointer: fine)");
  let desmontar: (() => void) | null = null;
  const ver = () => {
    if (mq.matches && !desmontar) {
      const a = montarMira({ ...MIRA_DA_CENTRAL, ...opcoes.mira, cursorColor: opcoes.cor ?? "#ffffff" });
      const b = montarFaisca({ cor: opcoes.cor ?? "#ffffff" });
      desmontar = () => {
        a();
        b();
      };
    } else if (!mq.matches && desmontar) {
      desmontar();
      desmontar = null;
    }
  };
  ver();
  mq.addEventListener("change", ver);
  return () => {
    mq.removeEventListener("change", ver);
    desmontar?.();
    desmontar = null;
    w.__cursorCentral = false;
  };
}
