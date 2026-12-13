// Transmitir Tela — ponto de encontro dos amigos (Cloudflare Worker + KV "CT").
// Guarda so o necessario: perfil (nome, codigo de amigo, hash do segredo), lista de amigos e pedidos,
// e "ao vivo" (link da sala) que expira sozinho em 3 min sem renovar. Nada de video passa por aqui.
//
// Chaves no KV:  p:<id> -> perfil  ·  c:<codigo> -> id  ·  v:<id> -> {link, desde} (TTL 180 s)
// Autenticacao: Authorization: Bearer <id>.<segredo>  (o segredo fica so no PC, no estado.json)

const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AO_VIVO_TTL = 180;
const MAX_AMIGOS = 200;
const CODIGO_MS = 10 * 60_000; // o codigo de amigo se renova sozinho a cada 10 min (o antigo para de valer)
const IMG = { avatar: 1_000_000, banner: 3_000_000 }; // bytes maximos (GIF animado incluido)

/** Tipo real da imagem pelos primeiros bytes (nao confia no Content-Type). */
export function tipoImagem(b) {
  const u = new Uint8Array(b.slice(0, 12));
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return 'image/png';
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return 'image/jpeg';
  if (u[0] === 0x47 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x38) return 'image/gif';
  if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50) return 'image/webp';
  return '';
}

async function novoCodigo(kv, p) {
  if (p.codigo) await kv.delete('c:' + p.codigo);
  let codigo;
  do codigo = aleatorio(8);
  while (await kv.get('c:' + codigo));
  p.codigo = codigo;
  p.codigoEm = Date.now();
  await kv.put('c:' + codigo, p.id, { expirationTtl: Math.ceil((CODIGO_MS * 2) / 1000) });
}
/** Gira o codigo se passou do tempo. Devolve true se mudou (precisa salvar). */
const codigoValido = (p, c) => !!p && p.codigo === c && Date.now() - (p.codigoEm || 0) < CODIGO_MS;
async function garantirCodigo(kv, p) {
  if (p.codigo && Date.now() - (p.codigoEm || 0) < CODIGO_MS) return false;
  await novoCodigo(kv, p);
  return true;
}

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const erro = (status, msg) => json({ error: msg }, status);

function aleatorio(n, alfa = ALFA) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => alfa[x % alfa.length]).join('');
}
async function hash(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const nomeLimpo = (n) => String(n ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 32);
const linkValido = (l) => typeof l === 'string' && l.length < 300 && /^https:\/\/[\w.-]+(:\d+)?\/[A-Z0-9]{4,12}$/.test(l);

export async function lerPerfil(kv, id) {
  const p = await kv.get('p:' + id, 'json');
  return p || null;
}
const salvar = (kv, p) => kv.put('p:' + p.id, JSON.stringify(p));

async function autenticar(req, kv) {
  const m = /^Bearer ([A-Za-z0-9]+)\.([A-Za-z0-9]+)$/.exec(req.headers.get('Authorization') || '');
  if (!m) return null;
  const p = await lerPerfil(kv, m[1]);
  if (!p || p.segredo !== (await hash(m[2]))) return null;
  return p;
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function paginaConvite(p, origem, codigo) {
  const nome = p ? esc(p.nome) : '';
  const abrir = `transmitirtela://amigo?n=${encodeURIComponent(origem)}&c=${codigo}`;
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p ? 'Convite de ' + nome : 'Convite'} · Transmitir Tela</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c0f;color:#ecedf1;font:14px/1.5 system-ui,sans-serif}
.c{max-width:400px;padding:32px;border-radius:20px;background:#14161b;border:1px solid #272b34;display:grid;gap:16px;text-align:center}
.a{width:64px;height:64px;border-radius:999px;margin:0 auto;display:grid;place-items:center;font:700 28px system-ui;background:hsl(${p ? p.cor : 215} 70% 45%)}
h1{font-size:20px;margin:0}a.b{display:block;padding:12px;border-radius:10px;background:#2f6feb;color:#fff;font-weight:600;text-decoration:none}
code{font:600 16px ui-monospace,monospace;letter-spacing:.1em}p{margin:0;color:#9a9fab}</style>
<div class="c">${p ? `<div class="a">${p.img?.avatar ? `<img src="${origem}/img/${p.id}/avatar?v=${p.img.avatar}" alt="" style="width:100%;height:100%;border-radius:999px;object-fit:cover">` : esc(p.nome[0].toUpperCase())}</div><h1>${nome} quer ser seu amigo no Transmitir Tela</h1>
<a class="b" href="${abrir}">Abrir no Transmitir Tela</a><p>Ou, no programa, aba Amigos, cole este link ou o código <code>${codigo}</code>.</p>`
    : '<h1>Convite vencido</h1><p>O código de amigo muda sozinho a cada 10 minutos. Peça um convite novo.</p>'}</div>
<script>${p ? `setTimeout(()=>{location.href=${JSON.stringify(abrir)}},300)` : ''}</script></html>`;
  return new Response(html, { status: p ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

const publico = (p) => ({ id: p.id, nome: p.nome, cor: p.cor, avatar: p.img?.avatar || 0, banner: p.img?.banner || 0, recado: p.recado || '' });

// ---------- limite de uso (protege a cota gratis da Cloudflare) ----------
// Contagem em memoria do isolate: sem gravar no KV (gravar tambem gasta cota). Melhor esforco, mas barra abuso.
const contas = new Map();
export function passouLimite(chave, max, janelaMs, agora = Date.now()) {
  const c = contas.get(chave);
  if (!c || agora - c.desde > janelaMs) {
    contas.set(chave, { desde: agora, n: 1 });
    if (contas.size > 5000) for (const [k, v] of contas) if (agora - v.desde > janelaMs) contas.delete(k);
    return false;
  }
  return ++c.n > max;
}

// ---------- bilhete "sou seu amigo" (transmissao so para amigos) ----------
async function chaveBilhete(kv) {
  let s = await kv.get('cfg:segredo');
  if (!s) {
    s = aleatorio(48, 'abcdefghijklmnopqrstuvwxyz0123456789');
    await kv.put('cfg:segredo', s);
  }
  return crypto.subtle.importKey('raw', new TextEncoder().encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function emitirBilhete(kv, de, para) {
  const corpo = b64u(new TextEncoder().encode(JSON.stringify({ de, para, exp: Date.now() + 10 * 60_000 })));
  const ass = b64u(await crypto.subtle.sign('HMAC', await chaveBilhete(kv), new TextEncoder().encode(corpo)));
  return `${corpo}.${ass}`;
}
async function lerBilhete(kv, t) {
  const [corpo, ass] = String(t || '').split('.');
  if (!corpo || !ass) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await chaveBilhete(kv), deB64u(ass), new TextEncoder().encode(corpo));
    if (!ok) return null;
    const d = JSON.parse(new TextDecoder().decode(deB64u(corpo)));
    return d.exp > Date.now() ? d : null;
  } catch {
    return null;
  }
}

const STATUS = ['online', 'ausente', 'ocupado', 'invisivel'];
const VISTO_MS = 6 * 60_000;
/** Presenca vista pelos amigos: invisivel = fora; sem sinal por 6 min = fora. */
const presenca = (p) => (p.status === 'invisivel' || Date.now() - (p.visto || 0) > VISTO_MS ? 'fora' : p.status || 'online');

export default {
  async fetch(req, env) {
    const kv = env.CT;
    const url = new URL(req.url);
    const r = url.pathname.replace(/\/+$/, '') || '/';
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    try {
      if (passouLimite('ip:' + ip, 240, 60_000)) return erro(429, 'Muitos pedidos. Espere um minuto.');
      if (req.method === 'GET' && r === '/') return json({ nome: 'Transmitir Tela · amigos', ok: true });
      const img = /^\/img\/([a-z0-9]{16})\/(avatar|banner)$/.exec(r);
      if (req.method === 'GET' && img) {
        const { value, metadata } = await kv.getWithMetadata(`i:${img[1]}:${img[2]}`, 'arrayBuffer');
        if (!value) return erro(404, 'Sem imagem.');
        return new Response(value, { headers: { 'Content-Type': metadata?.tipo || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400, immutable', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } });
      }
      const conv = /^\/amigo\/([A-Z0-9]{8})$/.exec(r);
      if (req.method === 'GET' && conv) {
        const id = await kv.get('c:' + conv[1]);
        const p = id && (await lerPerfil(kv, id));
        return paginaConvite(codigoValido(p, conv[1]) ? p : null, url.origin, conv[1]);
      }

      if (req.method === 'POST' && r === '/perfil') {
        if (ip !== 'local' && passouLimite('novo:' + ip, 5, 3_600_000)) return erro(429, 'Perfis demais criados daqui. Tente mais tarde.');
        const { nome, cor } = await req.json().catch(() => ({}));
        const n = nomeLimpo(nome);
        if (!n) return erro(400, 'Escolha um nome.');
        const id = aleatorio(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
        const segredo = aleatorio(32, 'abcdefghijklmnopqrstuvwxyz0123456789');
        const p = { id, nome: n, cor: Number.isInteger(cor) ? cor % 360 : 215, segredo: await hash(segredo), amigos: [], pedidos: [], enviados: [], img: {}, criado: Date.now() };
        await novoCodigo(kv, p);
        await salvar(kv, p);
        return json({ ...publico(p), codigo: p.codigo, token: `${id}.${segredo}` });
      }

      if (req.method === 'POST' && r === '/bilhete/conferir') {
        // o PC de quem transmite confere quem esta pedindo para entrar
        const { bilhete } = await req.json().catch(() => ({}));
        const d = await lerBilhete(kv, bilhete);
        if (!d) return erro(404, 'Bilhete inválido ou vencido.');
        const de = await lerPerfil(kv, d.de);
        const para = await lerPerfil(kv, d.para);
        if (!de || !para || !para.amigos.includes(de.id)) return erro(403, 'Não são amigos.');
        return json({ de: publico(de), para: d.para });
      }

      const eu = await autenticar(req, kv);
      if (!eu) return erro(401, 'Perfil não reconhecido.');
      if (passouLimite('eu:' + eu.id, 120, 60_000)) return erro(429, 'Muitos pedidos. Espere um minuto.');

      if (req.method === 'GET' && r === '/eu') {
        let mudou = await garantirCodigo(kv, eu);
        if (Date.now() - (eu.visto || 0) > 4 * 60_000) {
          eu.visto = Date.now(); // presenca: grava no maximo a cada 4 min (economiza escrita no KV)
          mudou = true;
        }
        const avisos = eu.avisos || [];
        if (avisos.length) {
          eu.avisos = [];
          mudou = true;
        }
        if (mudou) await salvar(kv, eu);
        const amigos = await Promise.all(eu.amigos.map(async (id) => {
          const a = await lerPerfil(kv, id);
          if (!a) return null;
          const v = await kv.get('v:' + id, 'json');
          return {
            ...publico(a),
            presenca: presenca(a),
            agenda: a.agenda && a.agenda.quando > Date.now() - 3_600_000 ? a.agenda : null,
            ultima: (a.historico || []).at(-1) || null,
            aoVivo: v ? { link: v.link, desde: v.desde, titulo: v.titulo || '', miniatura: v.miniatura || '' } : null,
          };
        }));
        const bloqueados = (await Promise.all((eu.bloqueados || []).map((id) => lerPerfil(kv, id)))).filter(Boolean).map(publico);
        const pedidos = (await Promise.all(eu.pedidos.map((id) => lerPerfil(kv, id)))).filter(Boolean).map(publico);
        const enviados = (await Promise.all(eu.enviados.map((id) => lerPerfil(kv, id)))).filter(Boolean).map(publico);
        return json({ eu: { ...publico(eu), codigo: eu.codigo, codigoAte: (eu.codigoEm || 0) + CODIGO_MS, status: eu.status || 'online', agenda: eu.agenda || null, historico: eu.historico || [] }, amigos: amigos.filter(Boolean), pedidos, enviados, bloqueados, avisos });
      }

      if (req.method === 'PATCH' && r === '/eu') {
        const { nome, cor, recado, status, agenda } = await req.json().catch(() => ({}));
        if (status !== undefined) {
          if (!STATUS.includes(status)) return erro(400, 'Status inválido.');
          eu.status = status;
          eu.visto = Date.now();
        }
        if (agenda === null) eu.agenda = null;
        else if (agenda) {
          const quando = Number(agenda.quando);
          if (!Number.isFinite(quando) || quando < Date.now() - 60_000 || quando > Date.now() + 30 * 864e5) return erro(400, 'Data inválida (até 30 dias).');
          eu.agenda = { quando, titulo: nomeLimpo(agenda.titulo).slice(0, 60) };
        }
        if (nome !== undefined) {
          const n = nomeLimpo(nome);
          if (!n) return erro(400, 'Escolha um nome.');
          eu.nome = n;
        }
        if (Number.isInteger(cor)) eu.cor = ((cor % 360) + 360) % 360;
        if (recado !== undefined) eu.recado = nomeLimpo(recado).slice(0, 80);
        await salvar(kv, eu);
        return json({ eu: publico(eu) });
      }

      if (req.method === 'POST' && r === '/eu/codigo') {
        await novoCodigo(kv, eu);
        await salvar(kv, eu);
        return json({ codigo: eu.codigo, codigoAte: eu.codigoEm + CODIGO_MS });
      }

      const im = /^\/eu\/(avatar|banner)$/.exec(r);
      if (im && req.method === 'PUT') {
        const dados = await req.arrayBuffer();
        if (dados.byteLength > IMG[im[1]]) return erro(413, `Imagem grande demais (máximo ${IMG[im[1]] / 1_000_000} MB).`);
        const tipo = tipoImagem(dados);
        if (!tipo) return erro(415, 'Use PNG, JPG, GIF ou WebP.');
        await kv.put(`i:${eu.id}:${im[1]}`, dados, { metadata: { tipo } });
        eu.img = { ...(eu.img || {}), [im[1]]: Date.now() };
        await salvar(kv, eu);
        return json({ eu: publico(eu) });
      }
      if (im && req.method === 'DELETE') {
        await kv.delete(`i:${eu.id}:${im[1]}`);
        eu.img = { ...(eu.img || {}) };
        delete eu.img[im[1]];
        await salvar(kv, eu);
        return json({ eu: publico(eu) });
      }

      if (req.method === 'POST' && r === '/amigos') {
        const { codigo } = await req.json().catch(() => ({}));
        const c = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const id = c && (await kv.get('c:' + c));
        if (!id) return erro(404, 'Nenhum perfil com esse código.');
        if (id === eu.id) return erro(400, 'Esse é o seu próprio código.');
        if (eu.amigos.includes(id)) return erro(409, 'Vocês já são amigos.');
        if (eu.amigos.length >= MAX_AMIGOS) return erro(400, 'Limite de amigos atingido.');
        const outro = await lerPerfil(kv, id);
        if (!codigoValido(outro, c)) return erro(404, 'Esse código já venceu: ele muda a cada 10 minutos. Peça o código atual.');
        if ((outro.bloqueados || []).includes(eu.id)) return erro(404, 'Esse código já venceu: ele muda a cada 10 minutos. Peça o código atual.'); // nao revela o bloqueio
        if ((eu.bloqueados || []).includes(outro.id)) return erro(409, 'Você bloqueou essa pessoa. Desbloqueie antes.');
        if (eu.pedidos.includes(id)) {
          // a outra pessoa ja tinha pedido: vira amizade direto
          eu.pedidos = eu.pedidos.filter((x) => x !== id);
          outro.enviados = outro.enviados.filter((x) => x !== eu.id);
          eu.amigos.push(id);
          outro.amigos.push(eu.id);
          await Promise.all([salvar(kv, eu), salvar(kv, outro)]);
          return json({ ok: true, amigo: publico(outro), aceito: true });
        }
        if (!outro.pedidos.includes(eu.id)) outro.pedidos.push(eu.id);
        if (!eu.enviados.includes(id)) eu.enviados.push(id);
        await Promise.all([salvar(kv, eu), salvar(kv, outro)]);
        return json({ ok: true, amigo: publico(outro), aceito: false });
      }

      const m = /^\/amigos\/([a-z0-9]{16})(\/aceitar|\/recusar|\/bloquear|\/desbloquear|\/chamar|\/bilhete)?$/.exec(r);
      if (m) {
        const outro = await lerPerfil(kv, m[1]);
        if (!outro) return erro(404, 'Perfil não existe mais.');
        if (req.method === 'POST' && m[2] === '/bilhete') {
          if (!eu.amigos.includes(outro.id)) return erro(403, 'Vocês não são amigos.');
          return json({ bilhete: await emitirBilhete(kv, eu.id, outro.id) });
        }
        if (req.method === 'POST' && m[2] === '/chamar') {
          // "vem assistir": cai nos avisos do amigo (no maximo 1 por minuto para a mesma pessoa)
          if (!eu.amigos.includes(outro.id)) return erro(403, 'Vocês não são amigos.');
          if (passouLimite(`chamar:${eu.id}:${outro.id}`, 1, 60_000)) return erro(429, 'Você já chamou essa pessoa agora há pouco.');
          const v = await kv.get('v:' + eu.id, 'json');
          outro.avisos = [...(outro.avisos || []).slice(-19), { tipo: 'chamado', de: publico(eu), link: v?.link || '', em: Date.now() }];
          await salvar(kv, outro);
          return json({ ok: true });
        }
        if (req.method === 'POST' && m[2] === '/bloquear') {
          for (const k of ['pedidos', 'enviados', 'amigos']) eu[k] = eu[k].filter((x) => x !== outro.id);
          for (const k of ['pedidos', 'enviados', 'amigos']) outro[k] = outro[k].filter((x) => x !== eu.id);
          eu.bloqueados = [...new Set([...(eu.bloqueados || []), outro.id])];
          await Promise.all([salvar(kv, eu), salvar(kv, outro)]);
          return json({ ok: true });
        }
        if (req.method === 'POST' && m[2] === '/desbloquear') {
          eu.bloqueados = (eu.bloqueados || []).filter((x) => x !== outro.id);
          await salvar(kv, eu);
          return json({ ok: true });
        }
        if (req.method === 'POST' && m[2] === '/aceitar') {
          if (!eu.pedidos.includes(outro.id)) return erro(404, 'Pedido não encontrado.');
          eu.pedidos = eu.pedidos.filter((x) => x !== outro.id);
          outro.enviados = outro.enviados.filter((x) => x !== eu.id);
          if (!eu.amigos.includes(outro.id)) eu.amigos.push(outro.id);
          if (!outro.amigos.includes(eu.id)) outro.amigos.push(eu.id);
        } else if ((req.method === 'POST' && m[2] === '/recusar') || (req.method === 'DELETE' && !m[2])) {
          // recusar pedido, cancelar enviado ou desfazer amizade: some dos dois lados
          for (const k of ['pedidos', 'enviados', 'amigos']) eu[k] = eu[k].filter((x) => x !== outro.id);
          for (const k of ['pedidos', 'enviados', 'amigos']) outro[k] = outro[k].filter((x) => x !== eu.id);
        } else return erro(405, 'Método inválido.');
        await Promise.all([salvar(kv, eu), salvar(kv, outro)]);
        return json({ ok: true });
      }

      if (r === '/aovivo') {
        if (req.method === 'DELETE') {
          const v = await kv.get('v:' + eu.id, 'json');
          await kv.delete('v:' + eu.id);
          if (v) {
            eu.historico = [...(eu.historico || []).slice(-19), { desde: v.desde, ate: Date.now(), titulo: v.titulo || '' }];
            if (eu.agenda && eu.agenda.quando < Date.now() + 3_600_000) eu.agenda = null; // a transmissao marcada aconteceu
            await salvar(kv, eu);
          }
          return json({ ok: true });
        }
        if (req.method === 'PUT') {
          const { link, titulo, miniatura } = await req.json().catch(() => ({}));
          if (!linkValido(link)) return erro(400, 'Link inválido.');
          const mini = typeof miniatura === 'string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(miniatura) && miniatura.length < 60_000 ? miniatura : '';
          const antes = await kv.get('v:' + eu.id, 'json');
          await kv.put('v:' + eu.id, JSON.stringify({ link, titulo: nomeLimpo(titulo).slice(0, 60), miniatura: mini, desde: antes?.desde || Date.now() }), { expirationTtl: AO_VIVO_TTL });
          return json({ ok: true });
        }
      }

      if (req.method === 'DELETE' && r === '/eu') {
        for (const id of [...eu.amigos, ...eu.pedidos, ...eu.enviados]) {
          const o = await lerPerfil(kv, id);
          if (!o) continue;
          for (const k of ['pedidos', 'enviados', 'amigos']) o[k] = o[k].filter((x) => x !== eu.id);
          await salvar(kv, o);
        }
        await Promise.all([kv.delete('p:' + eu.id), kv.delete('c:' + eu.codigo), kv.delete('v:' + eu.id), kv.delete(`i:${eu.id}:avatar`), kv.delete(`i:${eu.id}:banner`)]);
        return json({ ok: true });
      }

      return erro(404, 'Rota inexistente.');
    } catch (e) {
      return erro(500, 'Erro interno.');
    }
  },
};
