// Empacota o motor dos Fios da Central (ui/src/efeitos/fios-vanilla.ts) num modulo ES sem React para as paginas
// proprias dos apps. Usa o rolldown que ja vem com o Vite 8 (sem instalar nada).
// Tambem gera o cursor-central.js (mira + faiscas). Rodar depois de mexer em fiosMotor.ts, fios.glsl.ts ou miraMotor.ts:  node ferramentas/gerar-fios-apps.mjs
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const proj = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ui = path.join(proj, 'ui');
const { rolldown } = createRequire(path.join(ui, 'package.json'))('rolldown');
const entrada = path.join(ui, 'src', 'efeitos', 'fios-vanilla.ts');

// Destinos = toda copia que ja existe em Apps/<app>/{public,panel}/: um app novo entra so de ter o arquivo.
// Para incluir um app pela primeira vez, copie o arquivo para a pasta dele e rode de novo.
const copiasExistentes = (nome) =>
  readdirSync(path.join(proj, 'Apps'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => ['public', 'panel'].map((sub) => path.join(proj, 'Apps', d.name, sub, nome)))
    .filter((f) => existsSync(f));

const destinos = copiasExistentes('fios.js');

const b = await rolldown({ input: entrada, platform: 'browser' });
for (const file of destinos) {
  await b.write({ file, format: 'esm', minify: true, banner: '// Gerado de ui/src/efeitos/fios-vanilla.ts (ferramentas/gerar-fios-apps.mjs). Nao editar.' });
  console.log('OK:', file);
}
await b.close();

// Cursor da Central (mira + faiscas) em script classico (IIFE): o Tauri injeta em todos os frames e as paginas
// dos apps incluem com <script src>. Fonte: ui/src/efeitos/cursor-vanilla.ts (motor em miraMotor.ts).
const cursor = await rolldown({ input: path.join(ui, 'src', 'efeitos', 'cursor-vanilla.ts'), platform: 'browser' });
const destinosCursor = [path.join(proj, 'src-tauri', 'cursor-central.js'), ...copiasExistentes('cursor-central.js')];
for (const file of destinosCursor) {
  await cursor.write({ file, format: 'iife', minify: true, banner: '// Gerado de ui/src/efeitos/cursor-vanilla.ts (ferramentas/gerar-fios-apps.mjs). Nao editar.' });
  console.log('OK:', file);
}
await cursor.close();
