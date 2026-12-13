// Publica o ponto de encontro dos amigos na SUA conta Cloudflare (gratis) e grava o endereco no estado.json.
// Os amigos nao precisam rodar isto: o convite (link /amigo/CODIGO) ja leva o endereco.
// Uso: node nuvem/configurar.mjs   (abre o navegador uma vez para entrar na Cloudflare)
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.dirname(aqui);
const rodar = (cmd) => execSync(cmd, { cwd: aqui, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
const toml = path.join(aqui, 'wrangler.toml');

console.log('1/3 Entrando na Cloudflare (abre o navegador)...');
try { rodar('npx --yes wrangler@4 whoami'); } catch {}
if (!/You are logged in|associated with the email/i.test(rodar('npx --yes wrangler@4 whoami'))) execSync('npx --yes wrangler@4 login', { cwd: aqui, stdio: 'inherit' });

let t = fs.readFileSync(toml, 'utf8');
if (t.includes('PREENCHIDO-PELO-CONFIGURAR')) {
  console.log('2/3 Criando o armazenamento (KV)...');
  const saida = rodar('npx --yes wrangler@4 kv namespace create CT');
  const id = /id = "([0-9a-f]{32})"|"id":\s*"([0-9a-f]{32})"/.exec(saida);
  if (!id) throw new Error('Não achei o id do KV na resposta:\n' + saida);
  t = t.replace('PREENCHIDO-PELO-CONFIGURAR', id[1] || id[2]);
  fs.writeFileSync(toml, t);
}
console.log('3/3 Publicando...');
const pub = rodar('npx --yes wrangler@4 deploy');
const url = /https:\/\/[\w.-]+\.workers\.dev/.exec(pub)?.[0];
if (!url) throw new Error('Não achei o endereço publicado:\n' + pub);
const arq = path.join(raiz, 'estado.json'); // privado: nao vai para o GitHub
let c = {};
try { c = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch {}
c.nuvemUrl = url;
fs.writeFileSync(arq, JSON.stringify(c, null, 2));
console.log(`Pronto: ${url} gravado no estado.json. Reabra o Transmitir Tela.`);
