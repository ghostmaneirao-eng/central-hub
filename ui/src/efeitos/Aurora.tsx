// Aurora (inspirada no "Aurora" da React Bits): faixas de luz ondulando no alto da tela, em WebGL2 puro
// (sem ogl). Tres tons derivados de `cor`; `velocidade` e `intensidade` vem do tema. Pausa com a aba escondida;
// com "reduzir movimento" desenha um quadro parado. Fundo transparente (a cor da pagina aparece por baixo).
import { useEffect, useRef } from "react";

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform float uT; uniform vec2 uRes; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uAmp; uniform float uAlpha;
out vec4 cor;
vec3 perm(vec3 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
float ruido(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod(i, 289.0);
  vec3 pp = perm(perm(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0); m = m*m; m = m*m;
  vec3 x = 2.0 * fract(pp * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 rampa = uv.x < 0.5 ? mix(uC1, uC2, uv.x * 2.0) : mix(uC2, uC3, (uv.x - 0.5) * 2.0);
  float altura = ruido(vec2(uv.x * 2.0 + uT * 0.1, uT * 0.25)) * 0.5 * uAmp;
  altura = exp(altura);
  altura = (uv.y * 2.0 - altura + 0.2);
  float forca = 0.6 * altura;
  float a = smoothstep(0.2 - 0.5 * 0.5, 0.2 + 0.5 * 0.5, forca);
  cor = vec4(rampa * a * uAlpha, a * uAlpha);
}`;

function hexParaRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Gira o matiz de uma cor rgb 0..1 (para os tons vizinhos da rampa). */
function girarMatiz([r, g, b]: [number, number, number], graus: number): [number, number, number] {
  const a = (graus * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const m = [
    0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.33 * s, 0.114 - 0.114 * c - 0.497 * s,
    0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s,
    0.299 - 0.3 * c + 1.25 * s, 0.587 - 0.588 * c - 1.05 * s, 0.114 + 0.886 * c - 0.203 * s,
  ];
  const k = (x: number) => Math.min(1, Math.max(0, x));
  return [k(m[0] * r + m[1] * g + m[2] * b), k(m[3] * r + m[4] * g + m[5] * b), k(m[6] * r + m[7] * g + m[8] * b)];
}

export function Aurora({ cor = "#7c9cff", velocidade = 1, intensidade = 1 }: { cor?: string; velocidade?: number; intensidade?: number }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const props = useRef({ cor, velocidade, intensidade });
  props.current = { cor, velocidade, intensidade };

  useEffect(() => {
    const cv = tela.current;
    const gl = cv?.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!cv || !gl) return;
    const sh = (tipo: number, src: string) => {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const [uT, uRes, uC1, uC2, uC3, uAmp, uAlpha] = ["uT", "uRes", "uC1", "uC2", "uC3", "uAmp", "uAlpha"].map(u);

    const medir = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(cv.clientWidth * dpr * 0.5); // meia resolucao: a aurora e borrada de proposito
      cv.height = Math.round(cv.clientHeight * dpr * 0.5);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(cv);
    const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t = 0;
    let antes = performance.now();
    let raf = 0;
    const quadro = (agora: number) => {
      const { cor: c, velocidade: v, intensidade: i } = props.current;
      if (!document.hidden) {
        t += ((agora - antes) / 1000) * v;
        const base = hexParaRgb(c);
        if (cv.offsetParent === null) {
          // escondido: nao desenha (o laco segue barato ate voltar)
          antes = agora;
          raf = requestAnimationFrame(quadro);
          return;
        }
        gl.uniform1f(uT, t);
        gl.uniform2f(uRes, cv.width, cv.height);
        gl.uniform3fv(uC1, girarMatiz(base, -40));
        gl.uniform3fv(uC2, base);
        gl.uniform3fv(uC3, girarMatiz(base, 40));
        gl.uniform1f(uAmp, 1.0);
        gl.uniform1f(uAlpha, Math.min(1, 0.55 * i));
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      antes = agora;
      if (!parado) raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      // libera so os recursos: perder o contexto (loseContext) mataria o canvas para a proxima montagem
      // (o StrictMode do React monta duas vezes no desenvolvimento)
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, []);

  return <canvas ref={tela} className="aurora-canvas" aria-hidden="true" />;
}
