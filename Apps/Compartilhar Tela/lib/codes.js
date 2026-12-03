// Codigos de sala: 6 caracteres sem I, O, 0 e 1 (nao confundem ao ditar), sorteados com crypto.randomInt.
// Codigo escolhido pelo anfitriao: 4 a 10 letras/numeros. Mostrado como ABC-123.
import crypto from 'node:crypto';

export const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function novoCodigo(tam = 6, rand = crypto.randomInt) {
  let s = '';
  for (let i = 0; i < tam; i++) s += ALFABETO[rand(ALFABETO.length)];
  return s;
}

/** "abc-123 " -> "ABC123" (o espectador digita como quiser). */
export const normalizar = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const codigoEscolhidoValido = (c) => /^[A-Z0-9]{4,10}$/.test(normalizar(c));

export const formatar = (c) => (c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : c);

/** Token opaco (QR, retomada). */
export const token = (bytes = 18) => crypto.randomBytes(bytes).toString('base64url');

/** Senha: SHA-256 com sal, comparada em tempo constante. */
export function hashSenha(senha, sal = crypto.randomBytes(16).toString('hex')) {
  return { sal, hash: crypto.createHash('sha256').update(sal + '\0' + String(senha)).digest('hex') };
}

export function confereSenha(senha, { sal, hash }) {
  const a = Buffer.from(hashSenha(senha, sal).hash, 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
