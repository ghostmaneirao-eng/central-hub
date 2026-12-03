// Fisica do cracha (original: `jQ`, `Gn`, `z_`, `N4`, `L4`, `D4`, `VQ`, `GQ`, `$y`, `HQ`, `$Q`).
// Uma corda de NOS nos (XPBD, com elastico "hold/spring") presa num ponto fixo segura um corpo rigido
// (o cartao) pelo furo. Passo fixo de ate 1/960 s, 2 iteracoes de restricao por subpasso, vento suave,
// torcao que tende a `turn` (meia volta ao clicar) e arraste pelo mouse (`grab`).
import { Quaternion, Vector3 } from "three";

/** Numero de segmentos da corda. */
export const NOS = 4;
const MASSA_INV_NO = 1 / 0.05;
const PASSO_MAX = 1 / 960;
const ITERACOES = 2;
/** Folga entre a argola do cartao e o ponto de pendurar. */
export const ALTURA_ARGOLA = 0.095;
export const ESPESSURA = 0.018;
export const CHANFRO = 0.007;

export interface Medidas {
  width: number;
  height: number;
  radius: number;
  slot: { width: number; height: number; y: number };
  ringY: number;
  hangY: number;
}

export interface Pegada {
  /** ponto pego, no espaco do corpo */
  local: Vector3;
  rotation: Quaternion;
  reach: number;
  from: Vector3;
  target: Vector3;
}

export interface Corpo {
  position: Vector3;
  previous: Vector3;
  velocity: Vector3;
  quaternion: Quaternion;
  previousQuaternion: Quaternion;
  angular: Vector3;
  mass: number;
  inverseInertia: Vector3;
  hang: Vector3;
}

export interface Estado {
  nodes: Vector3[];
  previous: Vector3[];
  velocities: Vector3[];
  lengths: Float64Array;
  impulses: Float64Array;
  rest: number;
  anchor: Vector3;
  body: Corpo;
  grab: Pegada | null;
  turn: number;
  twist: number;
  twistRaw: number;
  calm: number;
}

export interface Params {
  gravity: number;
  hold: number;
  stiffness: number;
  spring: number;
  bandDamping: number;
  linearDrag: number;
  angularDrag: number;
  air: number;
  broadside: number;
  spinAir: number;
  nodeAir: number;
  twist: number;
  twistDamping: number;
  grip: number;
  breeze: number;
}

export function novoEstado(): Estado {
  const lista = () => Array.from({ length: NOS + 1 }, () => new Vector3());
  return {
    nodes: lista(),
    previous: lista(),
    velocities: lista(),
    lengths: new Float64Array(NOS),
    impulses: new Float64Array(NOS),
    rest: 1,
    anchor: new Vector3(),
    body: {
      position: new Vector3(),
      previous: new Vector3(),
      velocity: new Vector3(),
      quaternion: new Quaternion(),
      previousQuaternion: new Quaternion(),
      angular: new Vector3(),
      mass: 1,
      inverseInertia: new Vector3(1, 1, 1),
      hang: new Vector3(),
    },
    grab: null,
    turn: 0,
    twist: 0,
    twistRaw: 0,
    calm: 0,
  };
}

/** Vetores e quaternions temporarios reutilizados (evita lixo a cada passo). */
export const tmp = {
  a: new Vector3(),
  b: new Vector3(),
  c: new Vector3(),
  d: new Vector3(),
  e: new Vector3(),
  f: new Vector3(),
  g: new Vector3(),
  pin: new Vector3(),
  q: new Quaternion(),
  r: new Quaternion(),
};

/** Aplica a inercia inversa (no espaco do corpo) a um vetor do mundo. */
const inerciaInv = (b: Corpo, v: Vector3, out: Vector3) => {
  tmp.r.copy(b.quaternion).invert();
  out.copy(v).applyQuaternion(tmp.r);
  out.set(out.x * b.inverseInertia.x, out.y * b.inverseInertia.y, out.z * b.inverseInertia.z);
  return out.applyQuaternion(b.quaternion);
};

/** Integra uma velocidade angular pequena no quaternion. */
const girar = (q: Quaternion, w: Vector3) => {
  const { x, y, z, w: s } = q;
  q.x += 0.5 * (w.x * s + w.y * z - w.z * y);
  q.y += 0.5 * (w.y * s + w.z * x - w.x * z);
  q.z += 0.5 * (w.z * s + w.x * y - w.y * x);
  q.w += 0.5 * (-w.x * x - w.y * y - w.z * z);
  q.normalize();
};

/** Massa efetiva inversa do corpo num ponto r ao longo de n. */
const massaEfetiva = (b: Corpo, r: Vector3, n: Vector3) => {
  const c = tmp.c.crossVectors(r, n);
  return 1 / b.mass + c.dot(inerciaInv(b, c, tmp.d));
};

const empurrar = (b: Corpo, r: Vector3, impulso: Vector3) => {
  b.position.addScaledVector(impulso, 1 / b.mass);
  girar(b.quaternion, inerciaInv(b, tmp.e.crossVectors(r, impulso), tmp.f));
};

/** Restricao de um segmento da corda: so puxa (corda nao empurra). */
function restringirSegmento(s: Estado, i: number, dt: number, p: Params) {
  const { nodes, body } = s;
  const a = nodes[i];
  const wa = i === 0 ? 0 : MASSA_INV_NO;
  const ultimo = i === NOS - 1;
  const r = tmp.g;
  let b = nodes[i + 1];
  if (ultimo) {
    r.copy(body.hang).applyQuaternion(body.quaternion);
    b = tmp.b.copy(body.position).add(r);
  }
  const d = tmp.a.subVectors(b, a);
  const len = d.length();
  const excesso = len - s.rest;
  if (excesso <= 0 || len < 1e-9) return;
  const n = d.divideScalar(len);
  const wb = ultimo ? massaEfetiva(body, r, n) : MASSA_INV_NO;
  const vel = (len - s.lengths[i]) / dt;
  const limite = (p.hold * Math.tanh((p.stiffness * excesso) / p.hold) + p.spring * excesso + p.bandDamping * Math.max(0, vel)) * dt * dt - s.impulses[i];
  if (limite <= 0) return;
  const lambda = Math.min(excesso / (wa + wb), limite);
  s.impulses[i] += lambda;
  if (wa) a.addScaledVector(n, lambda * wa);
  if (ultimo) empurrar(body, r, n.multiplyScalar(-lambda));
  else b.addScaledVector(n, -lambda * wb);
}

/** Puxa o ponto pego do corpo ate o alvo (mouse). */
function restringirPegada(b: Corpo, g: Pegada, alvo: Vector3) {
  const r = tmp.g.copy(g.local).applyQuaternion(b.quaternion);
  const d = tmp.a.copy(alvo).sub(b.position).sub(r);
  const len = d.length();
  if (len < 1e-9) return;
  const n = d.divideScalar(len);
  const lambda = len / massaEfetiva(b, r, n);
  empurrar(b, r, n.multiplyScalar(lambda));
}

/** Coloca tudo em repouso: corda reta para baixo (ou de lado, na abertura) e o cartao pendurado. */
export function repousar(s: Estado, m: Medidas, deLado: boolean) {
  const { nodes, previous, velocities, body, anchor } = s;
  nodes[0].copy(anchor);
  for (let i = 1; i <= NOS; i++) {
    nodes[i].copy(nodes[i - 1]);
    if (deLado) nodes[i].x += s.rest;
    else nodes[i].y -= s.rest;
  }
  body.quaternion.identity();
  if (deLado) body.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  body.hang.set(0, m.hangY, 0);
  const h = tmp.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[NOS]).sub(h);
  body.previous.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0);
  body.angular.set(0, 0, 0);
  for (let i = 0; i <= NOS; i++) {
    previous[i].copy(nodes[i]);
    velocities[i].set(0, 0, 0);
  }
  s.lengths.fill(s.rest);
  s.turn = 0;
  s.twist = 0;
  s.twistRaw = 0;
  s.calm = 0;
}

/** Ajusta comprimento da corda e inercia do cartao (caixa fina). */
export function configurar(s: Estado, m: Medidas, comprimento: number) {
  s.rest = comprimento / NOS;
  const prof = ESPESSURA + CHANFRO * 2;
  s.body.mass = 1;
  s.body.inverseInertia.set(12 / (m.height * m.height + prof * prof), 12 / (m.width * m.width + prof * prof), 12 / (m.width * m.width + m.height * m.height));
  s.body.hang.set(0, m.hangY, 0);
}

/** Avanca a simulacao `dt` segundos; `t` e o tempo total (para o vento). */
export function passo(s: Estado, dt: number, p: Params, t: number) {
  const n = Math.max(1, Math.ceil(dt / PASSO_MAX - 1e-6));
  const h = dt / n;
  const { nodes, previous, velocities, body } = s;
  const ventoX = p.breeze * (Math.sin(t * 0.53) * 0.7 + Math.sin(t * 1.31 + 1.7) * 0.3) * 3;
  const ventoZ = p.breeze * Math.sin(t * 0.37 + 0.6) * 2;
  const pega = s.grab;
  const alvo = tmp.pin;
  const amortNo = Math.exp(-2 * h);
  const arrasteLin = Math.exp(-p.linearDrag * h);
  const arrasteAng = Math.exp(-p.angularDrag * h);

  for (let k = 0; k < n; k++) {
    for (let i = 1; i < NOS; i++) {
      const v = velocities[i];
      v.y -= p.gravity * h;
      v.x += ventoX * h;
      v.z += ventoZ * h;
      previous[i].copy(nodes[i]);
      nodes[i].addScaledVector(v, h);
    }
    body.previous.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    // segurando: o cartao tende a manter a rotacao de quando foi pego
    if (pega) {
      const dq = tmp.q.copy(pega.rotation).multiply(tmp.r.copy(q).invert());
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      const torque = tmp.a.set(dq.x, dq.y, dq.z).multiplyScalar(2 * p.grip);
      torque.addScaledVector(body.angular, -6);
      body.angular.addScaledVector(inerciaInv(body, torque, tmp.b), h);
    }
    // torcao em volta do eixo vertical do cartao (conta voltas)
    const eixo = tmp.a.set(0, 1, 0).applyQuaternion(q);
    const ref = tmp.b.set(-eixo.x * eixo.z, -eixo.y * eixo.z, 1 - eixo.z * eixo.z);
    if (ref.lengthSq() > 0.001) {
      const frente = tmp.d.set(0, 0, 1).applyQuaternion(q);
      const ang = Math.atan2(tmp.e.crossVectors(ref, frente).dot(eixo), ref.dot(frente));
      let delta = ang - s.twistRaw;
      if (delta > Math.PI) delta -= Math.PI * 2;
      else if (delta < -Math.PI) delta += Math.PI * 2;
      s.twist += delta;
      s.twistRaw = ang;
    }
    if (!pega) {
      const giro = body.angular.dot(eixo);
      body.angular.addScaledVector(eixo, (p.twist * (s.turn - s.twist) - p.twistDamping * giro) * h);
    }
    body.velocity.y -= p.gravity * h;
    body.velocity.x += ventoX * 0.35 * h;
    body.velocity.z += ventoZ * 0.35 * h;
    body.position.addScaledVector(body.velocity, h);
    girar(body.quaternion, tmp.f.copy(body.angular).multiplyScalar(h));
    s.impulses.fill(0);
    if (pega) alvo.lerpVectors(pega.from, pega.target, (k + 1) / n);
    for (let it = 0; it < ITERACOES; it++) {
      for (let i = 0; i < NOS; i++) restringirSegmento(s, i, h, p);
      if (pega) restringirPegada(body, pega, alvo);
    }
    for (let i = 1; i < NOS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(amortNo);
      v.multiplyScalar(1 / (1 + p.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = tmp.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));
    // ar: o cartao cai de chapa devagar e de lado rapido
    const normal = tmp.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const vn = body.velocity.dot(normal);
    const lateral = tmp.b.copy(body.velocity).addScaledVector(normal, -vn);
    lateral.multiplyScalar(1 / (1 + p.air * lateral.length() * h));
    body.velocity.copy(lateral).addScaledVector(normal, vn / (1 + p.broadside * Math.abs(vn) * h)).multiplyScalar(arrasteLin);
    body.angular.multiplyScalar(arrasteAng / (1 + p.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);
    nodes[NOS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < NOS; i++) s.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }
  if (pega) pega.from.copy(pega.target);
  let energia = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < NOS; i++) energia += velocities[i].lengthSq() * 0.05;
  s.calm = energia < 2e-4 ? s.calm + dt : 0;
}
