// Aba Servidor do painel: link publico (tunel), dados do servidor e registro ao vivo. Sem estado proprio:
// recebe o /api/status a cada chamada.
const $ = (id) => document.getElementById(id);
const alternar = (btn, v) => btn.setAttribute('aria-checked', String(v));

export function desenharTunel(status) {
  const t = status?.tunnel || { status: 'off' };
  const nomes = { off: 'Desligado', starting: 'Criando…', on: 'Ativo', error: 'Erro', missing: 'cloudflared não instalado', installing: 'Instalando…' };
  $('tunel-estado').textContent = nomes[t.status] || t.status;
  $('tunel-url').textContent = t.url || '–';
  alternar($('tunel'), ['on', 'starting', 'installing'].includes(t.status) || (t.status === 'error' && status?.tunnelWanted));
  $('tunel-erro').textContent = t.error || '';
  $('tunel-erro').classList.toggle('hidden', !t.error);
  $('instalar-tunel').classList.toggle('hidden', t.status !== 'missing');
}

export function desenharServidor(s) {
  if (!s) return;
  const dl = $('servidor-info');
  dl.replaceChildren();
  const h = Math.floor(s.uptimeS / 3600);
  const m = Math.floor((s.uptimeS % 3600) / 60);
  const linhas = [
    ['Versão', s.version],
    ['No ar há', h ? `${h} h ${m} min` : `${m} min`],
    ['Salas', String(s.salas)],
    ['Assistindo', String(s.espectadores)],
    ['Na sua rede', s.lan.join('  ') || '–'],
    ['Captura pela placa', s.native.status === 'ok' ? `pronta (${s.native.encoder})` : s.native.error || s.native.status],
    ['Teto de envio', s.limits.uploadKbps ? `${(s.limits.uploadKbps / 1000).toFixed(0)} Mbps divididos` : 'sem teto'],
  ];
  for (const [k, v] of linhas) dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
}

export function linhaRegistro(e) {
  const ul = $('registro');
  const li = document.createElement('li');
  const t = document.createElement('time');
  t.textContent = new Date(e.t).toLocaleTimeString();
  const msg = document.createElement('span');
  msg.className = e.nivel;
  msg.textContent = e.msg;
  li.append(t, msg);
  ul.append(li);
  while (ul.children.length > 300) ul.firstChild.remove();
  if (ul.scrollHeight - ul.scrollTop - ul.clientHeight < 60) ul.scrollTop = ul.scrollHeight;
}
