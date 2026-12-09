'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- ajustes (salvos no celular) ----------
const S = Object.assign({ sens: 1.6, autoEnter: true, contin: false, cap: true, invX: false, invY: false, lang: 'pt-BR' }, (() => { try { return JSON.parse(store.get('S') || '{}'); } catch { return {}; } })());
const saveS = () => store.set('S', JSON.stringify(S));

// ---------- pareamento: o QR vale uma vez, o celular troca por uma chave só dele ----------
const qs = new URLSearchParams(location.search);
const pairCode = qs.get('p'), legacyQr = qs.has('t');
if (pairCode || legacyQr) history.replaceState(null, '', location.pathname);
let key = store.get('key');
store.set('token', '');   // o token único antigo não existe mais

const LOCKS = {
  none: ['📷', 'Pareie com o QR', 'Abra o painel do Controle pelo Celular na Central, no PC, e escaneie o QR com a câmera do celular.'],
  pairing: ['🔗', 'Pareando…', 'Só um instante.'],
  expired: ['⏱', 'Esse QR expirou', 'O QR do PC renova sozinho a cada 90 segundos e só vale uma vez. Escaneie o que está na tela agora.'],
  old: ['♻️', 'QR antigo', 'O controle ficou mais seguro e precisa de um QR novo. Escaneie o que aparece no painel do PC.'],
  revoked: ['🚫', 'Aparelho removido', 'Este celular foi removido no PC. Escaneie o QR de novo para voltar a controlar.'],
  many: ['🛑', 'Tentativas demais', 'Espere uns minutos e escaneie de novo.'],
  offline: ['📡', 'Sem conexão com o PC', 'Confira se o celular está no mesmo Wi-Fi do PC e se o programa está aberto.'],
};
function setLock(name) {
  const box = $('#lock');
  if (!name) { box.classList.remove('on'); return; }
  const [ico, t, p] = LOCKS[name];
  box.querySelector('.lk-ico').textContent = ico; box.querySelector('h2').textContent = t; box.querySelector('p').textContent = p;
  box.dataset.state = name; box.classList.add('on');
}
function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone'; if (/iPad/.test(ua)) return 'iPad';
  const m = /Android[^;]*;\s*([^;)]+)/.exec(ua); return (m && m[1].trim().slice(0, 28)) || (/Android/.test(ua) ? 'Android' : 'Celular');
}
async function pairNow() {
  setLock('pairing');
  try {
    const r = await fetch('/api/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: pairCode, name: deviceName() }) });
    if (r.ok) { key = (await r.json()).key; store.set('key', key); setLock(null); buzz(); toast('Pareado! ✓'); connect(); return; }
    setLock(r.status === 429 ? 'many' : 'expired');
  } catch { setLock('offline'); }
}
async function keyStillValid() { try { const r = await fetch('/api/check?k=' + encodeURIComponent(key || ''), { cache: 'no-store' }); return r.ok; } catch { return true; } }
function dropKey(why) { key = null; store.set('key', ''); setLock(why); }

let ws = null, failStreak = 0, paused = false;
const dot = $('#dot');
function setPaused(on) { if (on) largarArraste(); paused = on; $('#app').classList.toggle('paused', on); if (on) toast('Controle pausado no PC', 2600); }
function connect() {
  if (!key) { setLock(legacyQr ? 'old' : 'none'); $('#modeApp').textContent = 'não pareado'; return; }
  let opened = false;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?k=${encodeURIComponent(key)}`);
  ws.onopen = () => { opened = true; failStreak = 0; dot.classList.add('on'); $('#app').classList.remove('semrede'); setLock(null); $('#modeApp').textContent = 'conectado'; };
  ws.onmessage = e => { try { const m = JSON.parse(e.data); if (m.t === 'ctx') onCtx(m); else if (m.t === 'paused') setPaused(!!m.on); else if (m.t === 'hello') setPaused(!!m.paused); } catch {} };
  ws.onclose = async ev => {
    dot.classList.remove('on');
    largarArraste();
    if (ev.code === 4001) return dropKey('revoked');
    if (!opened && ++failStreak >= 2 && !(await keyStillValid())) return dropKey('revoked');
    $('#modeApp').textContent = 'reconectando…';
    $('#app').classList.add('semrede');
    setTimeout(connect, Math.min(1500 * (1 + failStreak), 6000));
  };
  ws.onerror = () => ws.close();
}
const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch {} };

let toastT;
function toast(t, ms = 1800) {
  const el = $('#toast'); el.textContent = t; el.classList.add('is-open');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-open'), ms);
}
async function keepAwake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); if (!ws || ws.readyState > 1) connect(); } });
addEventListener('pointerdown', keepAwake, { once: true });

// ---------- animações de texto/ícone (transitions.dev) ----------
function swapText(el, text) {
  if (el.textContent === text) return;
  if (reduced) { el.textContent = text; return; }
  el.classList.add('out');
  setTimeout(() => { el.textContent = text; el.classList.remove('out'); el.classList.add('pre'); void el.offsetWidth; el.classList.remove('pre'); }, 150);
}
const iconBox = $('#modeIcon');
function swapIcon(glyph) {
  const next = iconBox.dataset.state === 'a' ? 'b' : 'a';
  iconBox.querySelector(`[data-icon="${next}"]`).textContent = glyph;
  iconBox.dataset.state = next;
}

// ---------- modos (o app muda conforme o que está no PC) ----------
const MODES = {
  desktop: { label: 'Mouse', icon: '🖱' }, browse: { label: 'Navegar', icon: '🌐' }, video: { label: 'Vídeo', icon: '▶' },
  music: { label: 'Música', icon: '♪' }, slides: { label: 'Slides', icon: '▦' }, text: { label: 'Escrever', icon: '⌨' },
};
let detected = 'desktop', forced = null, shown = 'desktop', ctx = {};
const effective = () => forced || detected;

function renderMode(announce) {
  const m = effective();
  const label = MODES[m].label + (forced ? ' · fixo' : '');
  $('#modePill').classList.toggle('forced', !!forced);
  if (m !== shown) {
    $$('.panel').forEach(p => { const on = p.dataset.mode === m; p.dataset.open = String(on); p.inert = !on; p.setAttribute('aria-hidden', String(!on)); });
    swapIcon(MODES[m].icon);
    shown = m;
    if (announce) toast(`Modo ${MODES[m].label}`);
    $('#kbBtn').classList.toggle('sel', m === 'text');
  }
  swapText($('#modeLabel'), label);
  const app = ctx.app ? ctx.app + (ctx.playing && m !== 'text' ? ' · ♪' : '') : 'conectado';
  $('#modeApp').textContent = app;
  $('#autoSub').textContent = 'agora: ' + MODES[detected].label.toLowerCase();
}
function onCtx(m) {
  const was = detected;
  ctx = m; detected = MODES[m.mode] ? m.mode : 'desktop';
  renderMode(!forced && detected !== was);
}
$$('.panel').forEach(p => { p.inert = p.dataset.open !== 'true'; });

// ---------- sheets ----------
const back = $('#back');
let openSheet = null;
function showSheet(id) {
  hideSheet();
  openSheet = $('#sheet-' + id);
  openSheet.dataset.open = 'true'; openSheet.setAttribute('aria-hidden', 'false'); back.classList.add('on');
  if (id === 'set') requestAnimationFrame(() => moveTab(activeTab(), false));
}
function hideSheet() {
  if (!openSheet) return;
  openSheet.dataset.open = 'false'; openSheet.setAttribute('aria-hidden', 'true'); back.classList.remove('on'); openSheet = null;
}
back.addEventListener('click', hideSheet);
$$('.grab').forEach(g => g.addEventListener('click', hideSheet));
$('#moreBtn').addEventListener('click', () => { buzz(); showSheet('more'); });
$('#modePill').addEventListener('click', () => {
  buzz();
  $$('#modeGrid .chip').forEach(c => c.classList.toggle('sel', (c.dataset.m === 'auto' && !forced) || c.dataset.m === forced));
  showSheet('mode');
});
$('#gearBtn').addEventListener('click', () => { buzz(); showSheet('set'); });
$$('#modeGrid .chip').forEach(c => c.addEventListener('click', () => {
  buzz(); forced = c.dataset.m === 'auto' ? null : c.dataset.m; renderMode(false); hideSheet();
  toast(forced ? `Modo ${MODES[forced].label} fixo` : 'Modo automático');
}));

// ---------- teclado: botão alterna o modo Escrever ----------
const live = $('#live');
$('#kbBtn').addEventListener('click', () => {
  buzz();
  if (effective() !== 'text') { forced = 'text'; renderMode(false); setTimeout(() => live.focus(), 60); }
  else if (document.activeElement === live) { live.blur(); if (forced === 'text') { forced = null; renderMode(false); } }
  else live.focus();
});

// ---------- ajustes: toggles, slider, idioma ----------
$$('.sw').forEach(sw => {
  const k = sw.dataset.set; sw.dataset.on = String(!!S[k]); sw.setAttribute('aria-checked', String(!!S[k]));
  sw.addEventListener('click', () => { sw.classList.add('is-init'); S[k] = !S[k]; sw.dataset.on = String(S[k]); sw.setAttribute('aria-checked', String(S[k])); saveS(); buzz(); });
});
const sensEl = $('#sens'); sensEl.value = S.sens;
sensEl.addEventListener('input', () => { S.sens = parseFloat(sensEl.value); saveS(); });

const tabsBar = $('#langTabs'), pill = tabsBar.querySelector('.t-tabs-pill'), tabs = [...tabsBar.querySelectorAll('.t-tab')];
const activeTab = () => tabs.find(t => t.dataset.lang === S.lang) || tabs[0];
function moveTab(tab, animate) {
  tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
  const apply = () => { pill.style.transform = `translateX(${tab.offsetLeft}px)`; pill.style.width = `${tab.offsetWidth}px`; };
  if (animate) return apply();
  const prev = pill.style.transition; pill.style.transition = 'none'; apply(); void pill.offsetWidth; pill.style.transition = prev;
}
tabs.forEach(t => t.addEventListener('click', () => { S.lang = t.dataset.lang; saveS(); moveTab(t, true); buzz(); }));
addEventListener('resize', () => moveTab(activeTab(), false));
requestAnimationFrame(() => moveTab(activeTab(), false));

// ---------- botões de ação ----------
function fire(el) {
  buzz();
  if (el.dataset.action === 'closewin') { if (confirm('Fechar a janela ativa do PC?')) send({ t: 'c', keys: ['alt', 'f4'] }); return; }
  if (el.dataset.key) send({ t: 'k', k: el.dataset.key });
  else if (el.dataset.combo) { const keys = el.dataset.combo.split(','); keys.length === 1 ? send({ t: 'k', k: keys[0] }) : send({ t: 'c', keys }); }
  else if (el.dataset.click) send({ t: 'b', b: el.dataset.click, a: 'c' });
}
$$('[data-key],[data-combo],[data-click],[data-action]').forEach(el => {
  if (el.hasAttribute('data-rep')) {
    let timer = null, iv = null, repeating = false, active = false;
    const stop = () => { clearTimeout(timer); clearInterval(iv); active = false; el.classList.remove('hold'); };
    el.addEventListener('pointerdown', () => {
      active = true; repeating = false;
      timer = setTimeout(() => { repeating = true; el.classList.add('hold'); fire(el); iv = setInterval(() => fire(el), 90); }, 380);
    });
    el.addEventListener('pointerup', () => { const a = active, r = repeating; stop(); if (a && !r) fire(el); });
    el.addEventListener('pointercancel', stop);
    el.addEventListener('pointerleave', stop);
    el.addEventListener('contextmenu', e => e.preventDefault());
  } else el.addEventListener('click', () => fire(el));
});

// ---------- touchpad ----------
const surface = $('#surface'), scrollStrip = $('#scroll'), dragBtn = $('#dragBtn'), hint = $('#hint');
let accX = 0, accY = 0, accSX = 0, accSY = 0, remX = 0, remY = 0, remSX = 0, remSY = 0;
let dragHeld = false, dragToggle = false, air = false;

setInterval(() => {
  if (accX || accY) {
    const x = accX + remX, y = accY + remY, ix = Math.trunc(x), iy = Math.trunc(y);
    remX = x - ix; remY = y - iy; accX = accY = 0;
    if (ix || iy) send({ t: 'm', x: ix, y: iy });
  }
  if (accSX || accSY) {
    const x = accSX + remSX, y = accSY + remSY, ix = Math.trunc(x), iy = Math.trunc(y);
    remSX = x - ix; remSY = y - iy; accSX = accSY = 0;
    if (ix || iy) send({ t: 's', x: ix, y: iy });
  }
}, 16);

function setDrag(on) {
  if (on === dragHeld) return;
  dragHeld = on; surface.classList.toggle('drag', on);
  send({ t: 'b', b: 'l', a: on ? 'd' : 'u' });
}
// o PC solta o botão quando a conexão cai ou quando pausa: o celular acompanha
function largarArraste() {
  dragToggle = dragHeld = false; dragBtn.classList.remove('hold'); surface.classList.remove('drag');
}
dragBtn.addEventListener('click', () => {
  dragToggle = !dragToggle; dragBtn.classList.toggle('hold', dragToggle); buzz();
  setDrag(dragToggle);
  toast(dragToggle ? 'Arrastar ligado' : 'Arrastar desligado');
});

let lastTapEnd = 0, g = null;
function accel(dx, dy, dt) {
  const speed = Math.hypot(dx, dy) / Math.max(dt, 8);
  const mult = S.sens * (1 + Math.min(speed * 0.9, 2.2));
  return [dx * mult, dy * mult];
}
const centroid = t => {
  let x = 0, y = 0; for (const p of t) { x += p.clientX; y += p.clientY; } return [x / t.length, y / t.length];
};

function onda(dedo) {
  if (reduced) return;
  const r = surface.getBoundingClientRect(), o = document.createElement('i');
  o.className = 'onda';
  o.style.left = `${dedo.clientX - r.left}px`; o.style.top = `${dedo.clientY - r.top}px`;
  o.addEventListener('animationend', () => o.remove());
  surface.appendChild(o);
}

surface.addEventListener('touchstart', e => {
  e.preventDefault();
  hint.classList.add('gone');
  for (const dedo of e.changedTouches) onda(dedo);
  const t = [...e.touches], now = performance.now(), [cx, cy] = centroid(t);
  if (!g) {
    g = { start: now, last: now, moved: 0, max: t.length, x: cx, y: cy, ox: cx, oy: cy, tapDrag: false };
    if (!dragToggle && now - lastTapEnd < 280) { g.tapDrag = true; setDrag(true); }
  } else { g.max = Math.max(g.max, t.length); g.x = cx; g.y = cy; g.ox = cx; g.oy = cy; }
}, { passive: false });

surface.addEventListener('touchmove', e => {
  e.preventDefault();
  if (!g) return;
  const t = [...e.touches], now = performance.now(), dt = now - g.last; g.last = now;
  const [cx, cy] = centroid(t), dx = cx - g.x, dy = cy - g.y; g.x = cx; g.y = cy;
  g.moved += Math.hypot(dx, dy);
  if (t.length >= 3) g.sw = { dx: cx - g.ox, dy: cy - g.oy };
  else if (t.length === 2) { accSX += dx * 3; accSY += dy * 4; }
  else if (!air) { const [mx, my] = accel(dx, dy, dt); accX += mx; accY += my; }
}, { passive: false });

function endTouch(e) {
  e.preventDefault();
  if (!g || e.touches.length > 0) return;
  const now = performance.now(), dur = now - g.start, isTap = g.moved < 10 && dur < 260;
  if (g.tapDrag) setDrag(dragToggle);
  else if (g.max >= 3 && g.sw) {
    const { dx, dy } = g.sw;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { send({ t: 'c', keys: dx < 0 ? ['ctrl', 'tab'] : ['ctrl', 'shift', 'tab'] }); buzz(); toast(dx < 0 ? 'Próxima aba' : 'Aba anterior'); }
    else if (dy < -60) { send({ t: 'c', keys: ['win', 'tab'] }); buzz(); }
  } else if (isTap) {
    if (g.max === 2) { send({ t: 'b', b: 'r', a: 'c' }); buzz(); }
    else if (g.max === 1) { send({ t: 'b', b: 'l', a: 'c' }); lastTapEnd = now; buzz(); }
  }
  g = null;
}
surface.addEventListener('touchend', endTouch, { passive: false });
surface.addEventListener('touchcancel', endTouch, { passive: false });

let sy = null;
scrollStrip.addEventListener('touchstart', e => { e.preventDefault(); sy = e.touches[0].clientY; scrollStrip.classList.add('act'); }, { passive: false });
scrollStrip.addEventListener('touchmove', e => { e.preventDefault(); const y = e.touches[0].clientY; accSY += (y - sy) * 5; sy = y; }, { passive: false });
scrollStrip.addEventListener('touchend', () => { sy = null; scrollStrip.classList.remove('act'); });

// ---------- mouse por sensor (segure o dedo na área do mouse e gire o celular) ----------
const airBtn = $('#airBtn'), isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
let motionOK = false, sensorHits = 0, lastMotion = 0, lastO = null;
const note = $('#sensorNote');
const degToPx = () => S.sens * 380 * Math.PI / 180;

function onMotion(e) {
  const r = e.rotationRate;
  if (!r || (r.alpha == null && r.beta == null && r.gamma == null)) return;
  motionOK = true; sensorHits++;
  const now = performance.now(), dt = Math.min((now - lastMotion) / 1000, 0.1); lastMotion = now;
  if (!air || !g || g.max !== 1) return;
  const rad = Math.PI / 180, rx = (r.beta || 0) * rad, ry = (r.gamma || 0) * rad, rz = (r.alpha || 0) * rad;
  const a = e.accelerationIncludingGravity;
  let yaw = rz;
  if (a && (a.x || a.y || a.z)) { const n = Math.hypot(a.x, a.y, a.z) || 1, s = isIOS ? -1 : 1; yaw = (rx * a.x + ry * a.y + rz * a.z) * s / n; }
  const gain = S.sens * 380;
  accX += (S.invX ? 1 : -1) * yaw * dt * gain;
  accY += (S.invY ? 1 : -1) * rx * dt * gain;
}
// plano B: alguns celulares só entregam a orientação, não a velocidade de giro
function onOrient(e) {
  if (motionOK || e.alpha == null) return;
  sensorHits++;
  if (lastO && air && g && g.max === 1) {
    let da = e.alpha - lastO.a; if (da > 180) da -= 360; if (da < -180) da += 360;
    const db = e.beta - lastO.b;
    accX += (S.invX ? 1 : -1) * da * degToPx();
    accY += (S.invY ? 1 : -1) * db * degToPx();
  }
  lastO = { a: e.alpha, b: e.beta };
}
function sensorWhy() {
  return window.isSecureContext
    ? 'O celular não enviou dados do sensor. No Chrome: ⋮ > Configurações > Configurações do site > Sensores de movimento > Permitir (e recarregue). Em modo economia de bateria o Android também pode bloquear.'
    : 'O navegador não considera esta página segura (certificado local), então bloqueia o sensor. No Chrome abra chrome://flags, procure "Insecure origins treated as secure", adicione ' + location.origin + ', ative e reinicie o Chrome.';
}
async function setAir(on) {
  if (on) {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) {
        if (await DeviceMotionEvent.requestPermission() !== 'granted') { toast('Permissão do sensor negada'); return; }
      }
    } catch { toast('Sensor indisponível'); return; }
    sensorHits = 0; motionOK = false; lastO = null;
    addEventListener('devicemotion', onMotion); addEventListener('deviceorientation', onOrient);
    air = true;
    toast('Segure o dedo na área do mouse e gire o celular', 2600);
    setTimeout(() => {
      if (!air) return;
      if (sensorHits === 0) { note.textContent = 'Sensor: sem dados. ' + sensorWhy(); note.classList.add('warn'); toast('Sensor sem dados — veja Ajustes', 4000); }
      else { note.textContent = `Sensor: funcionando (${motionOK ? 'giroscópio' : 'orientação'}).`; note.classList.remove('warn'); }
    }, 1500);
  } else {
    removeEventListener('devicemotion', onMotion); removeEventListener('deviceorientation', onOrient);
    air = false;
  }
  airBtn.setAttribute('aria-pressed', String(air)); surface.classList.toggle('air', air);
  hint.innerHTML = air ? 'Sensor ligado<br>segure o dedo aqui e<br>gire o celular para mover' : 'Deslize para mover<br>toque = clique · 2 dedos = rolar<br>toque com 2 dedos = botão direito<br>3 dedos ← → = trocar aba · ↑ = janelas';
  hint.classList.remove('gone');
}
airBtn.addEventListener('click', () => { buzz(); setAir(!air); });

// ---------- teclado ao vivo ----------
let prev = '', composing = false;
function diff(v) {
  let i = 0; const max = Math.min(prev.length, v.length);
  while (i < max && prev[i] === v[i]) i++;
  const del = prev.length - i; if (del) send({ t: 'bs', n: del });
  const add = v.slice(i); if (add) send({ t: 'txt', s: add });
  prev = v;
}
function syncLive() {
  const v = live.value;
  if (v.includes('\n')) { diff(v.slice(0, v.indexOf('\n'))); send({ t: 'k', k: 'enter' }); live.value = prev = ''; return; }
  diff(v);
  if (!composing && v.length > 400) live.value = prev = '';
}
live.addEventListener('input', syncLive);
live.addEventListener('compositionstart', () => composing = true);
live.addEventListener('compositionend', () => { composing = false; syncLive(); });
live.addEventListener('keydown', e => {
  if (e.key === 'Backspace' && live.value === '') send({ t: 'k', k: 'backspace' });
  if (e.key === 'Enter') { e.preventDefault(); diff(live.value); send({ t: 'k', k: 'enter' }); live.value = prev = ''; }
});
live.addEventListener('blur', () => { live.value = prev = ''; });

// ---------- voz ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const micBtn = $('#micBtn'), voiceBar = $('#voiceBar'), voiceText = $('#voiceText');
let rec = null, listening = false;

function typeVoice(text) {
  text = text.trim(); if (!text) return;
  if (S.cap) text = text[0].toUpperCase() + text.slice(1);
  send({ t: 'txt', s: S.autoEnter ? text : text + ' ' });
  if (S.autoEnter) setTimeout(() => send({ t: 'k', k: 'enter' }), 120);
}
function voiceUi(on, msg) {
  micBtn.classList.toggle('rec', on);
  micBtn.querySelector('span').textContent = on ? 'Parar' : 'Voz';
  if (msg) voiceText.textContent = msg;
  voiceBar.classList.toggle('is-open', on);
}
function startVoice() {
  if (!SR) { toast('Sem ditado neste navegador — use o microfone do teclado do celular', 3200); return; }
  rec = new SR(); rec.lang = S.lang; rec.continuous = S.contin; rec.interimResults = true;
  rec.onstart = () => { listening = true; voiceUi(true, 'Ouvindo… fale agora'); };
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { voiceText.textContent = r[0].transcript.trim(); typeVoice(r[0].transcript); } else interim += r[0].transcript;
    }
    if (interim) voiceText.textContent = interim + ' …';
  };
  rec.onerror = e => {
    const m = { 'not-allowed': 'Permissão do microfone negada', 'service-not-allowed': 'Ditado indisponível aqui', 'no-speech': 'Não ouvi nada', 'network': 'Sem internet no celular' }[e.error] || 'Erro: ' + e.error;
    toast(m, 3000);
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') listening = false;
  };
  rec.onend = () => {
    if (listening && S.contin) { try { rec.start(); return; } catch {} }
    listening = false; voiceUi(false);
  };
  try { rec.start(); } catch {}
}
function stopVoice() { listening = false; try { rec && rec.stop(); } catch {} voiceUi(false); }
micBtn.addEventListener('click', () => { buzz(); listening ? stopVoice() : startVoice(); });
voiceBar.addEventListener('click', () => listening && stopVoice());

renderMode(false);
pairCode ? pairNow() : connect();
