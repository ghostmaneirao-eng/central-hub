// Transmitir Tela — ponto de encontro dos amigos (Cloudflare Worker + KV "CT").
// Guarda so o necessario: perfil (nome, codigo de amigo, hash do segredo), lista de amigos e pedidos,
// e "ao vivo" (link da sala) que expira sozinho em 3 min sem renovar. Nada de video passa por aqui.
//
// Chaves no KV:  p:<id> -> perfil  ·  c:<codigo> -> id  ·  v:<id> -> {link, desde} (TTL 180 s)
// Autenticacao: Authorization: Bearer <id>.<segredo>  (o segredo fica so no PC, no estado.json)

const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AO_VIVO_TTL = 180;
const MAX_AMIGOS = 200;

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
<div class="c">${p ? `<div class="a">${esc(p.nome[0].toUpperCase())}</div><h1>${nome} quer ser seu amigo no Transmitir Tela</h1>
<a class="b" href="${abrir}">Abrir no Transmitir Tela</a><p>Ou, no programa, aba Amigos, cole este link ou o código <code>${codigo}</code>.</p>`
    : '<h1>Convite não encontrado</h1><p>O perfil pode ter sido apagado.</p>'}</div>
<script>${p ? `setTimeout(()=>{location.href=${JSON.stringify(abrir)}},300)` : ''}</script></html>`;
  return new Response(html, { status: p ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

const publico = (p) => ({ id: p.id, nome: p.nome, codigo: p.codigo, cor: p.cor });

export default {
  async fetch(req, env) {
    const kv = env.CT;
    const url = new URL(req.url);
    const r = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (req.method === 'GET' && r === '/') return json({ nome: 'Transmitir Tela · amigos', ok: true });
      const conv = /^\/amigo\/([A-Z0-9]{8})$/.exec(r);
      if (req.method === 'GET' && conv) {
        const id = await kv.get('c:' + conv[1]);
        const p = id && (await lerPerfil(kv, id));
        return paginaConvite(p, url.origin, conv[1]);
      }

      if (req.method === 'POST' && r === '/perfil') {
        const { nome, cor } = await req.json().catch(() => ({}));
        const n = nomeLimpo(nome);
        if (!n) return erro(400, 'Escolha um nome.');
        const id = aleatorio(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
        const segredo = aleatorio(32, 'abcdefghijklmnopqrstuvwxyz0123456789');
        let codigo;
        do codigo = aleatorio(8);
        while (await kv.get('c:' + codigo));
        const p = { id, nome: n, cor: Number.isInteger(cor) ? cor % 360 : 215, codigo, segredo: await hash(segredo), amigos: [], pedidos: [], enviados: [], criado: Date.now() };
        await salvar(kv, p);
        await kv.put('c:' + codigo, id);
        return json({ ...publico(p), token: `${id}.${segredo}` });
      }

      const eu = await autenticar(req, kv);
      if (!eu) return erro(401, 'Perfil não reconhecido.');

      if (req.method === 'GET' && r === '/eu') {
        const amigos = await Promise.all(eu.amigos.map(async (id) => {
          const a = await lerPerfil(kv, id);
          if (!a) return null;
          const v = await kv.get('v:' + id, 'json');
          return { ...publico(a), aoVivo: v ? { link: v.link, desde: v.desde, titulo: v.titulo || '' } : null };
        }));
        const pedidos = (await Promise.all(eu.pedidos.map((id) => lerPerfil(kv, id)))).filter(Boolean).map(publico);
        const enviados = (await Promise.all(eu.enviados.map((id) => lerPerfil(kv, id)))).filter(Boolean).map(publico);
        return json({ eu: publico(eu), amigos: amigos.filter(Boolean), pedidos, enviados });
      }

      if (req.method === 'PATCH' && r === '/eu') {
        const { nome, cor } = await req.json().catch(() => ({}));
        if (nome !== undefined) {
          const n = nomeLimpo(nome);
          if (!n) return erro(400, 'Escolha um nome.');
          eu.nome = n;
        }
        if (Number.isInteger(cor)) eu.cor = ((cor % 360) + 360) % 360;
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
        if (!outro) return erro(404, 'Nenhum perfil com esse código.');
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

      const m = /^\/amigos\/([a-z0-9]{16})(\/aceitar|\/recusar)?$/.exec(r);
      if (m) {
        const outro = await lerPerfil(kv, m[1]);
        if (!outro) return erro(404, 'Perfil não existe mais.');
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
          await kv.delete('v:' + eu.id);
          return json({ ok: true });
        }
        if (req.method === 'PUT') {
          const { link, titulo } = await req.json().catch(() => ({}));
          if (!linkValido(link)) return erro(400, 'Link inválido.');
          const antes = await kv.get('v:' + eu.id, 'json');
          await kv.put('v:' + eu.id, JSON.stringify({ link, titulo: nomeLimpo(titulo), desde: antes?.desde || Date.now() }), { expirationTtl: AO_VIVO_TTL });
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
        await Promise.all([kv.delete('p:' + eu.id), kv.delete('c:' + eu.codigo), kv.delete('v:' + eu.id)]);
        return json({ ok: true });
      }

      return erro(404, 'Rota inexistente.');
    } catch (e) {
      return erro(500, 'Erro interno.');
    }
  },
};
