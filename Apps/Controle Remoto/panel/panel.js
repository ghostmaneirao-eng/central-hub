'use strict';
const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const api = {
  get: u => fetch(u, { cache: 'no-store' }).then(r => r.json()),
  post: (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then(r => r.json()),
};

let S = null, shownCode = null, netIdx = 0, svgs = {}, urls = {}, lastPairedAt = 0, toastT, seenDevs = new Map(), alive = true;
let renewing = false;

function toast(t, ms = 2200) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); }
const fmt = s => { s = Math.max(0, Math.ceil(s)); return `em ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

// ---------- QR: troca com transição quando o código renova ----------
async function showQr(animate) {
  const net = S.nets[Math.min(netIdx, S.nets.length - 1)];
  const svg = svgs[net.address]; if (!svg) return;
  const box = $('#qr');
  box.classList.remove('dead');
  // QR surgindo em onda (qr-onda.js); sem o modulo, troca com o fade antigo
  if (window.mostrarQrEmOnda) return window.mostrarQrEmOnda(box, svg, { cor: '#0b0e16' });
  if (animate) { box.classList.add('swap'); await wait(220); }
  box.innerHTML = svg;
  if (animate) { void box.offsetWidth; box.classList.remove('swap'); }
}
function renderNets() {
  const box = $('#nets');
  if (S.nets.length < 2) { box.hidden = true; return; }
  if (box.dataset.n === String(S.nets.length)) return;
  box.dataset.n = S.nets.length; box.hidden = false;
  box.querySelectorAll('button').forEach(b => b.remove());
  S.nets.forEach((n, i) => {
    const b = document.createElement('button'); b.textContent = i ? n.name : n.name + ' ✓'; b.title = n.address;
    b.onclick = () => { netIdx = i; markNet(); showQr(true); };
    box.append(b);
  });
  markNet();
}
function markNet() {
  const bs = [...$('#nets').querySelectorAll('button')], pill = $('#netPill');
  bs.forEach((b, i) => b.classList.toggle('on', i === netIdx));
  const b = bs[netIdx]; if (b) { pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px'; }
}

// ---------- aparelhos ----------
function renderDevices() {
  const list = $('#devs'), ids = new Set(S.devices.map(d => d.id));
  $('#devCount').textContent = S.devices.length; $('#empty').hidden = S.devices.length > 0;
  for (const el of [...list.children]) if (!ids.has(el.dataset.id) && !el.classList.contains('out')) { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
  for (const d of S.devices) {
    let el = list.querySelector(`[data-id="${d.id}"]`);
    if (!el) {
      el = document.createElement('li'); el.className = 'dev'; el.dataset.id = d.id;
      el.innerHTML = '<span class="ico"></span><b></b><small></small><button class="x" type="button" title="Remover este aparelho" aria-label="Remover"><svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>';
      const x = el.querySelector('.x'); let armT;
      x.onclick = async () => {
        if (!x.classList.contains('arm')) { x.classList.add('arm'); x.textContent = 'Remover?'; x.style.padding = '0 8px'; armT = setTimeout(() => { x.classList.remove('arm'); x.innerHTML = '<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'; x.style.cssText = ''; }, 2600); return; }
        clearTimeout(armT); await api.post('/api/revoke', { id: d.id }); toast(`${d.name} removido`); poll();
      };
      list.prepend(el);
    }
    el.classList.toggle('on', d.online);
    el.querySelector('b').textContent = d.name;
    el.querySelector('small').textContent = d.online ? '' : ago(d.lastSeen);
  }
}

// ---------- status geral ----------
function renderChip() {
  const chip = $('#chip'), t = $('#chipText');
  chip.classList.toggle('on', S.online > 0 && !S.paused); chip.classList.toggle('paused', S.paused);
  const names = S.devices.filter(d => d.online).map(d => d.name);
  t.textContent = S.paused ? 'controle pausado' : S.online ? (names.length === 1 ? `${names[0]} conectado` : `${S.online} celulares conectados`) : 'aguardando celular';
}

async function celebrate(name) {
  const d = $('#done'); $('#doneName').textContent = `${name} pareado!`; d.classList.add('show');
  try { navigator.vibrate && navigator.vibrate(30); } catch {}
  await wait(1800); d.classList.remove('show');
}

function tickRing() {
  if (!S) return;
  const total = S.ttl - S.grace, left = (S.exp - S.grace - (Date.now() + S.skew)) , frac = Math.max(0, Math.min(1, left / total));
  const arc = $('#arc'); arc.style.strokeDashoffset = String(100 * (1 - frac)); arc.classList.toggle('low', left < 15000);
  $('#count').textContent = left > 0 ? fmt(left / 1000) : 'agora';
}

async function poll() {
  if (!alive) return;
  let st;
  try { st = await api.get('/api/status?have=' + encodeURIComponent(shownCode || '')); }
  catch { $('#qr').classList.add('dead'); $('#chipText').textContent = 'programa parado'; $('#chip').classList.remove('on'); return; }
  const changed = st.code !== shownCode;
  S = st; S.skew = st.now - Date.now();
  for (const n of st.nets) { if (n.svg) svgs[n.address] = n.svg; urls[n.address] = n.url; }
  if (changed) { const first = shownCode === null; shownCode = st.code; renderNets(); await showQr(!first); }
  renderNets(); renderDevices(); renderChip();
  $('#pause').setAttribute('aria-checked', String(st.paused));
  if (st.lastPaired && st.lastPaired.at > lastPairedAt) { const fresh = lastPairedAt !== 0 || Date.now() + S.skew - st.lastPaired.at < 6000; lastPairedAt = st.lastPaired.at; if (fresh) celebrate(st.lastPaired.name); }
  else if (!lastPairedAt && st.lastPaired) lastPairedAt = st.lastPaired.at;
}

$('#renew').onclick = async e => {
  if (renewing) return; renewing = true; const b = e.currentTarget; b.classList.add('spin');
  await api.post('/api/renew'); await poll(); toast('Novo QR'); setTimeout(() => { b.classList.remove('spin'); renewing = false; }, 450);
};
$('#copy').onclick = async () => {
  const net = S && S.nets[Math.min(netIdx, S.nets.length - 1)]; if (!net) return;
  try { await navigator.clipboard.writeText(net.url); toast('Link copiado (vale uma vez só)'); }
  catch { toast('Não consegui copiar'); }
  setTimeout(() => { $('#copyText').textContent = 'Copiar link'; }, 1600);
};
$('#pause').onclick = async () => {
  const on = $('#pause').getAttribute('aria-checked') !== 'true';
  $('#pause').setAttribute('aria-checked', String(on)); await api.post('/api/pause', { on }); toast(on ? 'Controle pausado' : 'Controle liberado'); poll();
};
addEventListener('resize', markNet);

(async function loop() { await poll(); tickRing(); setInterval(tickRing, 250); setInterval(poll, 1500); })();
