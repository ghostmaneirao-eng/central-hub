// Fundo de pontos em WebGPU. Cada celula da grade e um quadrado, circulo ou
// triangulo escolhido por ruido que anda com o tempo; o mouse joga "cargas" numa grade de ondas (equacao da
// onda discreta, 60 passos/s) que trocam a forma e acendem a cor. Abre crescendo do centro.
// Portado so o caminho que a Central usa: sem texto mascarado e sem brilho (glow = 0, flow = 0).
// Sem WebGPU (ou com erro na GPU) o fundo simplesmente nao aparece: o CSS ja pinta a cor de fundo.
import { useEffect, useRef, useState } from "react";
import { effect, frame, init, sampler, storage, surface, uniforms, type StorageBuffer } from "vgpu";
import { prepareShader } from "@vgpu/wgsl/prepare";
import { CENA, FIM_DA_ABERTURA } from "./fundoPontos.wgsl";

const FORMAS = { mixed: 0, squares: 1, circles: 2, triangles: 3 } as const;
const DPR_MAX = 2;
const ESCALA_RUIDO = 32;
const VELOCIDADE_TEMPO = 0.1;
const PASSO = 1 / 60;
const ONDA_C = 0.42; // velocidade da onda
const ONDA_AMORTECE = 0.94;
const ONDA_PERDA = 0.972;
const ONDA_MINIMA = 0.01; // abaixo disso a grade zera e o laco para

export interface PropsFundo {
  shapes?: keyof typeof FORMAS;
  cellSize?: number;
  dotSize?: number;
  color?: string;
  hoverColor?: string;
  backgroundColor?: string;
  speed?: number;
  scale?: number;
  contrast?: number;
  brightness?: number;
  fade?: number;
  interactive?: boolean;
  splashRadius?: number;
  splashStrength?: number;
  intro?: boolean;
  introDuration?: number;
  className?: string;
}

const rgb = (cor: string, padrao: string): [number, number, number] => {
  let h = (/^#?([\da-f]{3}|[\da-f]{6})$/i.exec(cor.trim()) || /^#?([\da-f]{6})$/i.exec(padrao))![1];
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
};

const destruir = (b: StorageBuffer) => (b as unknown as { destroy?: () => void }).destroy?.();

export function FundoPontos(props: PropsFundo) {
  const p = {
    shapes: "mixed" as keyof typeof FORMAS,
    cellSize: 10,
    dotSize: 0.75,
    color: "#929292",
    hoverColor: "#ffffff",
    backgroundColor: "#000000",
    speed: 1,
    scale: 1,
    contrast: 1,
    brightness: 0.4,
    fade: 0.25,
    interactive: true,
    splashRadius: 40,
    splashStrength: 0.4,
    intro: true,
    introDuration: 1.6,
    ...props,
  };
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const [pronto, setPronto] = useState(false);
  const atual = useRef(p);
  atual.current = { ...p, cellSize: Math.max(2, p.cellSize), scale: Math.max(0.05, p.scale), introDuration: Math.max(0.1, p.introDuration) };
  const reaplicar = useRef(() => {});
  const chave = [p.shapes, p.cellSize, p.dotSize, p.color, p.hoverColor, p.backgroundColor, p.speed, p.scale, p.contrast, p.brightness, p.fade, p.interactive, p.splashRadius, p.splashStrength, p.intro, p.introDuration].join("|");

  const [geracao, setGeracao] = useState(0);

  useEffect(() => reaplicar.current(), [chave]);

  useEffect(() => {
    const el = caixa.current;
    const cv = tela.current;
    if (!el || !cv) return;
    let fechado = false;
    let quebrado = false;
    let gpu: Awaited<ReturnType<typeof init>> | undefined;
    let raf = 0;
    let ultimo = 0;
    let tempo = 0;
    let dpr = 1;
    let visivel = true;
    let cols = 1;
    let rows = 1;
    let celula = 10;
    let origem: [number, number] = [0, 0];
    let nivel = new Float32Array(1); // o que vai para a GPU (0..1)
    let agora = new Float32Array(1); // onda: estado atual
    let antes = new Float32Array(1); // onda: estado anterior
    let acumulado = 0;
    let abertura = FIM_DA_ABERTURA;
    let inicioAbertura = 0;
    let comecarAbertura = false;
    let ondasVivas = false;
    let retangulo: DOMRect | null = null;
    let desligarErro: (() => void) | undefined;
    let ro: ResizeObserver | undefined;
    let io: IntersectionObserver | undefined;
    let acordar = () => {};
    const mouse = { x: 0, y: 0, em: 0, dentro: false };
    const poucoMovimento = matchMedia("(prefers-reduced-motion: reduce)");
    const aoMudar = () => acordar();
    const esquecerRetangulo = () => {
      retangulo = null;
    };

    // gaussiana de carga em volta do mouse
    const respingar = (x: number, y: number, forca: number) => {
      const c = atual.current;
      const raio = Math.max(0.5, ((c.splashRadius * dpr) / celula) * 0.5);
      const alcance = Math.ceil(raio * 2.5);
      const cx = (x * dpr - origem[0]) / celula - 0.5;
      const cy = (y * dpr - origem[1]) / celula - 0.5;
      const y0 = Math.max(0, Math.floor(cy - alcance));
      const y1 = Math.min(rows - 1, Math.ceil(cy + alcance));
      const x0 = Math.max(0, Math.floor(cx - alcance));
      const x1 = Math.min(cols - 1, Math.ceil(cx + alcance));
      for (let j = y0; j <= y1; j++) {
        const dy = j - cy;
        for (let i = x0; i <= x1; i++) {
          const dx = i - cx;
          const k = j * cols + i;
          agora[k] = Math.min(1.2, agora[k] + forca * Math.exp(-(dx * dx + dy * dy) / (2 * raio * raio)));
        }
      }
      ondasVivas = true;
    };

    const aoMover = (e: PointerEvent) => {
      if (!atual.current.interactive) return;
      retangulo ??= el.getBoundingClientRect();
      const t = performance.now();
      const x = e.clientX - retangulo.left;
      const y = e.clientY - retangulo.top;
      const dentro = x >= 0 && y >= 0 && x <= retangulo.width && y <= retangulo.height;
      if (dentro) {
        const dt = mouse.dentro ? Math.max(8, t - mouse.em) : 16;
        const vel = ((mouse.dentro ? Math.hypot(x - mouse.x, y - mouse.y) : 0) / dt) * 1000;
        respingar(x, y, Math.min(1, 0.22 + vel * 6e-4) * atual.current.splashStrength);
        acordar();
      }
      Object.assign(mouse, { x, y, em: t, dentro });
    };

    let religar = 0;
    const quebrar = (e: unknown) => {
      if (fechado || quebrado) return;
      quebrado = true;
      cancelAnimationFrame(raf);
      raf = 0;
      ro?.disconnect();
      io?.disconnect();
      desligarErro?.();
      reaplicar.current = () => {};
      const g = gpu;
      gpu = undefined;
      g?.dispose();
      setPronto(false);
      console.warn("[FundoPontos] sem fundo animado:", e);
      // a placa de video reiniciou: monta de novo num canvas novo
      if (g && geracao < 5) religar = window.setTimeout(() => setGeracao(geracao + 1), 1500);
    };

    const tamanhoDoCanvas = (): [number, number] => {
      dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
      return [Math.max(1, Math.round(cv.clientWidth * dpr)), Math.max(1, Math.round(cv.clientHeight * dpr))];
    };

    (async () => {
      try {
        gpu = await init({ powerPreference: "low-power" });
        if (fechado) return gpu.dispose();
        const g = gpu;
        desligarErro = g.onError(quebrar);
        void g.device.gpu?.lost?.then((info: unknown) => quebrar(info));
        const formato = navigator.gpu.getPreferredCanvasFormat();
        const sup = surface(g, cv, { dpr, size: tamanhoDoCanvas(), autoResize: false, format: formato });
        const params = uniforms(g, {
          resolution: [sup.size[0], sup.size[1], 1 / sup.size[0], 1 / sup.size[1]],
          placement: [0, 0, 1, 0],
          grid: [10, 0.75, 0, 1],
          field: [320, 0.5, 2.8, 0],
          motion: [0, 0, 0, 0.25],
          color: [0.573, 0.573, 0.573, 1],
          hover: [1, 1, 1, 0],
          background: [0, 0, 0, 1],
        });
        const amostra = sampler(g, { minFilter: "linear", magFilter: "linear", addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge" });
        // a cena original le uma mascara de texto; sem texto basta uma textura 1x1
        const mascara = g.device.createTexture({ kind: "2d", size: [1, 1], format: "rgba8unorm", usage: ["texture_binding", "copy_dst", "render_attachment"], label: "fundo-mascara" });
        let cargas = storage(g, 4, "read");
        cargas.write(nivel);
        const cena = effect(g, prepareShader(CENA, "fundo-pontos.wgsl"), { label: "fundo-pontos", set: { params, maskTexture: mascara, maskSampler: amostra, charges: cargas } });
        await cena.compile({ colors: [formato] });
        if (fechado) return;

        const ajustarGrade = () => {
          const c = atual.current;
          const [w, h] = sup.size;
          const n = Math.max(1, Math.round(w / (c.cellSize * dpr)));
          celula = w / n;
          const m = Math.max(1, Math.floor(h / celula));
          origem = [0, (h - m * celula) / 2];
          if (n === cols && m === rows && nivel.length === cols * rows) return;
          cols = n;
          rows = m;
          nivel = new Float32Array(cols * rows);
          agora = new Float32Array(cols * rows);
          antes = new Float32Array(cols * rows);
          ondasVivas = false;
          const nova = storage(g, nivel.byteLength, "read");
          nova.write(nivel);
          cena.set({ charges: nova });
          destruir(cargas);
          cargas = nova;
        };

        // um passo da equacao da onda; devolve o maior nivel (para saber quando parar)
        const passoDaOnda = () => {
          const ultimaCol = cols - 1;
          const ultimaLin = rows - 1;
          let maior = 0;
          for (let j = 0; j < rows; j++) {
            const cima = (j === 0 ? j : j - 1) * cols;
            const baixo = (j === ultimaLin ? j : j + 1) * cols;
            const linha = j * cols;
            for (let i = 0; i < cols; i++) {
              const k = linha + i;
              const v = agora[k];
              const esq = linha + (i === 0 ? i : i - 1);
              const dir = linha + (i === ultimaCol ? i : i + 1);
              const lap = agora[esq] + agora[dir] + agora[cima + i] + agora[baixo + i] - 4 * v;
              const vel = (v - antes[k]) * ONDA_AMORTECE;
              const novo = (v + vel + ONDA_C * lap) * ONDA_PERDA;
              antes[k] = novo;
              const n = Math.min(1, Math.max(0, novo));
              nivel[k] = n;
              if (n > maior) maior = n;
            }
          }
          [agora, antes] = [antes, agora];
          return maior;
        };

        const avancarOndas = (dt: number) => {
          if (!ondasVivas) return false;
          acumulado = Math.min(acumulado + dt, PASSO * 4);
          let maior = 1;
          while (acumulado >= PASSO) {
            acumulado -= PASSO;
            maior = passoDaOnda();
          }
          if (maior < ONDA_MINIMA) {
            agora.fill(0);
            antes.fill(0);
            nivel.fill(0);
            ondasVivas = false;
          }
          cargas.write(nivel);
          return ondasVivas;
        };

        const animando = () => {
          const c = atual.current;
          return visivel && !document.hidden && c.speed > 0 && !poucoMovimento.matches;
        };

        let jaDesenhou = false;
        const quadro = (t: number) => {
          raf = 0;
          if (fechado || quebrado) return;
          const c = atual.current;
          const dt = ultimo ? Math.min(0.1, (t - ultimo) / 1000) : 0;
          ultimo = t;
          const anima = animando();
          if (anima) tempo += dt * VELOCIDADE_TEMPO * c.speed;
          const ondas = visivel && !document.hidden && avancarOndas(dt);
          if (comecarAbertura) {
            comecarAbertura = false;
            inicioAbertura = t;
            abertura = 0;
          }
          const abrindo = abertura < FIM_DA_ABERTURA;
          if (abrindo) abertura = Math.min(FIM_DA_ABERTURA, ((t - inicioAbertura) / 1000 / c.introDuration) * FIM_DA_ABERTURA);
          params.set({
            placement: [origem[0], origem[1], rows, abertura],
            field: [ESCALA_RUIDO * celula * c.scale, 0.5 - (c.brightness - 0.5) * 0.4, 2.8 * c.contrast, tempo],
            motion: [0, 0, 0, c.fade],
          });
          try {
            frame(g, (f) => f.pass(sup, cena));
          } catch (e) {
            quebrar(e);
            return;
          }
          if (!jaDesenhou) {
            jaDesenhou = true;
            setPronto(true);
          }
          if (anima || ondas || abrindo) raf = requestAnimationFrame(quadro);
          else ultimo = 0;
        };
        acordar = () => {
          if (!fechado && !quebrado && !raf) raf = requestAnimationFrame(quadro);
        };

        let introLigada = false;
        const aplicar = () => {
          if (fechado || quebrado) return;
          const c = atual.current;
          ajustarGrade();
          params.set({
            placement: [origem[0], origem[1], rows, abertura],
            grid: [celula, Math.min(1, Math.max(0.1, c.dotSize)), FORMAS[c.shapes] ?? 0, cols],
            color: [...rgb(c.color, "#929292"), 1],
            hover: [...rgb(c.hoverColor, "#ffffff"), 0],
            background: [...rgb(c.backgroundColor, "#000000"), 1],
          });
          if (c.intro !== introLigada) {
            introLigada = c.intro;
            if (c.intro && !poucoMovimento.matches) comecarAbertura = true;
          }
          if (!c.interactive && ondasVivas) {
            agora.fill(0);
            antes.fill(0);
            nivel.fill(0);
            ondasVivas = false;
            cargas.write(nivel);
          }
          acordar();
        };

        const redimensionar = () => {
          if (fechado || quebrado) return;
          esquecerRetangulo();
          const t = tamanhoDoCanvas();
          if (t[0] !== sup.size[0] || t[1] !== sup.size[1]) sup.resize(t);
          const [w, h] = sup.size;
          params.set({ resolution: [w, h, 1 / w, 1 / h] });
          aplicar();
        };

        reaplicar.current = aplicar;
        ro = new ResizeObserver(redimensionar);
        ro.observe(el);
        io = new IntersectionObserver(
          (es) => {
            visivel = es.some((e) => e.isIntersecting);
            if (visivel) acordar();
          },
          { threshold: 0 },
        );
        io.observe(el);
        document.addEventListener("visibilitychange", aoMudar);
        poucoMovimento.addEventListener("change", aoMudar);
        window.addEventListener("pointermove", aoMover, { passive: true });
        window.addEventListener("scroll", esquecerRetangulo, { capture: true, passive: true });
        redimensionar();
      } catch (e) {
        quebrar(e);
      }
    })();

    return () => {
      fechado = true;
      clearTimeout(religar);
      acordar = () => {};
      reaplicar.current = () => {};
      document.removeEventListener("visibilitychange", aoMudar);
      poucoMovimento.removeEventListener("change", aoMudar);
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("scroll", esquecerRetangulo, { capture: true });
      ro?.disconnect();
      io?.disconnect();
      desligarErro?.();
      cancelAnimationFrame(raf);
      gpu?.dispose();
    };
  }, [geracao]);

  return (
    <div ref={caixa} className={`shape-waves ${p.className ?? ""}`} data-ready={pronto} style={{ backgroundColor: p.backgroundColor }} aria-hidden="true">
      <canvas key={geracao} ref={tela} className="shape-waves__canvas" />
    </div>
  );
}
