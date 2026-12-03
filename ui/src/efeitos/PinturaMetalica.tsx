// Pintura de metal liquido sobre uma forma. A forma vem de uma imagem preparada
// por `prepararImagem`; o mouse inclina o reflexo com uma mola (rigidez 60, amortecimento 14, a 240 Hz).
// Abre "derramando" o metal do miolo para a borda em 1,6 s. Sem WebGL2, fica vazio (o CSS mostra o resto).
import { useEffect, useRef, type CSSProperties, useState } from "react";
import { FRAGMENTO, VERTICE } from "./pinturaMetalica.glsl";
import { imagemEmCanvas, prepararImagem, type ImagemPreparada } from "./prepararImagem";

const PIXELS_MAX = 2560 * 1600 * 2;
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Cor CSS -> rgba 0..1 (via canvas, aceita qualquer formato). */
const corRgba = (() => {
  let ctx: CanvasRenderingContext2D | null = null;
  return (cor: string, padrao: [number, number, number, number]): [number, number, number, number] => {
    ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!ctx) return padrao;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fillStyle = String(cor);
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255, a / 255];
  };
})();

const compilar = (gl: WebGL2RenderingContext, tipo: number, src: string) => {
  const s = gl.createShader(tipo);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
};

export interface PropsPintura {
  imageSrc: string;
  color?: string;
  backgroundColor?: string;
  density?: number;
  softness?: number;
  dispersion?: number;
  distortion?: number;
  edgeBend?: number;
  angle?: number;
  speed?: number;
  scale?: number;
  rotation?: number;
  mouseTilt?: number;
  lightMode?: boolean;
  intro?: boolean;
  paused?: boolean;
  dpr?: number;
  className?: string;
  style?: CSSProperties;
}

interface Controle {
  setPending: (p: boolean) => void;
  setImage: (i: ImagemPreparada | null) => void;
  redraw: () => void;
}

export function PinturaMetalica({
  imageSrc,
  color = "#ffffff",
  backgroundColor = "transparent",
  density = 2,
  softness = 0.1,
  dispersion = 0.3,
  distortion = 0.07,
  edgeBend = 0.6,
  angle = 70,
  speed = 1,
  scale = 0.6,
  rotation = 0,
  mouseTilt = 0.5,
  lightMode = false,
  intro = true,
  paused = false,
  dpr,
  className = "",
  style,
}: PropsPintura) {
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const controle = useRef<Controle | null>(null);
  const cfg = useRef({
    tint: corRgba(color, [1, 1, 1, 1]),
    back: corRgba(backgroundColor, [0, 0, 0, 0]),
    density: limitar(density, 0.5, 12),
    softness: limitar(softness, 0, 1),
    dispersion: limitar(dispersion, -1, 1),
    distortion: limitar(distortion, 0, 1),
    edgeBend: limitar(edgeBend, 0, 1),
    angle,
    speed,
    scale: Math.max(0.05, scale),
    rotation,
    mouseTilt: limitar(mouseTilt, 0, 1.5),
    lightMode,
    intro,
    paused,
    dpr,
  });
  cfg.current = {
    tint: corRgba(color, [1, 1, 1, 1]),
    back: corRgba(backgroundColor, [0, 0, 0, 0]),
    density: limitar(density, 0.5, 12),
    softness: limitar(softness, 0, 1),
    dispersion: limitar(dispersion, -1, 1),
    distortion: limitar(distortion, 0, 1),
    edgeBend: limitar(edgeBend, 0, 1),
    angle,
    speed,
    scale: Math.max(0.05, scale),
    rotation,
    mouseTilt: limitar(mouseTilt, 0, 1.5),
    lightMode,
    intro,
    paused,
    dpr,
  };

  // canvas novo a cada contexto perdido (um canvas que perdeu o seu nao desenha mais)
  const [geracao, setGeracao] = useState(0);

  // contexto, programa e laco de desenho (uma vez por canvas)
  useEffect(() => {
    const el = caixa.current;
    const cv = tela.current;
    if (!el || !cv) return;
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const paralelo = gl.getExtension("KHR_parallel_shader_compile");
    const vs = compilar(gl, gl.VERTEX_SHADER, VERTICE);
    const fs = compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTO);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(prog);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    const u: Record<string, WebGLUniformLocation | null> = {};
    const terminarLink = () => {
      const ok = gl.getProgramParameter(prog, gl.LINK_STATUS);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!ok) return false;
      gl.useProgram(prog);
      const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(prog, i);
        if (info) u[info.name] = gl.getUniformLocation(prog, info.name);
      }
      gl.uniform1i(u.u_image, 0);
      return true;
    };
    if (!paralelo && !terminarLink()) {
      gl.deleteProgram(prog);
      return;
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    const texVazia = () => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    texVazia();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const poucoMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const s = {
      raf: 0,
      ultimo: 0,
      tempo: 0,
      visivel: true,
      pronto: !paralelo,
      naFila: undefined as ImagemPreparada | null | undefined,
      esperando: false,
      temImagem: false,
      aspecto: 1,
      imgW: 1,
      imgH: 1,
      limites: null as [number, number, number, number] | null,
      w: 0,
      h: 0,
      inicioAbertura: -1,
      abertura: cfg.current.intro && !poucoMovimento ? 0 : 1,
      tiltX: 0,
      tiltY: 0,
      velX: 0,
      velY: 0,
      alvoX: 0,
      alvoY: 0,
      vivo: true,
    };

    const medir = () => {
      const c = cfg.current;
      const r = el.getBoundingClientRect();
      const base = c.dpr ?? Math.min(window.devicePixelRatio || 1, 2);
      let d = Math.max(base, 2);
      const px = r.width * r.height * d * d;
      if (px > PIXELS_MAX) d *= Math.sqrt(PIXELS_MAX / px);
      const w = Math.max(1, Math.round(r.width * d));
      const h = Math.max(1, Math.round(r.height * d));
      if (w === s.w && h === s.h) return;
      s.w = w;
      s.h = h;
      cv.width = w;
      cv.height = h;
      gl.viewport(0, 0, w, h);
    };

    // retangulo (em pixels do canvas) onde a forma pode aparecer, para desenhar so ali
    const recorte = (c: typeof cfg.current): [number, number, number, number] | null => {
      const b = s.limites;
      if (!b || b[2] < b[0]) return null;
      const asp = s.aspecto;
      const lado = Math.min(s.w / asp, s.h) * c.scale;
      const ang = (c.rotation * Math.PI) / 180;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < 4; i++) {
        const ux = (i & 1 ? b[2] + 1 : b[0]) / s.imgW;
        const uy = (i & 2 ? b[3] + 1 : b[1]) / s.imgH;
        const px = (ux - 0.5) * asp;
        const py = 0.5 - uy;
        const x = (cos * px + sin * py) * lado + s.w / 2;
        const y = (cos * py - sin * px) * lado + s.h / 2;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const folga = 8 + (2 * lado) / s.imgH;
      const a = Math.max(0, Math.floor((x0 - folga) / 2) * 2);
      const bb = Math.max(0, Math.floor((y0 - folga) / 2) * 2);
      const cc = Math.min(s.w, Math.ceil((x1 + folga) / 2) * 2);
      const dd = Math.min(s.h, Math.ceil((y1 + folga) / 2) * 2);
      return [a, bb, Math.max(0, cc - a), Math.max(0, dd - bb)];
    };

    const desenhar = () => {
      const c = cfg.current;
      if (!s.pronto || s.esperando || !s.temImagem) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gl.useProgram(prog);
      gl.uniform2f(u.u_resolution, s.w, s.h);
      gl.uniform1f(u.u_time, s.tempo);
      gl.uniform1f(u.u_imageAspect, s.aspecto);
      gl.uniform1f(u.u_scale, c.scale);
      gl.uniform1f(u.u_rotation, c.rotation);
      gl.uniform4f(u.u_colorBack, c.back[0], c.back[1], c.back[2], c.back[3]);
      gl.uniform4f(u.u_colorTint, c.tint[0], c.tint[1], c.tint[2], c.tint[3]);
      gl.uniform1f(u.u_softness, c.softness);
      gl.uniform1f(u.u_repetition, c.density);
      gl.uniform1f(u.u_shiftRed, c.dispersion);
      gl.uniform1f(u.u_shiftBlue, c.dispersion);
      gl.uniform1f(u.u_distortion, c.distortion);
      gl.uniform1f(u.u_contour, c.edgeBend);
      gl.uniform1f(u.u_angle, c.angle);
      gl.uniform2f(u.u_tilt, s.tiltX, s.tiltY);
      gl.uniform1f(u.u_reveal, s.abertura);
      gl.uniform1f(u.u_light, c.lightMode ? 1 : 0);
      const opaco = c.back[3] === 1;
      const r = opaco || c.back[3] === 0 ? recorte(c) : null;
      if (r && opaco) gl.clearColor(c.back[0], c.back[1], c.back[2], 1);
      else gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (r && (r[2] === 0 || r[3] === 0)) return;
      gl.bindVertexArray(vao);
      if (r) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(r[0], r[1], r[2], r[3]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.SCISSOR_TEST);
      } else gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const quadro = (t: number) => {
      s.raf = 0;
      if (!s.vivo) return;
      const c = cfg.current;
      const dt = s.ultimo ? Math.min(0.05, (t - s.ultimo) / 1000) : 1 / 60;
      s.ultimo = t;
      const anda = !c.paused && !poucoMovimento && c.speed !== 0;
      if (anda) s.tempo += dt * c.speed;
      let continuar = anda;
      if (s.abertura < 1 && !s.esperando) {
        if (s.inicioAbertura < 0) s.inicioAbertura = t;
        const p = limitar((t - s.inicioAbertura) / 1600, 0, 1);
        s.abertura = 1 - (1 - p) ** 3;
        if (anda) s.tempo += dt * 2.4 * (1 - p) ** 2;
        continuar = true;
      }
      // mola do reflexo, em subpassos de 1/240 s
      const K = 60;
      const AMORTECE = 14;
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        s.velX += (K * (s.alvoX * c.mouseTilt - s.tiltX) - AMORTECE * s.velX) * h;
        s.velY += (K * (s.alvoY * c.mouseTilt - s.tiltY) - AMORTECE * s.velY) * h;
        s.tiltX += s.velX * h;
        s.tiltY += s.velY * h;
      }
      if (
        Math.abs(s.alvoX * c.mouseTilt - s.tiltX) > 5e-4 ||
        Math.abs(s.alvoY * c.mouseTilt - s.tiltY) > 5e-4 ||
        Math.abs(s.velX) + Math.abs(s.velY) > 5e-4
      )
        continuar = true;
      desenhar();
      if (continuar && s.visivel) s.raf = requestAnimationFrame(quadro);
      else s.ultimo = 0;
    };
    const acordar = () => {
      if (!s.raf && s.vivo && s.visivel) s.raf = requestAnimationFrame(quadro);
    };

    const usarImagem = (img: ImagemPreparada | null) => {
      s.esperando = false;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (img) {
        const d = img.image;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        s.aspecto = d.width / d.height;
        s.imgW = d.width;
        s.imgH = d.height;
        s.limites = img.bounds;
        s.temImagem = true;
      } else {
        texVazia();
        s.aspecto = 1;
        s.limites = null;
        s.temImagem = false;
      }
    };

    // espera o link paralelo terminar antes do primeiro desenho
    const esperarLink = (t: number) => {
      s.raf = 0;
      if (!s.vivo) return;
      if (paralelo && !gl.getProgramParameter(prog, paralelo.COMPLETION_STATUS_KHR)) {
        s.raf = requestAnimationFrame(esperarLink);
        return;
      }
      if (!terminarLink()) {
        fechar();
        return;
      }
      s.pronto = true;
      if (s.naFila !== undefined) {
        usarImagem(s.naFila);
        s.naFila = undefined;
      }
      quadro(t);
    };

    const aoMover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.alvoX = limitar(((e.clientX - r.left) / r.width) * 2 - 1, -1.2, 1.2);
      s.alvoY = limitar(((e.clientY - r.top) / r.height) * 2 - 1, -1.2, 1.2);
      acordar();
    };
    const aoSair = () => {
      s.alvoX = 0;
      s.alvoY = 0;
      acordar();
    };
    const ro = new ResizeObserver(() => {
      medir();
      desenhar();
    });
    ro.observe(el);
    const io = new IntersectionObserver((es) => {
      s.visivel = es.some((e) => e.isIntersecting);
      if (s.visivel) acordar();
    });
    io.observe(el);
    let religar = 0;
    const perdeu = (e: Event) => {
      e.preventDefault();
      s.vivo = false;
      cancelAnimationFrame(s.raf);
      if (geracao < 5) religar = window.setTimeout(() => setGeracao(geracao + 1), 500);
    };
    cv.addEventListener("webglcontextlost", perdeu);
    el.addEventListener("pointermove", aoMover);
    el.addEventListener("pointerleave", aoSair);

    const meu: Controle = {
      setPending: (p) => {
        s.esperando = p;
        if (p) s.naFila = undefined;
        desenhar();
      },
      setImage: (img) => {
        if (!s.pronto) {
          s.naFila = img;
          return;
        }
        usarImagem(img);
        desenhar();
        acordar();
      },
      redraw: () => {
        medir();
        desenhar();
        acordar();
      },
    };
    controle.current = meu;

    function fechar() {
      s.vivo = false;
      clearTimeout(religar);
      cancelAnimationFrame(s.raf);
      ro.disconnect();
      io.disconnect();
      cv?.removeEventListener("webglcontextlost", perdeu);
      el?.removeEventListener("pointermove", aoMover);
      el?.removeEventListener("pointerleave", aoSair);
      if (controle.current === meu) controle.current = null;
      gl!.deleteShader(vs);
      gl!.deleteShader(fs);
      gl!.deleteTexture(tex);
      gl!.deleteBuffer(vbo);
      gl!.deleteVertexArray(vao);
      gl!.deleteProgram(prog);
    }

    medir();
    desenhar();
    if (s.pronto) acordar();
    else s.raf = requestAnimationFrame(esperarLink);
    return fechar;
  }, [geracao]);

  // imagem: carrega e prepara sempre que a fonte muda
  useEffect(() => {
    let vivo = true;
    controle.current?.setPending(true);
    imagemEmCanvas(imageSrc)
      .then((cv) => (vivo ? prepararImagem(cv, () => vivo) : null))
      .then((img) => {
        if (vivo && img) controle.current?.setImage(img);
      })
      .catch(() => {
        if (vivo) controle.current?.setImage(null);
      });
    return () => {
      vivo = false;
    };
  }, [imageSrc, geracao]);

  // qualquer mudanca de prop redesenha
  useEffect(() => {
    controle.current?.redraw();
  });

  return (
    <div ref={caixa} className={`metallic-paint ${className}`.trim()} style={style}>
      <canvas key={geracao} ref={tela} className="metallic-paint-canvas" />
    </div>
  );
}
