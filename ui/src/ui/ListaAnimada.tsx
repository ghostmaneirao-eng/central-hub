// Lista animada (`G4`): itens entram e saem com "pop" conforme rolam, anel de selecao com mola e
// mascara de fade em cima e embaixo que so aparece quando ha o que rolar (`--al-fade-top/bottom`).
// Base do fade pedido para o trilho.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

type Animacao = "pop" | "slide" | "fade" | "none";

const TEMAS: Record<"dark" | "light", Record<string, string>> = {
  dark: {
    "--al-frame": "rgba(38, 35, 46, 0.66)",
    "--al-frame-edge": "rgba(255, 255, 255, 0.08)",
    "--al-frame-highlight": "rgba(255, 255, 255, 0.07)",
    "--al-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
    "--al-tile": "linear-gradient(180deg, #3a3644 0%, #27242f 100%)",
    "--al-tile-edge": "rgba(255, 255, 255, 0.07)",
    "--al-tile-highlight": "rgba(255, 255, 255, 0.12)",
    "--al-tile-shadow": "0 4px 10px -4px rgba(0, 0, 0, 0.7)",
    "--al-well": "rgba(255, 255, 255, 0.08)",
    "--al-ink": "#f4f4f5",
    "--al-muted": "rgba(244, 244, 245, 0.55)",
    "--al-thumb": "rgba(255, 255, 255, 0.16)",
    "--al-ring": "rgba(244, 244, 245, 0.3)",
    "--al-ring-fill": "rgba(244, 244, 245, 0.05)",
    "--al-hover": "brightness(1.12)",
    "--al-press": "brightness(0.85)",
    "--al-active": "brightness(1.16)",
  },
  light: {
    "--al-frame": "rgba(240, 240, 243, 0.8)",
    "--al-frame-edge": "rgba(24, 24, 27, 0.07)",
    "--al-frame-highlight": "rgba(255, 255, 255, 0.95)",
    "--al-frame-shadow": "0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)",
    "--al-tile": "linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)",
    "--al-tile-edge": "rgba(24, 24, 27, 0.08)",
    "--al-tile-highlight": "rgba(255, 255, 255, 1)",
    "--al-tile-shadow": "0 4px 10px -5px rgba(24, 24, 27, 0.25)",
    "--al-well": "rgba(24, 24, 27, 0.05)",
    "--al-ink": "#27272a",
    "--al-muted": "rgba(39, 39, 42, 0.55)",
    "--al-thumb": "rgba(24, 24, 27, 0.16)",
    "--al-ring": "rgba(24, 24, 27, 0.28)",
    "--al-ring-fill": "transparent",
    "--al-hover": "brightness(0.97)",
    "--al-press": "brightness(0.92)",
    "--al-active": "none",
  },
};

/** Onde o item fica quando esta fora da vista, por tipo de animacao. */
const FORA: Record<Exclude<Animacao, "none">, { above: string; below: string }> = {
  pop: { above: "translate3d(0, -12px, 0) scale(0.8)", below: "translate3d(0, 12px, 0) scale(0.8)" },
  slide: { above: "translate3d(0, -28px, 0) scale(0.98)", below: "translate3d(0, 28px, 0) scale(0.98)" },
  fade: { above: "translate3d(0, -4px, 0)", below: "translate3d(0, 4px, 0)" },
};

const MOLA_CSS =
  "linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)";

const suave = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradiente da mascara: 8 paradas suaves em cima e 8 embaixo, medidas pelas variaveis de fade. */
export const MASCARA_FADE = (() => {
  const p = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  const cima = p.map((i) => `rgba(0, 0, 0, ${suave(i).toFixed(3)}) calc(var(--al-fade-top) * ${i})`);
  const baixo = [...p].reverse().map((i) => `rgba(0, 0, 0, ${suave(i).toFixed(3)}) calc(100% - var(--al-fade-bottom) * ${i})`);
  return `linear-gradient(to bottom, ${[...cima, ...baixo].join(", ")})`;
})();

const px = (v: number | string) => (typeof v === "number" ? `${v}px` : v);

export interface PropsListaAnimada<T> {
  items: T[];
  renderItem: (item: T, i: number, selecionado: boolean) => ReactNode;
  chave?: (item: T, i: number) => string | number;
  onItemSelect?: (item: T, i: number) => void;
  initialSelectedIndex?: number;
  selectOnHover?: boolean;
  enableArrowNavigation?: boolean;
  loop?: boolean;
  animation?: Animacao;
  animateOnce?: boolean;
  stagger?: number;
  showGradients?: boolean;
  fadeSize?: number;
  displayScrollbar?: boolean;
  frame?: boolean;
  theme?: "dark" | "light";
  accentColor?: string;
  radius?: number;
  gap?: number;
  width?: number | string;
  maxHeight?: number | string;
  className?: string;
  itemClassName?: string;
  style?: CSSProperties;
}

export function ListaAnimada<T>({
  items,
  renderItem,
  chave,
  onItemSelect,
  initialSelectedIndex = -1,
  selectOnHover = true,
  enableArrowNavigation = true,
  loop = false,
  animation = "pop",
  animateOnce = false,
  stagger = 0.05,
  showGradients = true,
  fadeSize = 56,
  displayScrollbar = true,
  frame = true,
  theme = "dark",
  accentColor,
  radius = 14,
  gap = 8,
  width = 420,
  maxHeight = 440,
  className = "",
  itemClassName = "",
  style,
}: PropsListaAnimada<T>) {
  const raizRef = useRef<HTMLDivElement>(null);
  const vistaRef = useRef<HTMLDivElement>(null);
  const trilhaRef = useRef<HTMLDivElement>(null);
  const indicadorRef = useRef<HTMLSpanElement>(null);
  const anelRef = useRef<HTMLSpanElement>(null);
  const itensRef = useRef<(HTMLDivElement | null)[]>([]);
  const apiRef = useRef<{ place: (j: boolean) => void; syncRing: () => void; updateFades: () => void; sync: () => void } | null>(null);
  const peloTeclado = useRef(false);
  const ignorarHover = useRef(false);
  const [sel, setSel] = useState(initialSelectedIndex);
  const id = useId();

  const props = { items, onItemSelect, selected: sel, selectOnHover, enableArrowNavigation, loop, animation, animateOnce, stagger, showGradients, fadeSize };
  const atual = useRef(props);
  atual.current = props;

  useLayoutEffect(() => {
    const raiz = raizRef.current;
    const vista = vistaRef.current;
    const trilha = trilhaRef.current;
    const ind = indicadorRef.current;
    const anel = anelRef.current;
    if (!raiz || !vista || !trilha || !ind || !anel) return;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const transicao = `transform 620ms ${CSS.supports?.("transition-timing-function", "linear(0, 1)") ? MOLA_CSS : "cubic-bezier(0.34, 1.4, 0.64, 1)"}, opacity 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 200ms ease`;
    const mola = { y: 0, h: 0, vy: 0, vh: 0, ty: 0, th: 0, ready: false };
    const fades = { top: "", bottom: "" };
    let caixas: ([number, number] | null)[] = [];
    let modo: Animacao | null = null;
    let visto = false;
    let dentro = false;
    let ultimoPonteiro = [0, 0];
    let quadro = 0;
    let ultimoT = 0;

    const modoAtual = (): Animacao => {
      const a = atual.current.animation;
      return a === "none" || !(a in FORA) ? "none" : reduzir ? "fade" : a;
    };
    const definir = (el: HTMLElement, estado: string) => {
      el.dataset.state = estado;
      const t = modo && modo !== "none" && estado !== "in" ? FORA[modo][estado as "above" | "below"] : "";
      el.style.transform = t;
      el.style.opacity = t ? "0" : "";
    };
    const sincronizarAnel = () => {
      const it = itensRef.current[atual.current.selected];
      if (!it) return;
      const e = it.dataset.state || "in";
      if (e !== anel.dataset.state) {
        anel.style.transitionDelay = it.style.transitionDelay;
        definir(anel, e);
      }
    };
    const pintar = () => {
      ind.style.transform = `translate3d(0, ${mola.y.toFixed(2)}px, 0)`;
      ind.style.height = `${mola.h.toFixed(2)}px`;
    };
    const passo = (t: number) => {
      quadro = 0;
      const dt = Math.min(0.05, (t - ultimoT) / 1000 || 0);
      ultimoT = t;
      const w = 30;
      const z = 0.78;
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let k = 0; k < n; k++) {
        mola.vy += (w * w * (mola.ty - mola.y) - 2 * z * w * mola.vy) * h;
        mola.vh += (w * w * (mola.th - mola.h) - 2 * z * w * mola.vh) * h;
        mola.y += mola.vy * h;
        mola.h += mola.vh * h;
      }
      const anda = Math.abs(mola.ty - mola.y) > 0.05 || Math.abs(mola.th - mola.h) > 0.05 || Math.abs(mola.vy) + Math.abs(mola.vh) > 0.5;
      if (!anda) {
        mola.y = mola.ty;
        mola.h = mola.th;
        mola.vy = mola.vh = 0;
      }
      pintar();
      if (anda) quadro = requestAnimationFrame(passo);
    };
    const posicionar = (pular: boolean) => {
      const it = itensRef.current[atual.current.selected];
      if (!it) {
        ind.style.opacity = "0";
        mola.ready = false;
        return;
      }
      ind.style.opacity = "1";
      mola.ty = it.offsetTop;
      mola.th = it.offsetHeight;
      if (pular || reduzir || !mola.ready) {
        mola.y = mola.ty;
        mola.h = mola.th;
        mola.vy = mola.vh = 0;
        mola.ready = true;
        pintar();
        return;
      }
      if (!quadro) {
        ultimoT = performance.now();
        quadro = requestAnimationFrame(passo);
      }
    };
    const atualizarFades = () => {
      const p = atual.current;
      const max = Math.max(1, p.fadeSize);
      const { scrollTop, scrollHeight, clientHeight } = vista;
      const cima = p.showGradients ? Math.min(max, Math.max(0, scrollTop)) : 0;
      const baixo = p.showGradients ? Math.min(max, Math.max(0, scrollHeight - clientHeight - scrollTop)) : 0;
      const c = `${cima.toFixed(1)}px`;
      const b = `${baixo.toFixed(1)}px`;
      if (c !== fades.top) vista.style.setProperty("--al-fade-top", (fades.top = c));
      if (b !== fades.bottom) vista.style.setProperty("--al-fade-bottom", (fades.bottom = b));
    };
    const medir = () => {
      const base = trilha.offsetTop;
      caixas = itensRef.current.map((el) => (el ? [base + el.offsetTop, el.offsetHeight] : null));
    };
    const revelar = (cascata: boolean) => {
      if (!visto) return;
      const p = atual.current;
      const topo = vista.scrollTop;
      const alt = vista.clientHeight;
      let n = 0;
      itensRef.current.forEach((el, i) => {
        const cx = caixas[i];
        if (!el || !cx) return;
        const y = cx[0] - topo;
        const visivel = Math.min(alt, y + cx[1]) - Math.max(0, y);
        const fora = modo !== "none" && visivel < Math.min(cx[1], alt) * 0.5 && !(p.animateOnce && el.dataset.seen);
        const estado = fora ? (y + cx[1] / 2 < alt / 2 ? "above" : "below") : "in";
        if (estado === el.dataset.state) return;
        const atraso = cascata && !fora ? (n++ * Math.max(0, p.stagger)).toFixed(3) : 0;
        el.style.transitionDelay = atraso ? `${atraso}s, ${atraso}s, 0s` : "";
        if (!fora) el.dataset.seen = "true";
        definir(el, estado);
      });
      sincronizarAnel();
    };
    const sincronizar = () => {
      const p = atual.current;
      itensRef.current.length = p.items.length;
      const els = itensRef.current.filter((e): e is HTMLDivElement => !!e);
      const novo = modoAtual();
      const mudou = novo !== modo;
      const alvo = mudou ? els : els.filter((e) => !e.dataset.state);
      modo = novo;
      if (modo === "none") visto = true;
      if (alvo.length) {
        const todos: HTMLElement[] = mudou ? [...alvo, anel] : alvo;
        for (const e of todos) e.style.transition = "none";
        for (const e of alvo) definir(e, modo === "none" ? "in" : e.dataset.state || "below");
        if (mudou) definir(anel, itensRef.current[p.selected]?.dataset.state || "in");
        void raiz.offsetHeight;
        for (const e of todos) e.style.transition = transicao;
      }
      medir();
      revelar(alvo.length > 0);
    };
    sincronizar();

    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (es, o) => {
              if (es.some((e) => e.isIntersecting)) {
                o.disconnect();
                if (!visto) {
                  visto = true;
                  medir();
                  revelar(true);
                }
              }
            },
            { rootMargin: "0px 0px -10% 0px" },
          );
    if (!visto) {
      if (io) io.observe(raiz);
      else {
        visto = true;
        revelar(true);
      }
    }
    const ro = new ResizeObserver(() => {
      posicionar(true);
      atualizarFades();
      medir();
      revelar(false);
    });
    ro.observe(vista);
    ro.observe(trilha);

    const aoRolar = () => {
      atualizarFades();
      revelar(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      const p = atual.current;
      if (!p.enableArrowNavigation || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const foco = document.activeElement;
      const naLista = foco === vista;
      const semFoco = !foco || foco === document.body || foco === document.documentElement;
      if (!naLista && !(dentro && semFoco)) return;
      const n = p.items.length;
      if (!n) return;
      const s = p.selected;
      let prox: number | null = null;
      if (e.key === "ArrowDown") prox = s < 0 ? 0 : s + 1;
      else if (e.key === "ArrowUp") prox = s < 0 ? n - 1 : s - 1;
      else if (e.key === "Home") prox = 0;
      else if (e.key === "End") prox = n - 1;
      else if ((e.key === "Enter" || (naLista && e.key === " ")) && s >= 0 && s < n) {
        e.preventDefault();
        p.onItemSelect?.(p.items[s], s);
        return;
      }
      if (prox !== null) {
        e.preventDefault();
        prox = p.loop ? (prox + n) % n : Math.min(n - 1, Math.max(0, prox));
        peloTeclado.current = true;
        ignorarHover.current = true;
        setSel(prox);
      }
    };
    const aoMover = (e: PointerEvent) => {
      const moveu = e.clientX !== ultimoPonteiro[0] || e.clientY !== ultimoPonteiro[1];
      ultimoPonteiro = [e.clientX, e.clientY];
      if (!ignorarHover.current || !moveu) return;
      ignorarHover.current = false;
      const it = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-index]") : null;
      if (it && raiz.contains(it) && atual.current.selectOnHover) setSel(Number(it.dataset.index));
    };
    const entrar = () => (dentro = true);
    const sair = () => (dentro = false);

    vista.addEventListener("scroll", aoRolar, { passive: true });
    window.addEventListener("keydown", aoTeclar);
    raiz.addEventListener("pointerenter", entrar);
    raiz.addEventListener("pointerleave", sair);
    raiz.addEventListener("pointermove", aoMover);
    atualizarFades();
    posicionar(true);
    sincronizarAnel();
    apiRef.current = { place: posicionar, syncRing: sincronizarAnel, updateFades: atualizarFades, sync: sincronizar };
    return () => {
      cancelAnimationFrame(quadro);
      io?.disconnect();
      ro.disconnect();
      vista.removeEventListener("scroll", aoRolar);
      window.removeEventListener("keydown", aoTeclar);
      raiz.removeEventListener("pointerenter", entrar);
      raiz.removeEventListener("pointerleave", sair);
      raiz.removeEventListener("pointermove", aoMover);
      apiRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    apiRef.current?.sync();
  }, [items, animation]);

  // Selecao mudou: move o anel e, se veio do teclado, rola ate o item.
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    api.place(false);
    api.syncRing();
    if (!peloTeclado.current) return;
    peloTeclado.current = false;
    const vista = vistaRef.current;
    const trilha = trilhaRef.current;
    const it = itensRef.current[sel];
    if (!vista || !trilha || !it) return;
    const topo = trilha.offsetTop + it.offsetTop;
    const fim = topo + it.offsetHeight;
    const meio = Math.max(0, (vista.clientHeight - it.offsetHeight) / 2);
    const folga = Math.min(showGradients ? Math.max(12, fadeSize) : 12, meio);
    if (topo < vista.scrollTop + folga) vista.scrollTo({ top: Math.max(0, topo - folga), behavior: "smooth" });
    else if (fim > vista.scrollTop + vista.clientHeight - folga) vista.scrollTo({ top: fim - vista.clientHeight + folga, behavior: "smooth" });
  }, [sel, fadeSize, showGradients]);

  useEffect(() => {
    apiRef.current?.updateFades();
  }, [showGradients, fadeSize, maxHeight, gap]);

  return (
    <div
      ref={raizRef}
      className={`animated-list${frame ? " animated-list--framed" : ""} ${className}`.trim()}
      data-animated={animation !== "none" ? "" : undefined}
      style={
        {
          ...(TEMAS[theme] ?? TEMAS.dark),
          "--al-radius": `${Math.max(0, radius)}px`,
          "--al-gap": `${Math.max(0, gap)}px`,
          "--al-width": px(width),
          "--al-accent": accentColor || "var(--al-ink)",
          ...(accentColor ? { "--al-ring": accentColor, "--al-ring-fill": `color-mix(in srgb, ${accentColor} 8%, transparent)` } : {}),
          ...style,
        } as CSSProperties
      }
    >
      <div
        ref={vistaRef}
        className={`animated-list__viewport${displayScrollbar ? "" : " animated-list__viewport--bare"}`}
        role="listbox"
        tabIndex={0}
        aria-activedescendant={sel >= 0 && sel < items.length ? `${id}-${sel}` : undefined}
        style={{ maxHeight: px(maxHeight), maskImage: showGradients ? MASCARA_FADE : undefined, WebkitMaskImage: showGradients ? MASCARA_FADE : undefined }}
      >
        <div ref={trilhaRef} className="animated-list__track">
          {items.map((item, i) => {
            const s = i === sel;
            return (
              <div
                key={chave ? chave(item, i) : i}
                ref={(el) => {
                  itensRef.current[i] = el;
                }}
                id={`${id}-${i}`}
                className={`animated-list__item ${itemClassName}`.trim()}
                role="option"
                aria-selected={s}
                data-index={i}
                data-selected={s ? "" : undefined}
                onPointerEnter={selectOnHover ? () => !ignorarHover.current && setSel(i) : undefined}
                onClick={() => {
                  setSel(i);
                  onItemSelect?.(item, i);
                }}
              >
                {renderItem(item, i, s)}
                <span className="animated-list__rim" aria-hidden="true" />
              </div>
            );
          })}
          <span ref={indicadorRef} className="animated-list__indicator" aria-hidden="true">
            <span ref={anelRef} className="animated-list__ring" />
          </span>
        </div>
      </div>
      {frame && <span className="animated-list__frame-rim" aria-hidden="true" />}
    </div>
  );
}
