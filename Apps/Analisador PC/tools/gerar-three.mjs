// Empacota o Three.js (o mesmo da Central, ui/node_modules/three) + OrbitControls, GLTFLoader e RoomEnvironment
// num modulo ES minificado em public/vendor/three.js. Nada e baixado. Rodar: node tools/gerar-three.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ui = path.resolve(app, '..', '..', 'ui');
const { rolldown } = createRequire(path.join(ui, 'package.json'))('rolldown');
const versao = JSON.parse(fs.readFileSync(path.join(ui, 'node_modules', 'three', 'package.json'), 'utf8')).version;

const entrada = path.join(app, 'tools', '.three-entrada.mjs');
fs.writeFileSync(entrada, [
  "export * from 'three';",
  "export { OrbitControls } from 'three/addons/controls/OrbitControls.js';",
  "export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';",
  "export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';",
].join('\n'));
try {
  const b = await rolldown({ input: entrada, platform: 'browser', cwd: ui, resolve: { modules: [path.join(ui, 'node_modules')] } });
  const file = path.join(app, 'public', 'vendor', 'three.js');
  await b.write({ file, format: 'esm', minify: true, banner: `// Three.js ${versao} (MIT) + OrbitControls, GLTFLoader, RoomEnvironment. Gerado por tools/gerar-three.mjs. Nao editar.` });
  await b.close();
  console.log('OK:', file, Math.round(fs.statSync(file).size / 1024) + ' KB');
} finally {
  fs.rmSync(entrada, { force: true });
}
