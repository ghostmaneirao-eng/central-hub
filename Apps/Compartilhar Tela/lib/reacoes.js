// Figurinhas de reacao da sala (ate 6, imagem ou GIF ate 300 KB): ficam em dados/reacoes/ neste PC e quem
// assiste baixa de /reacao/N. A ordem importa: a sala avisa quantas existem e os botoes vao de 0 a N-1.
import fs from 'node:fs';
import path from 'node:path';

const MAX = 6;
const LIMITE = 300_000;
const TIPOS = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

export function tipoPelosBytes(b) {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  return '';
}

export function createReacoes(root) {
  const pasta = path.join(root, 'dados', 'reacoes');
  const lista = () => {
    try {
      return fs.readdirSync(pasta).filter((f) => /^[0-5]\.(png|jpg|gif|webp)$/.test(f)).sort();
    } catch {
      return [];
    }
  };
  /** Mantem 0..N-1 sem buracos depois de apagar. */
  function compactar() {
    lista().forEach((f, i) => {
      const novo = `${i}${path.extname(f)}`;
      if (novo !== f) fs.renameSync(path.join(pasta, f), path.join(pasta, novo));
    });
  }
  return {
    contar: () => lista().length,
    arquivo(n) {
      const f = lista().find((x) => x.startsWith(n + '.'));
      return f ? { caminho: path.join(pasta, f), tipo: TIPOS[path.extname(f).slice(1)] } : null;
    },
    salvar(b64) {
      if (lista().length >= MAX) throw Object.assign(new Error(`No máximo ${MAX} figurinhas.`), { status: 400 });
      const buf = Buffer.from(String(b64 || ''), 'base64');
      if (buf.length > LIMITE) throw Object.assign(new Error('Figurinha grande demais (máximo 300 KB).'), { status: 413 });
      const ext = tipoPelosBytes(buf);
      if (!ext) throw Object.assign(new Error('Use PNG, JPG, GIF ou WebP.'), { status: 415 });
      fs.mkdirSync(pasta, { recursive: true });
      fs.writeFileSync(path.join(pasta, `${lista().length}.${ext}`), buf);
      return lista().length;
    },
    apagar(n) {
      const f = lista().find((x) => x.startsWith(n + '.'));
      if (f) fs.unlinkSync(path.join(pasta, f));
      compactar();
      return lista().length;
    },
  };
}
