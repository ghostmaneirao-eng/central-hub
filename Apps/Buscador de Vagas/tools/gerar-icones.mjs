// Gera public/icones.js com os icones que o curriculo usa, tirados de bibliotecas livres:
//  - Lucide (lucide-static, licenca ISC): icones de linha (contato, secoes, interesses)
//  - Simple Icons (simple-icons, CC0): marcas (Behance, Instagram, YouTube...)
// LinkedIn nao existe em nenhuma das duas (removido por marca): desenho proprio simples ("in" num quadrado).
// Uso: npm i --no-save lucide-static simple-icons  (numa pasta qualquer) e
//      node tools/gerar-icones.mjs <pasta com node_modules>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.argv[2];
if (!base) throw new Error('Informe a pasta que tem node_modules/lucide-static e node_modules/simple-icons');
const destino = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icones.js');

const LINHA = 'mail phone map-pin globe link calendar briefcase graduation-cap languages sparkles user award star heart headphones gamepad-2 camera film music plane book-open palette pen-tool coffee bike dumbbell chef-hat code mountain popcorn puzzle clapperboard brush monitor mic video layers wand-sparkles cake send message-circle car dog cat trophy lightbulb'.split(' ');
const MARCAS = 'behance instagram youtube vimeo github whatsapp dribbble artstation tiktok x'.split(' ');

const linha = {};
for (const n of LINHA) {
  const svg = fs.readFileSync(path.join(base, 'node_modules', 'lucide-static', 'icons', `${n}.svg`), 'utf8');
  linha[n] = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
const marca = {};
for (const n of MARCAS) {
  const svg = fs.readFileSync(path.join(base, 'node_modules', 'simple-icons', 'icons', `${n}.svg`), 'utf8');
  marca[n] = svg.match(/<path d="([^"]+)"/)[1];
}
marca.linkedin = 'M3 3h18v18H3z M7 10v7 M7 7v.01 M11 17v-4a2 2 0 0 1 4 0v4 M11 10v7';

const cab = `// Gerado por tools/gerar-icones.mjs. Nao editar.
// Icones de linha: Lucide (https://lucide.dev), licenca ISC. Marcas: Simple Icons (https://simpleicons.org), CC0.
// LinkedIn: desenho proprio (nenhuma das duas bibliotecas traz a marca).
`;
fs.writeFileSync(
  destino,
  `${cab}export const LINHA = ${JSON.stringify(linha, null, 1)};\nexport const MARCA = ${JSON.stringify(marca, null, 1)};\n// linkedin e desenhado em linha, as outras marcas sao preenchidas\nexport const MARCA_EM_LINHA = ['linkedin'];\n`,
);
console.log('OK:', destino, Object.keys(linha).length, 'de linha,', Object.keys(marca).length, 'marcas');
