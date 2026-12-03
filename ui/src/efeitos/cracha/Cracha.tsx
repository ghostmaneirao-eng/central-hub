// Cracha 3D pendurado por uma fita. O cartao tem frente e verso com
// imagem, acabamento (brilhante, fosco, holografico, metalico), argola e presilha de metal. A fita e uma
// curva Catmull-Rom pelos nos da corda, com torcao. Arrastar segura o cartao; um clique rapido vira
// o cartao de lado (meia volta). `global` escuta o mouse na janela toda (o cartao fica por cima de tudo).
import { useEffect, useRef, type CSSProperties } from "react";
import {
  CatmullRomCurve3,
  ClampToEdgeWrapping,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  Raycaster,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { FOIL_COR, FOIL_FUNCOES, FOIL_VARYINGS, FOIL_VERTEX } from "./foil";
import { ALTURA_ARGOLA, CHANFRO, ESPESSURA, NOS, configurar, novoEstado, passo, repousar, tmp, type Params } from "./fisica";
import {
  ALTURA_PRESILHA,
  NORMAIS_FITA,
  RAIO_ARGOLA,
  SECAO_FITA,
  ambienteDeEstudio,
  carregarImagem,
  corRgb,
  geometriaDaFita,
  geometriaDaPresilha,
  geometriaDoCartao,
  limitar,
  medidas,
  misturar,
  normalDePapel,
  normalDeTecido,
  pintarFace,
  pintarFita,
  texturaDeCanvas,
} from "./geometria";

const ANCORAS = { left: 0.27, center: 0.5, right: 0.73 };
const SEGMENTOS_FITA = 72;
const FOV = 24;
const LARGURA_FITA = 0.36;
const ESPESSURA_ARGOLA = 0.0135;
const LADO_TEXTURA = 1024;
const GIRO_CLIQUE = 9;
const ACABAMENTOS = {
  glossy: { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, foil: 0, anisotropy: 0 },
  matte: { roughness: 0.85, metalness: 0, clearcoat: 0, clearcoatRoughness: 0.6, foil: 0, anisotropy: 0 },
  holographic: { roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, foil: 1, anisotropy: 0 },
  metallic: { roughness: 0.36, metalness: 0.75, clearcoat: 0.5, clearcoatRoughness: 0.18, foil: 0, anisotropy: 0.7 },
};
const METAIS = {
  silver: { color: "#d9dce2", roughness: 0.16 },
  gold: { color: "#e4b965", roughness: 0.2 },
  graphite: { color: "#4d4f55", roughness: 0.28 },
};

export interface PropsCracha {
  frontImage?: string;
  backImage?: string;
  imageFit?: "cover" | "contain";
  cardColor?: string;
  orientation?: "portrait" | "landscape";
  finish?: keyof typeof ACABAMENTOS;
  cornerRadius?: number;
  size?: number;
  anchor?: keyof typeof ANCORAS;
  strapLength?: number;
  strapImage?: string;
  strapColor?: string;
  strapWidth?: number;
  metal?: keyof typeof METAIS;
  gravity?: number;
  damping?: number;
  elasticity?: number;
  breeze?: number;
  interactive?: boolean;
  global?: boolean;
  intro?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Cracha(props: PropsCracha) {
  const caixa = useRef<HTMLDivElement>(null);
  const cfg = useRef<Required<Omit<PropsCracha, "frontImage" | "backImage" | "strapImage" | "className" | "style">> & Pick<PropsCracha, "frontImage" | "backImage" | "strapImage">>(null!);
  const reaplicar = useRef<(() => void) | null>(null);
  cfg.current = {
    frontImage: props.frontImage,
    backImage: props.backImage,
    imageFit: props.imageFit === "contain" ? "contain" : "cover",
    cardColor: props.cardColor ?? "#ffffff",
    orientation: props.orientation === "landscape" ? "landscape" : "portrait",
    finish: props.finish ?? "glossy",
    cornerRadius: props.cornerRadius ?? 0.3,
    size: props.size ?? 0.6,
    anchor: props.anchor ?? "center",
    strapLength: props.strapLength ?? 0.5,
    strapImage: props.strapImage,
    strapColor: props.strapColor ?? "#111111",
    strapWidth: props.strapWidth ?? 0.65,
    metal: props.metal ?? "silver",
    gravity: props.gravity ?? 1,
    damping: props.damping ?? 0.5,
    elasticity: props.elasticity ?? 0.5,
    breeze: props.breeze ?? 0.5,
    interactive: props.interactive ?? true,
    global: props.global ?? false,
    intro: props.intro ?? true,
  };
  useEffect(() => {
    reaplicar.current?.();
  });

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    const canvas = renderer.domElement;
    canvas.className = "lanyard-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);

    const anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const cena = new Scene();
    const ambiente = ambienteDeEstudio(renderer);
    cena.environment = ambiente.texture;
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
    const luzChave = new DirectionalLight(0xffffff, 1.6);
    luzChave.position.set(-2.5, 4, 6);
    const luzContra = new DirectionalLight(0xffffff, 0.35);
    luzContra.position.set(3, -1, 4);
    cena.add(luzChave, luzContra);

    // texturas
    const cacheImg = new Map<string, Promise<HTMLImageElement | null>>();
    const imgs: { front: HTMLImageElement | null; back: HTMLImageElement | null; strap: HTMLImageElement | null } = { front: null, back: null, strap: null };
    const cvFrente = document.createElement("canvas");
    const cvVerso = document.createElement("canvas");
    const cvFita = document.createElement("canvas");
    const texFrente = texturaDeCanvas(cvFrente, anis);
    const texVerso = texturaDeCanvas(cvVerso, anis);
    const texFita = texturaDeCanvas(cvFita, anis);
    texFita.wrapS = ClampToEdgeWrapping;
    texFita.wrapT = RepeatWrapping;
    const papel = normalDePapel();
    const tecido = normalDeTecido();
    const foil = {
      foilStrength: { value: 0 },
      foilAspect: { value: 1.4 },
      foilKey: { value: new Vector3() },
      foilFill: { value: new Vector3() },
      foilTop: { value: new Vector3() },
    };
    const comFoil = (s: WebGLProgramParametersWithUniforms) => {
      Object.assign(s.uniforms, foil);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${FOIL_VARYINGS}`).replace("#include <project_vertex>", `#include <project_vertex>\n${FOIL_VERTEX}`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${FOIL_FUNCOES}`).replace("#include <opaque_fragment>", `${FOIL_COR}\n#include <opaque_fragment>`);
    };

    // materiais e malhas
    const matFrente = new MeshPhysicalMaterial({ map: texFrente, normalMap: papel, normalScale: new Vector2(0.06, 0.06) });
    const matVerso = new MeshPhysicalMaterial({ map: texVerso, normalMap: papel, normalScale: new Vector2(0.06, 0.06) });
    matFrente.onBeforeCompile = comFoil;
    matVerso.onBeforeCompile = comFoil;
    const matBorda = new MeshPhysicalMaterial();
    const matMetal = new MeshStandardMaterial({ metalness: 1 });
    const matFita = new MeshPhysicalMaterial({
      map: texFita,
      normalMap: tecido,
      normalScale: new Vector2(0.7, 0.7),
      roughness: 0.68,
      sheen: 1,
      sheenRoughness: 0.42,
      sheenColor: new Color(0.32, 0.32, 0.34),
      side: DoubleSide,
    });
    const cartao = new Group();
    const corpo = new Mesh(undefined, matBorda);
    const frente = new Mesh(undefined, matFrente);
    const verso = new Mesh(undefined, matVerso);
    const argola = new Mesh(new TorusGeometry(ALTURA_ARGOLA, ESPESSURA_ARGOLA, 18, 72), matMetal);
    argola.rotation.y = Math.PI / 2 - 0.7;
    cartao.add(corpo, frente, verso, argola);
    cena.add(cartao);
    const geoFita = geometriaDaFita(SEGMENTOS_FITA);
    const fita = new Mesh(geoFita, matFita);
    fita.frustumCulled = false;
    cena.add(fita);
    const fecho = new Group();
    const presilha = new Mesh(geometriaDaPresilha(LARGURA_FITA), matMetal);
    presilha.position.y = RAIO_ARGOLA + ALTURA_PRESILHA / 2 - 0.004;
    const anel = new Mesh(new TorusGeometry(RAIO_ARGOLA, 0.0105, 14, 40), matMetal);
    fecho.add(presilha, anel);
    cena.add(fecho);

    // estado
    const sim = novoEstado();
    const pontosCurva: Vector3[] = [];
    const pontoFecho = new Vector3();
    const pontoDobra = new Vector3();
    const curva = new CatmullRomCurve3(pontosCurva, false, "centripetal");
    const tela = { width: 1, height: 1 };
    let med = medidas("portrait", 0.3);
    let chaves: Record<string, string | number> = {};
    let largFita = LARGURA_FITA;
    let proporcaoFita = 2;
    let raf = 0;
    let antes = performance.now();
    let tempo = 0;
    let visivel = true;
    let vivo = true;
    let iniciado = false;
    let sobreCartao = false;
    let clique: { x: number; y: number; time: number; point: Vector3 } | null = null;
    let geracaoImg = 0;
    const poucoMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const pintarFaces = () => {
      const c = cfg.current;
      const cor = corRgb(c.cardColor, [1, 1, 1]);
      const w = LADO_TEXTURA;
      const h = Math.round((LADO_TEXTURA * med.height) / med.width);
      if (cvFrente.width !== w || cvFrente.height !== h) {
        cvFrente.width = cvVerso.width = w;
        cvFrente.height = cvVerso.height = h;
        texFrente.dispose();
        texVerso.dispose();
      }
      pintarFace(cvFrente, imgs.front, cor, c.imageFit);
      pintarFace(cvVerso, imgs.back || imgs.front, cor, c.imageFit);
      texFrente.needsUpdate = true;
      texVerso.needsUpdate = true;
      acordar();
    };
    const pintarAFita = () => {
      proporcaoFita = pintarFita(cvFita, imgs.strap, corRgb(cfg.current.strapColor, [0.07, 0.07, 0.07]));
      tecido.repeat.set(2, 2 * proporcaoFita);
      texFita.dispose();
      texFita.needsUpdate = true;
      acordar();
    };

    /** Camera enquadrando o cartao e ponto de ancora da fita. */
    const enquadrar = () => {
      const c = cfg.current;
      const aspecto = tela.width / tela.height;
      let altura = med.height / limitar(c.size, 0.15, 0.9);
      const minLarg = med.width / 0.72;
      if (altura * aspecto < minLarg) altura = minLarg / aspecto;
      const largura = altura * aspecto;
      camera.aspect = aspecto;
      camera.position.set(0, 0, altura / 2 / Math.tan((FOV * Math.PI) / 360));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      foil.foilKey.value.set(-2.5, 4, 6).normalize().transformDirection(camera.matrixWorldInverse);
      foil.foilFill.value.set(3, -1, 4).normalize().transformDirection(camera.matrixWorldInverse);
      foil.foilTop.value.set(0.5, 4.5, 8).normalize().transformDirection(camera.matrixWorldInverse);
      const x = ((ANCORAS[c.anchor] ?? 0.5) - 0.5) * largura;
      const topo = altura / 2 + 0.2;
      const pend = altura / 2 - altura * misturar(0.12, 0.42, limitar(c.strapLength, 0, 1)) + (med.hangY - med.height / 2);
      sim.anchor.set(x, topo, 0);
      configurar(sim, med, topo - pend);
      sim.nodes[0].copy(sim.anchor);
      sim.previous[0].copy(sim.anchor);
    };

    /** Reaplica as props: refaz so o que mudou (forma, enquadramento, imagens, cores, materiais). */
    const aplicar = () => {
      const c = cfg.current;
      const forma = `${c.orientation}|${c.cornerRadius}`;
      if (forma !== chaves.forma) {
        med = medidas(c.orientation, c.cornerRadius);
        const g = geometriaDoCartao(med);
        corpo.geometry.dispose();
        frente.geometry.dispose();
        verso.geometry.dispose();
        corpo.geometry = g.body;
        frente.geometry = g.face;
        verso.geometry = g.face.clone();
        frente.position.z = ESPESSURA / 2 + CHANFRO + 6e-4;
        verso.rotation.y = Math.PI;
        verso.position.z = -0.0166;
        argola.position.set(0, med.ringY, 0);
        chaves.quadro = "";
      }
      const quadro = `${forma}|${c.size}|${c.anchor}|${c.strapLength}|${tela.width}|${tela.height}`;
      if (quadro !== chaves.quadro) {
        enquadrar();
        if (!iniciado) {
          repousar(sim, med, c.intro && !poucoMovimento);
          iniciado = true;
        } else if (forma !== chaves.forma) repousar(sim, med, false);
      }
      const imagens = `${c.frontImage}|${c.backImage}|${c.strapImage}`;
      if (imagens !== chaves.imagens) {
        const g = ++geracaoImg;
        Promise.all([carregarImagem(cacheImg, c.frontImage), carregarImagem(cacheImg, c.backImage), carregarImagem(cacheImg, c.strapImage)]).then(([f, v, s]) => {
          if (!vivo || g !== geracaoImg) return;
          imgs.front = f;
          imgs.back = v;
          imgs.strap = s;
          pintarFaces();
          pintarAFita();
        });
      }
      const face = `${forma}|${c.cardColor}|${c.imageFit}`;
      if (face !== chaves.face) pintarFaces();
      if (c.strapColor !== chaves.corFita) pintarAFita();
      const ac = ACABAMENTOS[c.finish] || ACABAMENTOS.glossy;
      const cor = corRgb(c.cardColor, [1, 1, 1]);
      for (const m of [matFrente, matVerso]) {
        m.roughness = ac.roughness;
        m.metalness = ac.metalness;
        m.clearcoat = ac.clearcoat;
        m.clearcoatRoughness = ac.clearcoatRoughness;
        m.anisotropy = ac.anisotropy;
      }
      foil.foilStrength.value = ac.foil;
      foil.foilAspect.value = med.height / med.width;
      matBorda.color.setRGB(cor[0] * 0.92, cor[1] * 0.92, cor[2] * 0.92, SRGBColorSpace);
      matBorda.roughness = Math.min(ac.roughness, 0.35);
      matBorda.metalness = ac.metalness;
      matBorda.clearcoat = 1;
      matBorda.clearcoatRoughness = 0.08;
      const metal = METAIS[c.metal] || METAIS.silver;
      matMetal.color.set(metal.color);
      matMetal.roughness = metal.roughness;
      largFita = LARGURA_FITA * limitar(c.strapWidth, 0.4, 2);
      if (largFita !== chaves.largFita) {
        presilha.geometry.dispose();
        presilha.geometry = geometriaDaPresilha(largFita);
      }
      canvas.style.touchAction = c.interactive ? "pan-y" : "auto";
      chaves = { forma, quadro, imagens, face, corFita: c.strapColor, largFita };
      acordar();
    };

    // fita: curva pelos nos ate a presilha, com secao virada para a camera e torcao
    const pontos = Array.from({ length: SEGMENTOS_FITA }, () => new Vector3());
    const lados = Array.from({ length: SEGMENTOS_FITA }, () => new Vector3());
    const normaisSecao = NORMAIS_FITA.map((a) => [Math.cos(a), Math.sin(a)]);
    const v = { tangente: new Vector3(), paraCamera: new Vector3(), base: new Matrix4(), cima: new Vector3(), lado: new Vector3(), frente: new Vector3(), fim: new Vector3() };
    const montarFita = () => {
      const fim = sim.nodes[NOS];
      const recuo = RAIO_ARGOLA + ALTURA_PRESILHA + 0.05;
      let ultimo = NOS - 1;
      while (ultimo > 0 && sim.nodes[ultimo].distanceTo(fim) < recuo * 1.1) ultimo--;
      const cima = v.cima.subVectors(sim.nodes[ultimo], fim);
      if (cima.lengthSq() < 1e-8) cima.set(0, 1, 0).applyQuaternion(sim.body.quaternion);
      cima.normalize();
      pontoFecho.copy(fim).addScaledVector(cima, recuo);
      pontoDobra.copy(fim).addScaledVector(cima, RAIO_ARGOLA + ALTURA_PRESILHA * 0.35);
      pontosCurva.length = 0;
      for (let i = 0; i <= ultimo; i++) pontosCurva.push(sim.nodes[i]);
      pontosCurva.push(pontoFecho, pontoDobra);
      curva.updateArcLengths();
      for (let i = 0; i < SEGMENTOS_FITA; i++) curva.getPointAt(i / (SEGMENTOS_FITA - 1), pontos[i]);
      const comp = curva.getLength();
      const fracao = 1 - pontoFecho.distanceTo(pontoDobra) / Math.max(comp, 0.001);
      const pos = geoFita.getAttribute("position");
      const nor = geoFita.getAttribute("normal");
      const uv = geoFita.getAttribute("uv");
      const k = SECAO_FITA.length;
      const compRepouso = sim.rest * NOS;
      const repeticao = compRepouso / (largFita * proporcaoFita);
      const largura = largFita / Math.pow(Math.max(1, comp / Math.max(compRepouso, 0.001)), 0.35);
      const { tangente, paraCamera, lado, frente: fr } = v;
      for (let i = 0; i < SEGMENTOS_FITA; i++) {
        tangente.subVectors(pontos[Math.min(SEGMENTOS_FITA - 1, i + 1)], pontos[Math.max(0, i - 1)]);
        if (tangente.lengthSq() < 1e-12) tangente.set(0, -1, 0);
        tangente.normalize();
        paraCamera.subVectors(camera.position, pontos[i]).normalize();
        const l = lados[i].crossVectors(paraCamera, tangente);
        if (l.lengthSq() < 1e-10) l.copy(i > 0 ? lados[i - 1] : tmp.a.set(1, 0, 0));
        l.normalize();
        if (i > 0 && l.dot(lados[i - 1]) < 0) l.negate();
        const torcao = -sim.twist * Math.pow(Math.min(1, i / (SEGMENTOS_FITA - 1) / fracao), 1.3);
        fr.crossVectors(tangente, l);
        lado.copy(l).multiplyScalar(Math.cos(torcao)).addScaledVector(fr, Math.sin(torcao));
        fr.crossVectors(tangente, lado);
        const p = pontos[i];
        const vCoord = (1 - i / (SEGMENTOS_FITA - 1)) * repeticao;
        for (let j = 0; j < k; j++) {
          const idx = i * k + j;
          const off = (SECAO_FITA[j] - 0.5) * largura;
          const [cn, sn] = normaisSecao[j];
          pos.setXYZ(idx, p.x + lado.x * off, p.y + lado.y * off, p.z + lado.z * off);
          nor.setXYZ(idx, fr.x * cn + lado.x * sn, fr.y * cn + lado.y * sn, fr.z * cn + lado.z * sn);
          uv.setXY(idx, SECAO_FITA[j], vCoord);
        }
      }
      v.fim.copy(lado);
      pos.needsUpdate = true;
      nor.needsUpdate = true;
      uv.needsUpdate = true;
      lado.copy(v.fim).addScaledVector(cima, -v.fim.dot(cima)).normalize();
      fr.crossVectors(lado, cima).normalize();
      v.base.makeBasis(lado, cima, fr);
      fecho.quaternion.setFromRotationMatrix(v.base);
      fecho.position.copy(fim);
    };
    const desenhar = () => {
      cartao.position.copy(sim.body.position);
      cartao.quaternion.copy(sim.body.quaternion);
      montarFita();
      renderer.render(cena, camera);
    };

    const parametros = (): Params => {
      const c = cfg.current;
      const g = 40 * limitar(c.gravity, 0, 3);
      const base = Math.max(g, 20);
      const el = limitar(c.elasticity, 0, 1);
      const am = limitar(c.damping, 0, 1);
      return {
        gravity: g,
        hold: base * misturar(2.2, 5.5, el),
        stiffness: base * 10 * NOS,
        spring: base * misturar(0.1, 0.4, el) * NOS,
        bandDamping: base * misturar(0.3, 0.08, el) * NOS,
        linearDrag: 0.25 * Math.pow(16, am),
        angularDrag: 0.5 * Math.pow(12, am),
        air: 0.15,
        broadside: 0.5,
        spinAir: 0.03,
        nodeAir: 0.2,
        twist: 30,
        twistDamping: 3,
        grip: 40,
        breeze: poucoMovimento ? 0 : limitar(c.breeze, 0, 1),
      };
    };

    const quadroDoLaco = (t: number) => {
      raf = 0;
      if (!vivo) return;
      const dt = Math.min(1 / 30, Math.max(1 / 240, (t - antes) / 1000));
      antes = t;
      tempo += dt;
      const p = parametros();
      passo(sim, dt, p, tempo);
      const b = sim.body;
      if (!Number.isFinite(b.position.x + b.position.y + b.position.z + b.quaternion.w)) {
        sim.grab = null;
        repousar(sim, med, false);
      }
      desenhar();
      const parado = sim.calm > 1.2 && !sim.grab && p.breeze === 0;
      if (visivel && !parado) raf = requestAnimationFrame(quadroDoLaco);
    };
    function acordar() {
      if (raf || !visivel || !vivo) return;
      sim.calm = 0;
      antes = performance.now();
      raf = requestAnimationFrame(quadroDoLaco);
    }

    // interacao
    const raio = new Raycaster();
    const ndc = new Vector2();
    const mirar = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raio.setFromCamera(ndc, camera);
    };
    const tocado = () => {
      cartao.updateMatrixWorld();
      return raio.intersectObjects([corpo, frente, verso], false)[0] || null;
    };
    const cursor = (c: string) => {
      const alvo = cfg.current.global ? document.body : canvas;
      if (alvo.style.cursor !== c) alvo.style.cursor = c;
    };
    /** Clique rapido: meia volta (ou desvira), para o lado de onde clicou. */
    const virar = (ponto: Vector3) => {
      const b = sim.body;
      const eixo = tmp.a.set(0, 1, 0).applyQuaternion(b.quaternion);
      let lado = sim.turn > 0 ? -1 : 1;
      if (sim.turn === 0) {
        const olhar = tmp.c.subVectors(ponto, camera.position).normalize();
        lado = tmp.b.subVectors(ponto, b.position).cross(olhar).dot(eixo) < 0 ? -1 : 1;
      }
      sim.turn = sim.turn === 0 ? Math.PI * lado : 0;
      b.angular.addScaledVector(eixo, GIRO_CLIQUE * lado);
    };
    const apertar = (e: PointerEvent) => {
      if (!cfg.current.interactive || e.button > 0) return;
      mirar(e);
      const hit = tocado();
      if (!hit) return;
      sim.grab = {
        local: hit.point.clone().sub(sim.body.position).applyQuaternion(sim.body.quaternion.clone().invert()),
        rotation: sim.body.quaternion.clone(),
        reach: hit.distance,
        from: hit.point.clone(),
        target: hit.point.clone(),
      };
      clique = { x: e.clientX, y: e.clientY, time: performance.now(), point: hit.point.clone() };
      canvas.setPointerCapture?.(e.pointerId);
      cursor("grabbing");
      e.preventDefault();
      acordar();
    };
    const mover = (e: PointerEvent) => {
      if (!cfg.current.interactive) return;
      mirar(e);
      if (sim.grab) {
        if (clique && Math.hypot(e.clientX - clique.x, e.clientY - clique.y) > 6) clique = null;
        raio.ray.at(sim.grab.reach, sim.grab.target);
        acordar();
        return;
      }
      if (e.pointerType !== "touch") {
        sobreCartao = !!tocado();
        cursor(sobreCartao ? "grab" : "");
      }
    };
    const soltar = (e: PointerEvent) => {
      if (!sim.grab) return;
      sim.grab = null;
      if (clique && e.type === "pointerup" && performance.now() - clique.time < 450) virar(clique.point);
      clique = null;
      canvas.releasePointerCapture?.(e.pointerId);
      cursor(sobreCartao && e.pointerType !== "touch" ? "grab" : "");
      acordar();
    };
    const toque = (e: TouchEvent) => {
      if (!cfg.current.interactive || e.touches.length !== 1) return;
      mirar(e.touches[0]);
      if (tocado()) e.preventDefault();
    };
    const alvo: Window | HTMLCanvasElement = cfg.current.global ? window : canvas;
    alvo.addEventListener("pointerdown", apertar as EventListener);
    alvo.addEventListener("pointermove", mover as EventListener);
    alvo.addEventListener("pointerup", soltar as EventListener);
    alvo.addEventListener("pointercancel", soltar as EventListener);
    if (alvo === canvas) {
      canvas.addEventListener("lostpointercapture", soltar);
      canvas.addEventListener("touchstart", toque, { passive: false });
    }

    const redimensionar = () => {
      tela.width = Math.max(1, el.clientWidth);
      tela.height = Math.max(1, el.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(tela.width, tela.height, false);
      aplicar();
      desenhar();
    };
    const ro = new ResizeObserver(redimensionar);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (visivel) acordar();
    });
    io.observe(el);
    const aoMudarVisibilidade = () => {
      if (!document.hidden) acordar();
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    reaplicar.current = aplicar;
    redimensionar();

    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      reaplicar.current = null;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      alvo.removeEventListener("pointerdown", apertar as EventListener);
      alvo.removeEventListener("pointermove", mover as EventListener);
      alvo.removeEventListener("pointerup", soltar as EventListener);
      alvo.removeEventListener("pointercancel", soltar as EventListener);
      canvas.removeEventListener("lostpointercapture", soltar);
      canvas.removeEventListener("touchstart", toque);
      [corpo, frente, verso, argola, presilha, anel, fita].forEach((m) => m.geometry?.dispose());
      [matFrente, matVerso, matBorda, matMetal, matFita].forEach((m) => m.dispose());
      [texFrente, texVerso, texFita, papel, tecido].forEach((t) => t.dispose());
      ambiente.dispose();
      renderer.dispose();
      canvas.parentNode?.removeChild(canvas);
    };
  }, []);

  return <div ref={caixa} className={`lanyard ${props.className ?? ""}`.trim()} style={props.style} />;
}
