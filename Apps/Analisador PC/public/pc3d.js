// PC 3D: setup (mesa, monitores, teclado, mouse) e gabinete com as pecas da receita (/api/montagem).
// Pecas em milimetros dentro do gabinete; cada uma e um desenho generico por tipo ou um .glb quando existe.
// Clique escolhe a peca; Desmontar/Montar animam em ordem. Movimento so em transform; reduzir movimento = sem animacao.
import * as T from './vendor/three.js';

const MM = 0.001;
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const suave = (t) => 1 - Math.pow(1 - t, 4); // saida rapida e pouso suave (ease-out)

/* ---------- materiais ---------- */
const mat = (cor, o = {}) => new T.MeshStandardMaterial({ color: cor, roughness: 0.6, metalness: 0.1, ...o });
const M = {
  pcb: mat(0x15201b, { roughness: 0.8 }),
  pcbVerde: mat(0x1f4d2e, { roughness: 0.7 }),
  preto: mat(0x16171a, { roughness: 0.55, metalness: 0.3 }),
  grafite: mat(0x2a2d33, { roughness: 0.45, metalness: 0.55 }),
  aluminio: mat(0xb9bec6, { roughness: 0.35, metalness: 0.9 }),
  cobre: mat(0xc07a45, { roughness: 0.3, metalness: 0.95 }),
  slot: mat(0x0d0d0f, { roughness: 0.7 }),
  acento: mat(0xf0a93b, { roughness: 0.4, metalness: 0.2, emissive: 0x3a2400 }),
  vidro: new T.MeshStandardMaterial({ color: 0x9fb4c8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }),
  tela: mat(0x050608, { roughness: 0.2, metalness: 0.4 }),
  madeira: mat(0x3b2b20, { roughness: 0.75 }),
  pe: mat(0x1b1c20, { roughness: 0.5, metalness: 0.6 }),
  tecla: mat(0x22242a, { roughness: 0.7 }),
};

function caixa(dims, m, pos = [0, 0, 0]) {
  const k = new T.Mesh(new T.BoxGeometry(...dims), m);
  k.position.set(...pos);
  k.castShadow = true;
  k.receiveShadow = true;
  return k;
}
function cilindro(r, h, m, pos = [0, 0, 0], eixo = 'y') {
  const k = new T.Mesh(new T.CylinderGeometry(r, r, h, 32), m);
  if (eixo === 'x') k.rotation.z = Math.PI / 2;
  if (eixo === 'z') k.rotation.x = Math.PI / 2;
  k.position.set(...pos);
  k.castShadow = true;
  return k;
}

/** Ventoinha de lado (eixo de giro informado). Guarda o rotor para girar. */
function ventoinha(tam, esp, eixo = 'z', aro = true) {
  const g = new T.Group();
  const r = tam / 2;
  if (aro) {
    const d = (a, b) => (eixo === 'z' ? [a, b, esp] : eixo === 'y' ? [a, esp, b] : [esp, a, b]);
    const p = (a, b) => (eixo === 'z' ? [a, b, 0] : eixo === 'y' ? [a, 0, b] : [0, a, b]);
    const w = tam * 0.06;
    g.add(caixa(d(tam, w), M.preto, p(0, r - w / 2)), caixa(d(tam, w), M.preto, p(0, -r + w / 2)), caixa(d(w, tam), M.preto, p(r - w / 2, 0)), caixa(d(w, tam), M.preto, p(-r + w / 2, 0)));
  }
  const rotor = new T.Group();
  rotor.add(cilindro(r * 0.28, esp * 0.8, M.grafite, [0, 0, 0], 'y'));
  for (let i = 0; i < 7; i++) {
    const pa = caixa([r * 0.62, esp * 0.25, r * 0.3], M.grafite, [Math.cos((i / 7) * Math.PI * 2) * r * 0.55, 0, Math.sin((i / 7) * Math.PI * 2) * r * 0.55]);
    pa.rotation.y = -(i / 7) * Math.PI * 2;
    pa.rotation.x = 0.35;
    rotor.add(pa);
  }
  if (eixo === 'z') rotor.rotation.x = Math.PI / 2;
  if (eixo === 'x') rotor.rotation.z = Math.PI / 2;
  rotor.userData.gira = eixo;
  g.add(rotor);
  g.userData.rotores = [rotor];
  return g;
}

/* ---------- desenhos genericos (centro na origem, medidas em mm = dims) ---------- */
const GENERICOS = {
  gabinete([w, h, d]) {
    const g = new T.Group();
    const e = 3;
    g.add(caixa([e, h, d], M.preto, [-w / 2, 0, 0]), caixa([w, e, d], M.preto, [0, h / 2, 0]), caixa([w, e, d], M.preto, [0, -h / 2, 0]), caixa([w, h, e], M.preto, [0, 0, -d / 2]));
    const frente = caixa([w, h, e], mat(0x101114, { roughness: 0.9, transparent: true, opacity: 0.55 }), [0, 0, d / 2]);
    g.add(frente);
    // quinas da moldura do vidro e pes
    for (const y of [-h / 2, h / 2]) g.add(caixa([8, 8, d], M.grafite, [w / 2 - 4, y, 0]));
    for (const z of [-d / 2, d / 2]) g.add(caixa([8, h, 8], M.grafite, [w / 2 - 4, 0, z]));
    for (const x of [-w / 2 + 25, w / 2 - 25]) for (const z of [-d / 2 + 40, d / 2 - 40]) g.add(caixa([30, 10, 30], M.pe, [x, -h / 2 - 5, z]));
    // botao e faixa de luz na frente
    g.add(cilindro(7, 4, M.aluminio, [0, h / 2 - 20, d / 2 + 2], 'z'), caixa([w * 0.5, 3, 2], M.acento, [0, -h / 2 + 30, d / 2 + 2]));
    return g;
  },
  vidro([w, h, d]) {
    const g = new T.Group();
    g.add(caixa([w, h, d], M.vidro));
    g.children[0].castShadow = false;
    return g;
  },
  placa([, h, d]) {
    const g = new T.Group();
    g.add(caixa([2, h, d], M.pcb));
    g.add(caixa([3, 60, 60], mat(0x8d939c, { metalness: 0.8, roughness: 0.35 }), [2, 67.5, -17])); // soquete
    for (const z of [33, 41, 49, 57]) g.add(caixa([8, 133, 6], M.slot, [5, 67.5, z]), caixa([9, 4, 6], M.aluminio, [5, 67.5 + 64, z]));
    for (const y of [-32.5, -92.5]) g.add(caixa([8, 8, 89], M.slot, [5, y, -77.5]));
    g.add(caixa([14, 18, 70], M.grafite, [8, 120, -17]), caixa([14, 60, 16], M.grafite, [8, 67.5, -62]), caixa([10, 40, 40], M.grafite, [6, -110, 40]));
    g.add(caixa([25, 150, 10], M.aluminio, [13, 70, -120])); // espelho traseiro (I/O)
    g.add(caixa([10, 50, 8], M.slot, [5, 0, 117]), caixa([10, 20, 8], M.slot, [5, 140, 105])); // 24 e 8 pinos
    return g;
  },
  cpu([x, y, z]) {
    const g = new T.Group();
    g.add(caixa([1.5, y, z], M.pcbVerde, [-1.5, 0, 0]), caixa([x - 1.5, y * 0.82, z * 0.82], M.aluminio, [0.75, 0, 0]));
    return g;
  },
  cooler([x, y, z]) {
    const g = new T.Group();
    const base = 18;
    g.add(caixa([base, 40, 40], M.cobre, [-x / 2 + base / 2, 0, 8]));
    for (const dz of [-6, 6]) for (const dy of [-14, 0, 14]) g.add(cilindro(3, x - base, M.cobre, [base / 2, dy, 8 + dz], 'x'));
    const aletas = new T.InstancedMesh(new T.BoxGeometry(0.6, y, 50), M.aluminio, 38);
    const m4 = new T.Matrix4();
    for (let i = 0; i < 38; i++) aletas.setMatrixAt(i, m4.makeTranslation(-x / 2 + base + 8 + i * 3.2, 0, 8));
    aletas.castShadow = true;
    g.add(aletas);
    const f = ventoinha(120, 25, 'z');
    f.position.set(base / 2 + 4, 0, 8 - 25 - 13);
    g.add(f);
    g.userData.rotores = f.userData.rotores;
    return g;
  },
  ram([x, y, z]) {
    const g = new T.Group();
    g.add(caixa([x - 4, y, 1.2], M.pcbVerde, [-2, 0, 0]), caixa([x - 6, y - 6, z], M.preto, [0, 0, 0]), caixa([3, y - 10, z + 0.4], M.acento, [x / 2 - 3, 0, 0]));
    return g;
  },
  gpu([x, y, z], p) {
    const g = new T.Group();
    g.add(caixa([x, 3, z], M.pcbVerde, [0, y / 2 - 6, 0])); // placa de circuito
    g.add(caixa([x, 3, z], M.grafite, [0, y / 2 - 1.5, 0])); // backplate em cima
    g.add(caixa([x - 6, y - 10, z - 4], M.aluminio, [0, -2, 0])); // dissipador
    g.add(caixa([x, 6, z], M.preto, [0, -y / 2 + 3, 0])); // capa
    g.add(caixa([x + 10, y + 2, 2], M.aluminio, [5, 0, -z / 2 - 1])); // chapinha traseira
    g.add(caixa([6, 4, z * 0.35], M.acento, [x / 2 - 3, -y / 2 + 6, z * 0.1]));
    const n = p.ventoinhas || 2;
    for (let i = 0; i < n; i++) {
      const f = ventoinha(Math.min(90, x - 14), 8, 'y', false);
      f.position.set(0, -y / 2 - 1, -z / 2 + (z / (n + 1)) * (i + 1));
      g.add(f);
      (g.userData.rotores ||= []).push(...f.userData.rotores);
    }
    return g;
  },
  ssd([x, y, z]) {
    const g = new T.Group();
    g.add(caixa([x, y, z], M.grafite), caixa([x * 0.7, 0.4, z * 0.5], M.acento, [0, y / 2 + 0.2, 0]));
    return g;
  },
  nvme([x, y, z]) {
    const g = new T.Group();
    g.add(caixa([x, y, z], M.pcbVerde));
    for (const k of [-20, 0, 20]) g.add(caixa([x + 1, y * 0.7, 14], M.preto, [0.5, 0, k]));
    return g;
  },
  fonte([x, y, z]) {
    const g = new T.Group();
    g.add(caixa([x, y, z], M.preto));
    const f = ventoinha(120, 10, 'y', false);
    f.position.set(0, -y / 2 - 3, 0);
    g.add(f, caixa([x - 20, 2, 12], M.acento, [0, y / 2 + 1, z / 2 - 20]));
    for (let i = 0; i < 6; i++) g.add(caixa([16, 10, 4], M.slot, [-x / 2 + 20 + i * 22, 0, z / 2 + 1])); // conectores modulares
    g.userData.rotores = f.userData.rotores;
    return g;
  },
  fan: ([x, , z]) => ventoinha(x, z, 'z'),
};

/* ---------- setup ---------- */
function telaComTexto(larg, alt, titulo, sub) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * alt) / larg);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, '#0c1424');
  grad.addColorStop(1, '#17110a');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ecedf1';
  g.font = `600 ${Math.round(c.height * 0.09)}px "Roboto Flex Variable", sans-serif`;
  g.textAlign = 'center';
  g.fillText(titulo, c.width / 2, c.height * 0.5);
  g.fillStyle = '#9a9fab';
  g.font = `400 ${Math.round(c.height * 0.055)}px "Roboto Flex Variable", sans-serif`;
  g.fillText(sub, c.width / 2, c.height * 0.64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function monitor(m) {
  const g = new T.Group();
  const w = m.larguraMm * MM;
  const h = m.alturaMm * MM;
  const borda = 0.008;
  const tampo = 0.75;
  const baseAlt = 0.11;
  g.add(caixa([w + borda * 2, h + borda * 2, 0.02], M.preto, [0, tampo + baseAlt + h / 2, 0]));
  const tela = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: telaComTexto(w, h, m.nome, `${m.polegadas}" · ${m.resolucao}`), toneMapped: false }));
  tela.position.set(0, tampo + baseAlt + h / 2, 0.0105);
  g.add(tela);
  g.add(caixa([0.04, baseAlt + h * 0.3, 0.025], M.pe, [0, tampo + (baseAlt + h * 0.3) / 2, -0.03]), caixa([0.24, 0.012, 0.18], M.pe, [0, tampo + 0.006, -0.02]));
  return g;
}

function mesa() {
  const g = new T.Group();
  g.add(caixa([1.8, 0.03, 0.75], M.madeira, [0, 0.735, -0.05]));
  for (const x of [-0.86, 0.86]) for (const z of [-0.38, 0.28]) g.add(caixa([0.04, 0.72, 0.04], M.pe, [x, 0.36, z]));
  return g;
}

function teclado() {
  const g = new T.Group();
  g.add(caixa([0.44, 0.022, 0.135], M.preto, [0, 0.761, 0]));
  const teclas = new T.InstancedMesh(new T.BoxGeometry(0.0165, 0.008, 0.0165), M.tecla, 6 * 18);
  const m4 = new T.Matrix4();
  let i = 0;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) teclas.setMatrixAt(i++, m4.makeTranslation(-0.2 + c * 0.0235, 0.776, -0.055 + r * 0.021));
  teclas.castShadow = true;
  g.add(teclas);
  return g;
}

function mouse() {
  const k = new T.Mesh(new T.CapsuleGeometry(0.03, 0.06, 6, 16), M.preto);
  k.rotation.x = Math.PI / 2;
  k.scale.set(1, 1, 0.45);
  k.position.y = 0.763;
  k.castShadow = true;
  return k;
}

/* ---------- cena ---------- */
export function criarPc3d(caixaHtml, { aoEscolher = () => {}, aoPasso = () => {} } = {}) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  caixaHtml.prepend(renderer.domElement);

  const cena = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.55;
  cena.add(new T.HemisphereLight(0xdfe8ff, 0x1a1410, 0.5));
  const sol = new T.DirectionalLight(0xfff1dd, 1.6);
  sol.position.set(1.5, 3, 2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 8 });
  sol.shadow.bias = -0.0004;
  cena.add(sol);
  const chao = new T.Mesh(new T.CircleGeometry(4, 48), new T.ShadowMaterial({ opacity: 0.35 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);

  const camera = new T.PerspectiveCamera(40, 1, 0.01, 30);
  const controles = new T.OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true;
  controles.minDistance = 0.25;
  controles.maxDistance = 4.5;
  controles.maxPolarAngle = Math.PI * 0.49;

  const VISTAS = {
    setup: { cam: [0.15, 1.55, 1.75], alvo: [0.05, 0.95, -0.1] },
    gabinete: { cam: [0.62, 1.12, 0.78], alvo: [0.6, 0.98, -0.02] },
    desmontado: { cam: [0.62, 1.42, 1.18], alvo: [0.54, 1.0, 0.1] },
  };

  const setup = new T.Group();
  const gab = new T.Group(); // espaco do gabinete, em mm
  gab.scale.setScalar(MM);
  gab.rotation.y = -Math.PI / 2; // vidro (+x) virado para quem olha
  gab.position.set(0.6, 0.75 + 0.01, -0.02);
  cena.add(setup, gab);

  const loader = new T.GLTFLoader();
  let pecas = []; // { p, obj, montada }
  let rotores = [];
  let escolhida = null;
  const contorno = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: 0xf0a93b, transparent: true }));
  const contornoBase = new T.Vector3(1, 1, 1);
  let escolhidaEm = 0;
  // a placa de video reiniciou: o Three refaz o resto, o ambiente (gerado na GPU) precisa ser refeito aqui
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    cena.environment?.dispose();
    cena.environment = new T.PMREMGenerator(renderer).fromScene(new T.RoomEnvironment(), 0.04).texture;
  });
  contorno.visible = false;
  gab.add(contorno);
  let animacoes = [];
  let voo = null;
  let ativo = true;

  async function trocarPorGlb(alvo, url, dims) {
    try {
      const gltf = await loader.loadAsync(url);
      const obj = gltf.scene;
      const bb = new T.Box3().setFromObject(obj);
      const tam = bb.getSize(new T.Vector3());
      const esc = Math.min(...dims.map((d, i) => d / Math.max(tam.getComponent(i), 1e-6)));
      obj.scale.setScalar(esc);
      obj.position.copy(bb.getCenter(new T.Vector3()).multiplyScalar(-esc));
      obj.traverse((o) => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      alvo.clear();
      alvo.add(obj);
      return true;
    } catch {
      return false; // fica o generico
    }
  }

  function montarSetup(r) {
    setup.clear();
    setup.add(mesa(), teclado());
    const ms = mouse();
    ms.position.x = 0.32;
    ms.position.z = 0.12;
    setup.add(ms);
    setup.children[1].position.set(-0.04, 0, 0.12);
    const [principal, ...outros] = r.monitores;
    const mp = monitor(principal);
    mp.position.set(-0.02, 0, -0.2);
    setup.add(mp);
    let xEsq = -0.02 - principal.larguraMm * MM * 0.5;
    let xDir = -0.02 + principal.larguraMm * MM * 0.5;
    outros.forEach((m, i) => {
      const mm = monitor(m);
      const w = m.larguraMm * MM;
      const esq = i % 2 === 0; // alterna: esquerda, direita
      const x = esq ? xEsq - 0.02 - w / 2 : xDir + 0.02 + w / 2;
      mm.position.set(x, 0, -0.17);
      mm.rotation.y = esq ? 0.22 : -0.22;
      if (esq) xEsq = x - w / 2;
      else xDir = x + w / 2;
      setup.add(mm);
    });
  }

  // libera geometrias e texturas antigas (os materiais M sao compartilhados e ficam)
  function liberar(raiz) {
    raiz.traverse((o) => {
      if (o === contorno) return;
      o.geometry?.dispose();
      if (o.material && !Object.values(M).includes(o.material)) [o.material].flat().forEach((m) => (m.map?.dispose(), m.dispose()));
    });
  }

  function carregar(r) {
    passo = -1;
    liberar(gab);
    liberar(setup);
    gab.clear();
    gab.add(contorno);
    pecas = [];
    rotores = [];
    escolhida = null;
    contorno.visible = false;
    montarSetup(r);
    for (const p of r.pecas) {
      const obj = new T.Group();
      const desenho = (GENERICOS[p.tipo] || ((d) => caixa(d, M.grafite)))(p.dims, p);
      obj.add(desenho);
      if (desenho.userData.rotores) rotores.push(...desenho.userData.rotores);
      obj.position.set(...p.pos);
      obj.userData.peca = p;
      obj.traverse((o) => (o.userData.dona = obj));
      gab.add(obj);
      pecas.push({ p, obj, montada: true });
      if (p.modelo) trocarPorGlb(desenho, p.modelo, p.dims);
    }
  }

  const alvoDe = (x) => (x.montada ? new T.Vector3(...x.p.pos) : new T.Vector3(...x.p.pos).add(new T.Vector3(...x.p.saida)));

  function animar(lista, { espera = 70, dur = 650 } = {}) {
    const agora = performance.now();
    lista.forEach((x, i) => {
      const fim = alvoDe(x);
      if (quieto()) return void x.obj.position.copy(fim);
      animacoes = animacoes.filter((a) => a.x !== x);
      animacoes.push({ x, de: x.obj.position.clone(), ate: fim, t0: agora + i * espera, dur });
    });
  }

  function voar(nome) {
    const v = VISTAS[nome];
    if (!v) return;
    const de = { cam: camera.position.clone(), alvo: controles.target.clone() };
    const ate = { cam: new T.Vector3(...v.cam), alvo: new T.Vector3(...v.alvo) };
    if (quieto()) {
      camera.position.copy(ate.cam);
      controles.target.copy(ate.alvo);
      return;
    }
    voo = { de, ate, t0: performance.now(), dur: 900 };
  }

  const moveis = () => pecas.filter((x) => !x.p.fixo);
  const porOrdem = (dir) => moveis().sort((a, b) => dir * (a.p.ordem - b.p.ordem));

  // passo a passo: cada clique encaixa a proxima peca (desmonta tudo no comeco)
  let passo = -1;

  function desmontar() {
    passo = -1;
    const l = porOrdem(-1);
    l.forEach((x) => (x.montada = false));
    animar(l);
    voar('desmontado');
  }
  function montar() {
    passo = -1;
    const l = porOrdem(1);
    l.forEach((x) => (x.montada = true));
    animar(l);
    voar('gabinete');
  }

  function proximoPasso() {
    const l = porOrdem(1);
    if (passo < 0 || passo >= l.length) {
      l.forEach((x) => (x.montada = false));
      animar(l, { espera: 0, dur: 400 });
      voar('desmontado');
      passo = 0;
      aoPasso(null, 0, l.length);
      return;
    }
    const x = l[passo++];
    x.montada = true;
    animar([x]);
    escolher(x.obj);
    aoPasso(x.p, passo, l.length);
    if (passo >= l.length) passo = -1;
  }

  function escolher(obj) {
    escolhida = obj;
    if (!obj) {
      contorno.visible = false;
      return;
    }
    const p = obj.userData.peca;
    contornoBase.set(...p.dims.map((d) => d + 6));
    contorno.scale.copy(contornoBase);
    escolhidaEm = performance.now();
    contorno.visible = true;
    aoEscolher(p);
  }

  function alternarPeca(obj) {
    const x = pecas.find((k) => k.obj === obj);
    if (!x || x.p.fixo) return;
    x.montada = !x.montada;
    animar([x], { espera: 0 });
  }

  // clique: escolhe; clique de novo na mesma: tira/encaixa. Arrastar gira a camera (nao conta como clique).
  const ray = new T.Raycaster();
  const ponteiro = new T.Vector2();
  let baixo = null;
  const tocar = (ev) => {
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ponteiro, camera);
    const hit = ray.intersectObjects(pecas.map((x) => x.obj), true).find((h) => h.object.userData.dona && !h.object.userData.dona.userData.peca.fixo) || ray.intersectObjects(pecas.map((x) => x.obj), true)[0];
    return hit?.object.userData.dona || null;
  };
  renderer.domElement.addEventListener('pointerdown', (ev) => (baixo = [ev.clientX, ev.clientY]));
  renderer.domElement.addEventListener('pointerup', (ev) => {
    if (!baixo || Math.hypot(ev.clientX - baixo[0], ev.clientY - baixo[1]) > 5) return;
    const obj = tocar(ev);
    if (obj && obj === escolhida) alternarPeca(obj);
    else escolher(obj);
  });
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (ev.buttons) return;
    const obj = tocar(ev);
    renderer.domElement.style.cursor = obj && !obj.userData.peca.fixo ? 'pointer' : 'grab';
    caixaHtml.dispatchEvent(new CustomEvent('dica', { detail: obj ? { nome: obj.userData.peca.nome, x: ev.offsetX, y: ev.offsetY } : null }));
  });

  function tamanho() {
    const w = caixaHtml.clientWidth;
    const h = caixaHtml.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const obs = new ResizeObserver(tamanho);
  obs.observe(caixaHtml);

  const relogio = new T.Clock();
  renderer.setAnimationLoop(() => {
    if (!ativo) return;
    const dt = relogio.getDelta();
    const agora = performance.now();
    animacoes = animacoes.filter((a) => {
      const t = Math.min(1, Math.max(0, (agora - a.t0) / a.dur));
      a.x.obj.position.lerpVectors(a.de, a.ate, suave(t));
      return t < 1;
    });
    if (voo) {
      const t = Math.min(1, (agora - voo.t0) / voo.dur);
      camera.position.lerpVectors(voo.de.cam, voo.ate.cam, suave(t));
      controles.target.lerpVectors(voo.de.alvo, voo.ate.alvo, suave(t));
      if (t >= 1) voo = null;
    }
    if (escolhida) {
      // o contorno "fecha" sobre a peca e depois respira
      contorno.position.copy(escolhida.position);
      const k = quieto() ? 1 : suave(Math.min(1, (agora - escolhidaEm) / 450));
      contorno.scale.copy(contornoBase).multiplyScalar(1.3 - 0.3 * k);
      contorno.material.opacity = quieto() ? 1 : k * (0.75 + 0.25 * Math.sin(agora / 260));
    }
    if (!quieto()) for (const r of rotores) r.rotateY(dt * 9);
    controles.update();
    renderer.render(cena, camera);
  });

  camera.position.set(...VISTAS.setup.cam);
  controles.target.set(...VISTAS.setup.alvo);
  tamanho();

  return {
    carregar,
    montar,
    desmontar,
    proximoPasso,
    vista: voar,
    escolherPorId(id) {
      const x = pecas.find((k) => k.p.id === id);
      if (!x) return;
      escolher(x.obj);
      // a camera se aproxima da peca escolhida, mantendo o angulo atual
      const alvo = x.obj.getWorldPosition(new T.Vector3());
      const dir = camera.position.clone().sub(controles.target);
      const dist = Math.min(0.75, Math.max(0.45, dir.length()));
      const cam = alvo.clone().add(dir.normalize().multiplyScalar(dist));
      if (quieto()) {
        camera.position.copy(cam);
        controles.target.copy(alvo);
      } else voo = { de: { cam: camera.position.clone(), alvo: controles.target.clone() }, ate: { cam, alvo }, t0: performance.now(), dur: 700 };
    },
    setAtivo(v) {
      ativo = v;
      if (v) {
        relogio.getDelta();
        tamanho();
      }
    },
  };
}
