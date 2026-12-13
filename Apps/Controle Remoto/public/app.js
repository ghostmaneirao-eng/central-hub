'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const svg = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const pintarIcones = (raiz = document) => raiz.querySelectorAll('i[data-i]').forEach(e => { e.innerHTML = svg(e.dataset.i); });
pintarIcones();

// ---------- ajustes (salvos no celular) ----------
const S = Object.assign({ sens: 1.6, autoEnter: true, contin: false, cap: true, invX: false, invY: false, lang: 'pt-BR', inercia: true, vibra: true, favs: [] }, (() => { try { return JSON.parse(store.get('S') || '{}'); } catch { return {}; } })());
const saveS = () => store.set('S', JSON.stringify(S));

// ---------- pareamento: o QR vale uma vez, o celular troca por uma chave só dele ----------
const qs = new URLSearchParams(location.search);
const pairCode = qs.get('p'), legacyQr = qs.has('t');
if (pairCode || legacyQr) history.replaceState(null, '', location.pathname);
let key = store.get('key');
store.set('token', '');   // o token único antigo não existe mais

const LOCKS = {
  none: ['camera', 'Pareie com o QR', 'Abra o painel do Controle pelo Celular na Central, no PC, e escaneie o QR com a câmera do celular.'],
  pairing: ['link', 'Pareando…', 'Só um instante.'],
  expired: ['clock', 'Esse QR expirou', 'O QR do PC renova sozinho a cada 90 segundos e só vale uma vez. Escaneie o que está na tela agora.'],
  old: ['refresh-cw', 'QR antigo', 'O controle ficou mais seguro e precisa de um QR novo. Escaneie o que aparece no painel do PC.'],
  revoked: ['ban', 'Aparelho removido', 'Este celular foi removido no PC. Escaneie o QR de novo para voltar a controlar.'],
  many: ['hand', 'Tentativas demais', 'Espere uns minutos e escaneie de novo.'],
  offline: ['wifi-off', 'Sem conexão com o PC', 'Confira se o celular está no mesmo Wi-Fi do PC e se o programa está aberto.'],
};
function setLock(name) {
  const box = $('#lock');
  if (!name) { box.classList.remove('on'); return; }
  const [ico, t, p] = LOCKS[name];
  box.querySelector('.lk-ico').innerHTML = svg(ico); box.querySelector('h2').textContent = t; box.querySelector('p').textContent = p;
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

let ws = null, failStreak = 0, paused = false, reconT = null;
// comandos discretos (clique, tecla, atalho) que chegam com a conexao caida esperam ate 4 s e vao quando volta
let pendentes = [];
const DISCRETOS = new Set(['b', 'k', 'c', 'txt', 'bs', 'pw']);
const dot = $('#dot');
function setPaused(on) { if (on) largarArraste(); paused = on; $('#app').classList.toggle('paused', on); if (on) toast('Controle pausado no PC', 2600); }
function connect() {
  clearTimeout(reconT); reconT = null;
  if (ws && ws.readyState <= 1) return;   // ja conectando ou conectado: nada de socket duplicado
  if (!key) { setLock(legacyQr ? 'old' : 'none'); $('#modeApp').textContent = 'não pareado'; return; }
  let opened = false;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?k=${encodeURIComponent(key)}`);
  ws.onopen = () => {
    const agora = Date.now(), validos = pendentes.filter(p => agora - p.t < 4000);
    pendentes = [];
    for (const p of validos) ws.send(p.s);
    if (validos.length) toast(`Reconectado: enviei ${validos.length} comando(s) que ficaram esperando`);
    opened = true; failStreak = 0; dot.classList.add('on'); { const app = $('#app'); if (app.classList.contains('semrede')) { app.classList.add('voltou'); setTimeout(() => app.classList.remove('voltou'), 700); } app.classList.remove('semrede'); } setLock(null); $('#modeApp').textContent = 'conectado'; };
  ws.onmessage = e => { try { const m = JSON.parse(e.data); if (m.t === 'ctx') onCtx(m); else if (m.t === 'paused') setPaused(!!m.on); else if (m.t === 'hello') setPaused(!!m.paused); } catch {} };
  ws.onclose = async ev => {
    dot.classList.remove('on');
    largarArraste();
    if (ev.code === 4001) return dropKey('revoked');
    if (!opened && ++failStreak >= 2 && !(await keyStillValid())) return dropKey('revoked');
    $('#modeApp').textContent = 'reconectando…';
    $('#app').classList.add('semrede');
    reconT = setTimeout(connect, document.hidden ? 6000 : Math.min(800 * (1 + failStreak), 4000));
  };
  ws.onerror = () => ws.close();
}
let ultimoBotao = null;
const send = o => {
  const s = JSON.stringify(o);
  if (ws && ws.readyState === 1) return ws.send(s);
  if (!DISCRETOS.has(o.t)) return;   // movimento velho nao faz sentido reenviar
  pendentes.push({ s, t: Date.now() }); if (pendentes.length > 20) pendentes.shift();
  if (ultimoBotao) { ultimoBotao.classList.remove('perdido'); void ultimoBotao.offsetWidth; ultimoBotao.classList.add('perdido'); }
  toast('Sem conexão: guardo o comando por 4 s');
  connect();
};
// vibracao com padrao por acao (15): toque, direito, segurar, aviso
const VIBRA = { toque: 8, direito: [8, 40, 8], longo: 25, aviso: [20, 60, 20], ok: [10, 30, 30] };
const buzz = (tipo = 'toque') => { if (!S.vibra || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; try { navigator.vibrate && navigator.vibrate(VIBRA[tipo] || 8); } catch {} };

let toastT;
function toast(t, ms = 1800) {
  const el = $('#toast'); el.textContent = t; el.classList.add('is-open');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-open'), ms);
}
async function keepAwake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); if (key && (!ws || ws.readyState > 1)) connect(); } });
addEventListener('online', () => { if (key && (!ws || ws.readyState > 1)) connect(); });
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
  iconBox.querySelector(`[data-icon="${next}"]`).innerHTML = svg(glyph);
  iconBox.dataset.state = next;
}

// ---------- modos (o app muda conforme o que está no PC) ----------
const MODES = {
  desktop: { label: 'Mouse', icon: 'mouse-pointer-2' }, browse: { label: 'Navegar', icon: 'globe' }, video: { label: 'Vídeo', icon: 'play' },
  music: { label: 'Música', icon: 'eighth-notes' }, slides: { label: 'Slides', icon: 'presentation' }, text: { label: 'Escrever', icon: 'type' },
};
let detected = 'desktop', forced = null, shown = 'desktop', ctx = {};
const effective = () => forced || detected;

function renderMode(announce) {
  const m = effective();
  const label = MODES[m].label + (forced ? ' · fixo' : '');
  $('#app').dataset.mode = m;
  $('#modePill').classList.toggle('forced', !!forced);
  if (m !== shown) {
    $$('.panel').forEach(p => {
      const on = p.dataset.mode === m; p.dataset.open = String(on); p.inert = !on; p.setAttribute('aria-hidden', String(!on));
      if (on && !reduced) { p.classList.remove('entrando'); void p.offsetWidth; p.classList.add('entrando'); setTimeout(() => p.classList.remove('entrando'), 700); }
    });
    swapIcon(MODES[m].icon);
    shown = m;
    if (announce) toast(`Modo ${MODES[m].label}`);
    $('#kbBtn').classList.toggle('sel', m === 'text');
  }
  swapText($('#modeLabel'), label);
  const app = ctx.app ? ctx.app + (ctx.playing && m !== 'text' ? ' · tocando' : '') : 'conectado';
  $('#modeApp').textContent = app;
  $('#autoSub').textContent = 'agora: ' + MODES[detected].label.toLowerCase();
}
// 16: o que esta tocando, a partir do titulo da janela (tira " - YouTube - Google Chrome" e afins)
function tituloLimpo(t, app) {
  t = String(t || '').replace(/^\(\d+\)\s*/, '');
  for (const lixo of [' - Google Chrome', ' - Microsoft​ Edge', ' - Microsoft Edge', ' — Mozilla Firefox', ' - Mozilla Firefox', ' - Brave', ' - Opera', ' - YouTube', ' - VLC media player', ' | Netflix', ' - Twitch']) t = t.split(lixo).join('');
  return t.trim() && t.trim() !== app ? t.trim() : '';
}
function desenharTocando() {
  const t = tituloLimpo(ctx.title, ctx.app);
  $$('.np').forEach(np => {
    np.classList.toggle('on', !!(t && ctx.playing));
    np.querySelector('.np-t').textContent = t ? t : ctx.playing ? `Tocando no ${ctx.app || 'PC'}` : 'Nada tocando';
  });
}
// 17: barra de volume (o PC manda o nivel; arrastar ajusta pelas teclas de volume)
let volAtual = null;
function desenharVolume() {
  $$('.vol-barra').forEach(bar => {
    bar.style.setProperty('--v', volAtual == null ? 0 : volAtual);
    bar.classList.toggle('mudo', !!ctx.mute);
    bar.querySelector('b').textContent = volAtual == null ? 'volume' : ctx.mute ? 'mudo' : `${volAtual}%`;
  });
}
function onCtx(m) {
  const was = detected;
  ctx = m; detected = MODES[m.mode] ? m.mode : 'desktop';
  if (typeof m.vol === 'number') volAtual = m.vol;
  renderMode(!forced && detected !== was);
  desenharTocando(); desenharVolume();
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
$$('.sheet').forEach(sh => {
  let y0 = null, t0 = 0, dy = 0;
  sh.addEventListener('touchstart', e => {
    // so puxa pela alca/titulo ou quando a lista ja esta no topo
    if (sh.scrollTop > 0 && !e.target.closest('.grab,h2')) return;
    y0 = e.touches[0].clientY; t0 = performance.now(); dy = 0;
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) { sh.style.removeProperty('--puxa'); return; }
    sh.classList.add('arrastando');
    sh.style.setProperty('--puxa', `${dy < 120 ? dy : 120 + (dy - 120) * 0.8}px`);
  }, { passive: true });
  sh.addEventListener('touchend', () => {
    if (y0 == null) return;
    const vel = dy / Math.max(1, performance.now() - t0);
    sh.classList.remove('arrastando'); sh.style.removeProperty('--puxa'); y0 = null;
    if (dy > 110 || vel > 0.6) { buzz(); hideSheet(); }
  });
});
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
  ultimoBotao = el;
  buzz(el.dataset.click === 'r' ? 'direito' : 'toque');
  if (el.dataset.action === 'closewin') { send({ t: 'c', keys: ['alt', 'f4'] }); toast('Janela fechada'); return; }
  if (el.dataset.pw) {
    send({ t: 'pw', a: el.dataset.pw });
    const msg = { lock: 'PC bloqueado', sleep: 'Suspendendo o PC…', off: 'O PC desliga em 60 s', cancel: 'Desligamento cancelado' }[el.dataset.pw];
    toast(msg, 2600);
    $('#cancelOff').hidden = el.dataset.pw !== 'off';
    if (el.dataset.pw === 'off') setTimeout(() => { $('#cancelOff').hidden = true; }, 60000);
    return;
  }
  if (el.dataset.key) send({ t: 'k', k: el.dataset.key });
  else if (el.dataset.combo) { const keys = el.dataset.combo.split(','); keys.length === 1 ? send({ t: 'k', k: keys[0] }) : send({ t: 'c', keys }); }
  else if (el.dataset.click) send({ t: 'b', b: el.dataset.click, a: 'c' });
}
// 3: acoes perigosas pedem segurar 0,8 s (anel enchendo) em vez do confirm() do navegador
function ligarSegurar(el) {
  let t = null;
  const cancela = () => { clearTimeout(t); el.classList.remove('enchendo'); };
  el.addEventListener('pointerdown', () => { el.classList.add('enchendo'); buzz(); t = setTimeout(() => { el.classList.remove('enchendo'); buzz('longo'); fire(el); }, 800); });
  el.addEventListener('pointerup', () => { if (el.classList.contains('enchendo')) { cancela(); toast('Segure para confirmar'); } });
  el.addEventListener('pointerleave', cancela); el.addEventListener('pointercancel', cancela);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
function ligarBotao(el) {
  if (el.hasAttribute('data-hold')) return ligarSegurar(el);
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
}
// 17: faixa de volume nos paineis de video e musica
$$('.vol').forEach(v => {
  v.innerHTML = `<button class="b" data-key="voldown" data-rep aria-label="Volume menos">${svg('volume-1')}</button>
    <button class="vol-barra" data-key="volmute" aria-label="Mudo"><i></i><b>volume</b></button>
    <button class="b" data-key="volup" data-rep aria-label="Volume mais">${svg('volume-2')}</button>`;
});
$$('[data-key],[data-combo],[data-click],[data-action],[data-pw]').forEach(el => { if (!el.closest('#atalhos')) ligarBotao(el); });

// 10: atalhos com busca e favoritos (fixados no painel do Mouse)
const atalhos = $$('#atalhos .chip');
atalhos.forEach(c => {
  ligarBotao(c);
  const st = document.createElement('button');
  st.className = 'estrela'; st.type = 'button'; st.setAttribute('aria-label', 'Fixar no painel'); st.innerHTML = svg('star');
  st.addEventListener('pointerdown', e => e.stopPropagation());
  st.addEventListener('click', e => {
    e.stopPropagation();
    const id = c.dataset.id, i = S.favs.indexOf(id);
    if (i >= 0) S.favs.splice(i, 1);
    else { if (S.favs.length >= 3) { toast('Até 3 fixados: tire um antes'); buzz('aviso'); return; } S.favs.push(id); }
    saveS(); buzz('ok'); desenharFavs();
  });
  c.append(st);
});
function desenharFavs() {
  atalhos.forEach(c => c.querySelector('.estrela').classList.toggle('on', S.favs.includes(c.dataset.id)));
  const row = $('#favRow'); row.replaceChildren();
  for (const id of S.favs) {
    const orig = atalhos.find(c => c.dataset.id === id); if (!orig) continue;
    const b = document.createElement('button'); b.className = 'b';
    for (const k of ['key', 'combo', 'click', 'action', 'rep', 'hold']) if (orig.dataset[k] != null) b.dataset[k] = orig.dataset[k];
    b.innerHTML = orig.querySelector('.ic').outerHTML + `<span>${orig.childNodes[1]?.textContent?.trim() || ''}</span>`;
    ligarBotao(b); row.append(b);
  }
  row.hidden = !row.children.length;
}
desenharFavs();
$('#busca').addEventListener('input', e => {
  const q = e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  atalhos.forEach(c => { c.hidden = !!q && !c.textContent.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q); });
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

// 4: a onda muda com o estado (sensor verde, arraste azul forte, direito roxo)
function onda(dedo, tipo) {
  if (reduced) return;
  const r = surface.getBoundingClientRect(), o = document.createElement('i');
  o.className = 'onda ' + (tipo || (air ? 'air' : dragHeld ? 'drag' : ''));
  o.style.left = `${dedo.clientX - r.left}px`; o.style.top = `${dedo.clientY - r.top}px`;
  o.addEventListener('animationend', () => o.remove());
  surface.appendChild(o);
}

// brilho que segue o dedo no trackpad
const brilho = t => { const r = surface.getBoundingClientRect(); surface.style.setProperty('--gx', `${t.clientX - r.left}px`); surface.style.setProperty('--gy', `${t.clientY - r.top}px`); };
surface.addEventListener('touchstart', e => { brilho(e.touches[0]); surface.classList.add('tocando'); }, { passive: true });
surface.addEventListener('touchmove', e => brilho(e.touches[0]), { passive: true });
surface.addEventListener('touchend', e => { if (!e.touches.length) surface.classList.remove('tocando'); }, { passive: true });
surface.addEventListener('touchstart', e => {
  e.preventDefault();
  hint.classList.add('gone');
  pararInercia();
  if (!air) for (const dedo of e.changedTouches) onda(dedo);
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
  else if (t.length === 2) { accSX += dx * 3; accSY += dy * 4; vel(g, dx * 3, dy * 4, dt, true); }
  else if (!air) { const [mx, my] = accel(dx, dy, dt); accX += mx; accY += my; vel(g, mx, my, dt, false); rastro(t[0]); }
}, { passive: false });

function endTouch(e) {
  e.preventDefault();
  if (!g || e.touches.length > 0) return;
  const now = performance.now(), dur = now - g.start, isTap = g.moved < 10 && dur < 260;
  if (!isTap && !g.tapDrag && g.max <= 2 && now - g.last < 60) soltarComInercia(g);
  if (g.tapDrag) setDrag(dragToggle);
  else if (g.max >= 3 && g.sw) {
    const { dx, dy } = g.sw;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { send({ t: 'c', keys: dx < 0 ? ['ctrl', 'tab'] : ['ctrl', 'shift', 'tab'] }); buzz(); toast(dx < 0 ? 'Próxima aba' : 'Aba anterior'); }
    else if (dy < -60) { send({ t: 'c', keys: ['win', 'tab'] }); buzz(); }
  } else if (isTap) {
    if (g.max === 2) { send({ t: 'b', b: 'r', a: 'c' }); buzz('direito'); const tt = e.changedTouches[0]; if (tt) onda(tt, 'dir'); }
    else if (g.max === 1) { send({ t: 'b', b: 'l', a: 'c' }); lastTapEnd = now; buzz(); }
  }
  g = null;
}
surface.addEventListener('touchend', endTouch, { passive: false });
surface.addEventListener('touchcancel', endTouch, { passive: false });

// 12: inercia: um deslize rapido continua e freia sozinho (mouse e rolagem)
let inerciaRaf = 0;
function vel(st, x, y, dt, rolar) {
  const k = Math.min(1, Math.max(dt, 1) / 16);
  st.vx = (st.vx || 0) * (1 - k * 0.5) + x * k * 0.5; st.vy = (st.vy || 0) * (1 - k * 0.5) + y * k * 0.5; st.rolar = rolar;
}
function pararInercia() { cancelAnimationFrame(inerciaRaf); inerciaRaf = 0; }
function soltarComInercia(st) {
  if (!S.inercia || reduced || dragHeld) return;
  let vx = st.vx || 0, vy = st.vy || 0;
  if (Math.hypot(vx, vy) < (st.rolar ? 6 : 4)) return;
  const atrito = st.rolar ? 0.93 : 0.88;
  pararInercia();
  const passo = () => {
    vx *= atrito; vy *= atrito;
    if (st.rolar) { accSX += vx; accSY += vy; } else { accX += vx; accY += vy; }
    inerciaRaf = Math.hypot(vx, vy) > 0.5 ? requestAnimationFrame(passo) : 0;
  };
  inerciaRaf = requestAnimationFrame(passo);
}
// 13: rastro do dedo (um ponto a cada ~24 ms, some sozinho)
let ultimoRastro = 0;
function rastro(dedo) {
  if (reduced) return;
  const agora = performance.now(); if (agora - ultimoRastro < 24) return; ultimoRastro = agora;
  const r = surface.getBoundingClientRect(), p = document.createElement('i');
  p.className = 'rastro'; p.style.left = `${dedo.clientX - r.left}px`; p.style.top = `${dedo.clientY - r.top}px`;
  p.addEventListener('animationend', () => p.remove());
  surface.appendChild(p);
}

let sy = null, rol = null;
scrollStrip.addEventListener('touchstart', e => { e.preventDefault(); pararInercia(); sy = e.touches[0].clientY; rol = { last: performance.now() }; scrollStrip.classList.add('act'); }, { passive: false });
scrollStrip.addEventListener('touchmove', e => { e.preventDefault(); const y = e.touches[0].clientY, now = performance.now(), d = (y - sy) * 5; accSY += d; vel(rol, 0, d, now - rol.last, true); rol.last = now; sy = y; }, { passive: false });
scrollStrip.addEventListener('touchend', () => { if (rol && performance.now() - rol.last < 60) soltarComInercia(rol); sy = null; rol = null; scrollStrip.classList.remove('act'); });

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
  if (v.includes('\n')) { diff(v.slice(0, v.indexOf('\n'))); send({ t: 'k', k: 'enter' }); guardarHist(prev); live.value = prev = ''; return; }
  diff(v);
  if (!composing && v.length > 400) { guardarHist(v); live.value = prev = ''; }
}
live.addEventListener('input', syncLive);
live.addEventListener('compositionstart', () => composing = true);
live.addEventListener('compositionend', () => { composing = false; syncLive(); });
live.addEventListener('keydown', e => {
  if (e.key === 'Backspace' && live.value === '') send({ t: 'k', k: 'backspace' });
  if (e.key === 'Enter') { e.preventDefault(); diff(live.value); send({ t: 'k', k: 'enter' }); guardarHist(live.value); live.value = prev = ''; }
});
// 2: o que foi para o PC fica visivel (ultimas 3 linhas) em vez de sumir ao sair do campo
function guardarHist(txt) {
  txt = txt.trim(); if (!txt) return;
  const h = $('#hist'), sp = document.createElement('span'); sp.textContent = txt;
  h.prepend(sp); while (h.children.length > 3) h.lastChild.remove();
}
live.addEventListener('blur', () => { guardarHist(live.value); live.value = prev = ''; });
$('#pasteBtn').addEventListener('click', async () => {
  ultimoBotao = $('#pasteBtn');
  try {
    const t = await navigator.clipboard.readText();
    if (!t) return toast('A área de transferência do celular está vazia');
    send({ t: 'txt', s: t.slice(0, 2000) }); guardarHist(t); buzz('ok'); toast('Colado no PC');
  } catch { toast('O navegador não liberou a área de transferência'); buzz('aviso'); }
});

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
