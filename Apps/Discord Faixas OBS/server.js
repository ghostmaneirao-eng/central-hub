// Discord Faixas OBS. Porta 47835.
// Uma voz por faixa do OBS (Browser Source com "Reroute audio"), backup WAV, soundboard, ducking e fatiar.
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { Obs } from "./lib/obs.js";
import { Voz } from "./lib/voz.js";
import { Sons, pcmDoSom, ffprobeDuracao } from "./lib/sons.js";
import { conferirVideos, recuperarSessao } from "./lib/conferir.js";
import { WavAlinhado, nivelDoPcm } from "./lib/wav.js";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ARQ_CFG = path.join(RAIZ, "config.json");
if (!fs.existsSync(ARQ_CFG)) {
  fs.copyFileSync(path.join(RAIZ, "config.example.json"), ARQ_CFG);
  console.log("Criei o config.json. Preencha token, guildId e canalVozId e abra de novo.");
}
const lerCfgDoDisco = () => JSON.parse(fs.readFileSync(ARQ_CFG, "utf8").replace(/^\uFEFF/, ""));
const cfg = lerCfgDoDisco();
// Grava SO o que mudou por cima do que esta no disco: credenciais e configs salvas por fora (aba Configuracoes
// da Central) enquanto o bot roda nao sao apagadas pela copia antiga que o bot tem na memoria.
const salvarCfg = (mudou) => {
  let disco = {};
  try { disco = lerCfgDoDisco(); } catch { disco = { ...cfg }; }
  Object.assign(disco, mudou);
  const tmp = ARQ_CFG + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(disco, null, 2));
  fs.renameSync(tmp, ARQ_CFG);
};
const PORTA = cfg.porta || 47835;
const ARQ_SESSAO = path.join(RAIZ, "sessao.json");

const logArq = path.join(RAIZ, "logs"); fs.mkdirSync(logArq, { recursive: true });
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); fs.appendFileSync(path.join(logArq, "bot.log"), l + "\n"); };

// ── estado ───────────────────────────────────────────────────────────────────
const pessoas = new Map(); // id -> { id, nome, faixa, canal, extra, presente, falandoDesde, ultimoOuvido, ultimoPcm, db, mudo, alertaNivel }
const paginas = new Map(); // u -> Set<ws>
const alertas = new Map(); // chave -> msg
let sessao = null;          // { pasta, inicioMs, wavs: Map, extras:Set, graves, pausaDesde }
let verificacao = null;
const fat = { ...{ ativo: false, cadaMinutos: 15, modo: "gravacao", esperarSilencioSeg: 10, porTamanhoGB: 0, cortarExtras: true }, ...(cfg.fatiar || {}) };
const fatEstado = { partes: 1, ultimoCorteMs: 0, pausaNoCorteMs: 0, aguardandoSilencio: false, cortes: [] };
let ultimaGravacao = null; // { fim, duracaoS, partes, videos, pasta, estado } da ultima gravacao, para o cartao do painel
const cortou = () => { fatEstado.ultimoCorteMs = Date.now(); fatEstado.pausaNoCorteMs = sessao?.pausadoMs || 0; };
const nomeFonte = (p) => `Voz - ${p.nome}`.slice(0, 60);

function vagas() {
  const lista = [];
  for (const f of cfg.faixas) for (const c of cfg.vozesPorFaixa === 2 ? ["L", "R"] : ["M"]) lista.push({ faixa: f, canal: c });
  return lista;
}
function vagasLivres() {
  return vagas().filter((v) => ![...pessoas.values()].some((p) => p.faixa === v.faixa && p.canal === v.canal));
}

// ── OBS ──────────────────────────────────────────────────────────────────────
const obsCfg = process.argv.includes("--sem-obs") ? { ...cfg.obs, url: "ws://127.0.0.1:1" } : cfg.obs;
const obs = new Obs(obsCfg, PORTA, log, (tipo, e) => {
  if (tipo === "gravacao") aoGravacao(e).catch((er) => log("gravacao: " + er.message));
  if (tipo === "arquivo") { sessao?.videos.add(e.newOutputPath); fatEstado.partes++; fatEstado.cortes.push({ em: Date.now(), arquivo: e.newOutputPath }); log(`Nova parte: ${e.newOutputPath}`); }
});
setInterval(() => { if (obs.conectado) obs.aplicarDuck(cfg.duck).catch(() => {}); }, 15000);

async function ligarFonte(p) {
  if (p.extra || !obs.conectado) return;
  await obs.criarFonte(nomeFonte(p), obs.url(p.id, p.canal, 1), [p.faixa]);
  p.db = await obs.lerVolume(nomeFonte(p));
}

// ── pessoas ──────────────────────────────────────────────────────────────────
function aoEntrar(id, nome) {
  let p = pessoas.get(id);
  if (p) { p.presente = true; p.nome = nome; ligarFonte(p).catch(() => {}); return; } // reocupa a vaga reservada
  const v = vagasLivres()[0];
  p = { id, nome, faixa: v?.faixa ?? null, canal: v?.canal ?? "M", extra: !v, presente: true, falandoDesde: 0, ultimoOuvido: 0, ultimoPcm: 0, db: null, mudo: false, alertaNivel: 0 };
  pessoas.set(id, p);
  if (p.extra) { alertas.set(`extra:${id}`, `${nome} entrou sem faixa livre: grava só em arquivo WAV (extra).`); if (sessao) sessao.extras.add(nome); }
  log(`${nome} entrou ${p.extra ? "(extra)" : `-> faixa ${p.faixa}${p.canal !== "M" ? p.canal : ""}`}`);
  ligarFonte(p).catch((e) => log("fonte: " + e.message));
}

function aoSair(id) {
  const p = pessoas.get(id); if (!p) return;
  p.presente = false;
  if (!sessao) { pessoas.delete(id); obs.removerFonte(nomeFonte(p)).catch(() => {}); } // fora da gravacao a vaga e liberada
  log(`${p.nome} saiu${sessao ? " (vaga reservada)" : ""}`);
}

function enviar(u, dados) {
  for (const ws of paginas.get(u) || []) if (ws.readyState === 1) ws.send(dados);
}

function aoPcm(id, pcm) {
  const p = pessoas.get(id); if (!p) return;
  p.ultimoPcm = Date.now();
  p.nivel = nivelDoPcm(pcm);
  if (!p.mudo) { enviar(id, pcm); enviar("mix", pcm); }
  if (sessao && !sessao.pausaDesde) {
    let w = sessao.wavs.get(id);
    if (!w) { w = new WavAlinhado(path.join(sessao.pasta, `${p.nome.replace(/[^\w\- ]/g, "_")}_${id}.wav`), sessao.inicioMs); sessao.wavs.set(id, w); }
    w.pausadoMs = sessao.pausadoMs;
    if (p.extra) w.extra = true; // guardado no WAV: a pessoa pode sair antes da conferência
    w.escrever(pcm);
  }
}

function aoFalar(id, falando) {
  const p = pessoas.get(id); if (!p) return;
  p.falandoDesde = falando ? (p.falandoDesde || Date.now()) : 0;
}

// Autocura: quem fala ha 3 s sem a pagina do OBS acusar audio -> religa, recarrega, recria, alerta.
// Uma rodada por vez: com o OBS lento, a proxima comecava antes e pulava etapas.
let curando = false;
setInterval(async () => {
  if (curando) return;
  curando = true;
  try { await autocura(); } finally { curando = false; }
}, 2000);
async function autocura() {
  for (const p of pessoas.values()) {
    if (p.extra || !p.presente || !obs.conectado) continue;
    const semOuvir = p.falandoDesde && Date.now() - p.falandoDesde > 3000 && Date.now() - p.ultimoOuvido > 3000;
    if (!semOuvir) { if (p.ultimoOuvido && Date.now() - p.ultimoOuvido < 2000) { p.alertaNivel = 0; alertas.delete(`semaudio:${p.id}`); } continue; }
    p.alertaNivel++;
    if (p.alertaNivel === 1) await obs.mudo(nomeFonte(p), false).catch(() => {});
    else if (p.alertaNivel === 2) await obs.recarregarFonte(nomeFonte(p));
    else if (p.alertaNivel === 3) { await obs.removerFonte(nomeFonte(p)).catch(() => {}); await ligarFonte(p).catch(() => {}); }
    else { alertas.set(`semaudio:${p.id}`, `${p.nome}: o OBS não está recebendo a voz. O backup em WAV continua gravando.`); if (sessao) sessao.graves++; }
    p.falandoDesde = Date.now();
  }
}

// ── gravacao, backup e conferencia ───────────────────────────────────────────
async function aoGravacao(e) {
  const st = e.outputState;
  if (st === "OBS_WEBSOCKET_OUTPUT_STARTED") {
    const pasta = path.join(RAIZ, cfg.pastaBackup || "backup", new Date().toISOString().replace(/[:.]/g, "-"));
    fs.mkdirSync(pasta, { recursive: true });
    sessao = { pasta, inicioMs: Date.now(), pausadoMs: 0, pausaDesde: 0, wavs: new Map(), extras: new Set([...pessoas.values()].filter((p) => p.extra).map((p) => p.nome)), graves: 0, videos: new Set([e.outputPath]) };
    Object.assign(fatEstado, { partes: 1, ultimoCorteMs: Date.now(), pausaNoCorteMs: 0, cortes: [] });
    fs.writeFileSync(ARQ_SESSAO, JSON.stringify({ pasta, inicioMs: sessao.inicioMs }));
    log("Gravação iniciada: backup em " + pasta);
  } else if (st === "OBS_WEBSOCKET_OUTPUT_PAUSED" && sessao) {
    sessao.pausaDesde = Date.now();
  } else if (st === "OBS_WEBSOCKET_OUTPUT_RESUMED" && sessao) {
    sessao.pausadoMs += Date.now() - sessao.pausaDesde; sessao.pausaDesde = 0;
  } else if (st === "OBS_WEBSOCKET_OUTPUT_STOPPED" && sessao) {
    const s = sessao; sessao = null;
    s.videos.add(e.outputPath);
    s.duracaoS = (Date.now() - s.inicioMs - s.pausadoMs - (s.pausaDesde ? Date.now() - s.pausaDesde : 0)) / 1000;
    s.videos.add(e.outputPath);
    for (const w of s.wavs.values()) w.fechar();
    fs.rmSync(ARQ_SESSAO, { force: true });
    for (const [id, p] of pessoas) if (!p.presente) { pessoas.delete(id); obs.removerFonte(nomeFonte(p)).catch(() => {}); }
    ultimaGravacao = { fim: Date.now(), duracaoS: Math.round(s.duracaoS), partes: fatEstado.partes, videos: [...s.videos].filter(Boolean), pasta: s.pasta };
    await conferir(s);
  }
}

async function conferir(s) {
  verificacao = { estado: "rodando", progresso: "0%" };
  try {
    const problemas = [];
    if (s.graves) problemas.push(`${s.graves} ocorrência(s) de voz sem áudio no OBS durante a gravação.`);
    const wavs = [...s.wavs.values()];
    wavs.forEach((w, i) => {
      verificacao.progresso = `${Math.round(((i + 1) / Math.max(1, wavs.length)) * 100)}%`;
      if (!fs.existsSync(w.caminho) || fs.statSync(w.caminho).size <= 44) problemas.push(`Backup vazio: ${path.basename(w.caminho)}`);
    });
    problemas.push(...(await conferirVideos({ videos: [...s.videos], esperadoS: s.duracaoS, duracaoDe: ffprobeDuracao })));
    // vozes extras ficam com o usuario (nunca sao apagadas)
    const extrasDir = path.join(RAIZ, cfg.pastaExtras || "extras", path.basename(s.pasta));
    for (const w of s.wavs.values()) {
      if (w.extra) { fs.mkdirSync(extrasDir, { recursive: true }); fs.copyFileSync(w.caminho, path.join(extrasDir, path.basename(w.caminho))); }
    }
    if (problemas.length) {
      verificacao = { estado: "problemas", total: problemas.length, problemas, pasta: s.pasta, backup: "mantido" };
      alertas.set(`conf:${s.inicioMs}`, `A conferência achou ${problemas.length} problema(s): backup mantido.`);
    } else {
      fs.rmSync(s.pasta, { recursive: true, force: true });
      verificacao = { estado: "ok", backup: "apagado" };
    }
  } catch (er) {
    verificacao = { estado: "erro", erro: er.message };
  }
  log("Conferência: " + verificacao.estado);
}

// ── fatiar sem parar ─────────────────────────────────────────────────────────
function proximoCorteMs() {
  if (!fat.ativo || !obs.gravacao.ativa) return null;
  const passo = fat.cadaMinutos * 60000;
  if (fat.modo === "relogio") { const agora = Date.now(); return passo - (agora % passo); }
  // so a pausa feita DEPOIS do ultimo corte empurra o proximo (antes descontava a pausa da gravacao inteira)
  const pausaDestaParte = (sessao?.pausadoMs || 0) - fatEstado.pausaNoCorteMs;
  return Math.max(0, fatEstado.ultimoCorteMs + passo - Date.now() + pausaDestaParte);
}
setInterval(async () => {
  if (!fat.ativo || !obs.gravacao.ativa || obs.gravacao.pausada) { fatEstado.aguardandoSilencio = false; return; }
  const porTamanho = fat.porTamanhoGB > 0 && obs.gravacao.bytes > fat.porTamanhoGB * 1024 ** 3 * fatEstado.partes;
  const falta = proximoCorteMs();
  const relogioJaCortou = fat.modo === "relogio" && Date.now() - fatEstado.ultimoCorteMs < 5000; // a janela de 1 s pegava 2 voltas de 500 ms
  if (relogioJaCortou || !(porTamanho || (falta !== null && falta <= 0) || (fat.modo === "relogio" && falta < 1000))) return;
  const alguemFalando = [...pessoas.values()].some((p) => Date.now() - p.ultimoPcm < 400);
  if (alguemFalando && fat.esperarSilencioSeg > 0) {
    fatEstado.aguardandoSilencio = fatEstado.aguardandoSilencio || Date.now();
    if (Date.now() - fatEstado.aguardandoSilencio < fat.esperarSilencioSeg * 1000) return;
  }
  fatEstado.aguardandoSilencio = false;
  cortou();
  try {
    await obs.fatiarAgora();
    alertas.delete("fatiar");
  } catch (e) {
    // tenta de novo em 30 s em vez de esperar o intervalo inteiro
    fatEstado.ultimoCorteMs = Date.now() - fat.cadaMinutos * 60000 + 30000;
    alertas.set("fatiar", "Não consegui fatiar: " + e.message + " (OBS 30.2+ e MKV/MP4 híbrido). Tento de novo em 30 s.");
  }
}, 500);

// ── soundboard ───────────────────────────────────────────────────────────────
const sons = new Sons(RAIZ);
let tocandoId = null, procSom = null, tocandoDesde = 0, tocandoDurMs = 0;
function pararSom() { try { procSom?.kill(); } catch { /* ja acabou */ } procSom = null; tocandoId = null; voz?.parar(); }
function tocar(id, previa) {
  pararSom();
  const som = sons.achar(id);
  som.usos = (som.usos || 0) + 1; sons.salvar();
  const d = sons.dados.destino;
  procSom = pcmDoSom(som, sons.pasta, previa); tocandoId = id;
  const trecho = { ...som, ...(previa || {}) };
  tocandoDesde = Date.now(); tocandoDurMs = Math.max(100, (trecho.fim - trecho.inicio) * 1000);
  procSom.on("error", () => { tocandoId = null; alertas.set("ffmpeg", "Não achei o ffmpeg: o soundboard não consegue tocar."); });
  if (d.discord && voz?.pronto) voz.tocarPcm(procSom.stdout);
  if (d.obs) procSom.stdout.on("data", (b) => enviar("soundboard", b));
  if (!d.discord || !voz?.pronto) procSom.stdout.resume();
  procSom.on("close", () => { if (tocandoId === id) tocandoId = null; });
}

// ── Discord ──────────────────────────────────────────────────────────────────
let voz = null;
if (process.argv.includes("--sem-discord") || !cfg.token || cfg.token.startsWith("COLE_")) {
  log("Discord desligado: preencha token, guildId e canalVozId no config.json.");
} else {
  voz = new Voz(cfg, { aoEntrar, aoSair, aoPcm, aoFalar, log, sons, tocar, parar: pararSom });
}

// ── HTTP ─────────────────────────────────────────────────────────────────────
const corpo = (req) => new Promise((ok, falha) => {
  let b = "";
  req.on("data", (d) => { b += d; if (b.length > 64 * 1024) { falha(new Error("Pedido grande demais.")); req.destroy(); } });
  req.on("end", () => { try { ok(b ? JSON.parse(b) : {}); } catch { ok({}); } });
});
const json = (res, cod, obj) => { res.writeHead(cod, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };
// A Central chama pela ponte nativa (sem Origin) e as fontes do OBS vêm do próprio servidor.
// Qualquer outro site aberto no navegador fica de fora (não manda comandos nem escuta as vozes).
// O Host tambem e conferido: um site que aponta o proprio nome para 127.0.0.1 (DNS rebinding) fica de fora.
const nomesLocais = [`127.0.0.1:${PORTA}`, `localhost:${PORTA}`];
const origemOk = (req) => { const o = req.headers.origin; return nomesLocais.includes(req.headers.host) && (!o || nomesLocais.some((n) => o === `http://${n}`)); };

function estado() {
  const livres = vagasLivres();
  return {
    obs: obs.conectado, discord: !!voz?.pronto,
    gravacao: obs.gravacao, partesAgora: fatEstado.partes, ultimaGravacao,
    alertas: [...alertas].map(([chave, msg]) => ({ chave, msg })),
    fatiar: { ...fat, rodando: fat.ativo && obs.gravacao.ativa, partes: fatEstado.partes, proximoEmMs: proximoCorteMs(), aguardandoSilencio: !!fatEstado.aguardandoSilencio, gravando: obs.gravacao.ativa, pausada: obs.gravacao.pausada },
    sessao: sessao ? { ativa: true, extras: [...sessao.extras], graves: sessao.graves } : { ativa: false },
    verificacao,
    pessoas: [...pessoas.values()].map((p) => ({
      id: p.id, nome: p.nome, faixa: p.faixa, canal: p.canal, extra: p.extra, presente: p.presente, db: p.db, mudo: p.mudo,
      estado: p.alertaNivel >= 4 ? "alerta" : Date.now() - p.ultimoOuvido < 1500 ? "ouvido" : p.falandoDesde ? "falando" : null,
    })),
    faixas: { livres: livres.map((v) => `${v.faixa}${v.canal === "M" ? "" : v.canal}`), total: vagas().length, semLivre: livres.length === 0,
      mapa: vagas().map((v) => { const p = [...pessoas.values()].find((x) => x.faixa === v.faixa && x.canal === v.canal); return { faixa: v.faixa, canal: v.canal, pessoa: p ? { id: p.id, nome: p.nome, presente: p.presente } : null }; }) },
    duck: cfg.duck,
  };
}

function numero(v, min, max, nome) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nome}: use um número entre ${min} e ${max}.`);
  return n;
}
// Abre no Explorer so caminhos que o proprio servidor guardou (nunca um caminho vindo do pedido).
function abrirNoExplorer(qual) {
  const u = ultimaGravacao; if (!u) throw new Error("Nenhuma gravação ainda.");
  const alvo = qual === "backup" ? u.pasta : u.videos[u.videos.length - 1];
  if (!alvo || !fs.existsSync(alvo)) throw new Error(qual === "backup" ? "O backup já foi apagado (estava tudo certo)." : "Não achei o vídeo.");
  spawn("explorer.exe", qual === "backup" ? [alvo] : ["/select,", alvo], { detached: true, stdio: "ignore" }).unref();
  return { ok: true };
}

const rotas = {
  "POST /api/abrir": (b) => abrirNoExplorer(b.qual),
  "GET /api/estado": () => estado(),
  "POST /api/alerta": (b) => { alertas.delete(b.chave); return { ok: true }; },
  "POST /api/audio": async (b) => {
    const p = pessoas.get(b.id); if (!p) throw new Error("Pessoa não está no canal.");
    if (b.db !== undefined) b.db = numero(b.db, -60, 10, "Volume");
    if (typeof b.db === "number") { await obs.volume(nomeFonte(p), b.db); p.db = b.db; }
    if (typeof b.mudo === "boolean") { await obs.mudo(nomeFonte(p), b.mudo); p.mudo = b.mudo; }
    return { ok: true };
  },
  "POST /api/duck": async (b) => {
    if (b.ativo !== undefined) cfg.duck.ativo = b.ativo === true;
    if (b.threshold !== undefined) cfg.duck.threshold = numero(b.threshold, -80, -10, "Limiar");
    if (b.ratio !== undefined) cfg.duck.ratio = numero(b.ratio, 1, 20, "Intensidade"); salvarCfg({ duck: cfg.duck }); await obs.aplicarDuck(cfg.duck); return cfg.duck; },
  "POST /api/gravacao": async (b) => { if (!["iniciar", "pausar", "retomar", "parar"].includes(b.acao)) throw new Error("Ação inválida."); await obs.gravar(b.acao); return { ok: true }; },
  "POST /api/fatiar": (b) => {
    const tipos = { ativo: "boolean", cortarExtras: "boolean", cadaMinutos: [1, 600], esperarSilencioSeg: [0, 120], porTamanhoGB: [0, 1000] };
    for (const [k, t] of Object.entries(tipos)) if (b[k] !== undefined) fat[k] = t === "boolean" ? b[k] === true : numero(b[k], t[0], t[1], k);
    if (b.modo !== undefined) { if (!["gravacao", "relogio"].includes(b.modo)) throw new Error("Modo inválido."); fat.modo = b.modo; } cfg.fatiar = fat; salvarCfg({ fatiar: fat }); cortou(); return fat; },
  "POST /api/fatiar/agora": async () => { cortou(); await obs.fatiarAgora(); return { ok: true }; },
  // lido varias vezes por segundo pelo painel: so o nivel de quem mandou audio agora
  "GET /api/niveis": () => Object.fromEntries([...pessoas.values()].map((p) => [p.id, Date.now() - p.ultimoPcm < 250 ? p.nivel : 0])),
  "GET /api/sons": () => ({ sons: sons.dados.sons, tocando: tocandoId, progresso: tocandoId ? { desde: tocandoDesde, duracaoMs: tocandoDurMs, decorridoMs: Date.now() - tocandoDesde } : null, destino: sons.dados.destino, discordPronto: !!voz?.pronto, obsPronto: obs.conectado }),
  "POST /api/som/tocar": (b) => { tocar(b.id, b.previa); return { ok: true }; },
  "POST /api/som/parar": () => { pararSom(); return { ok: true }; },
  "POST /api/som/favorito": (b) => { sons.achar(b.id).favorito = !!b.favorito; sons.salvar(); return { ok: true }; },
  "POST /api/som/destino": (b) => { Object.assign(sons.dados.destino, b); sons.salvar(); return sons.dados.destino; },
  "POST /api/som/adicionar": (b) => sons.adicionar(b.arquivo),
  "POST /api/som/atualizar": (b) => sons.atualizar(b.id, b),
  "POST /api/som/apagar": (b) => { sons.apagar(b.id); return { ok: true }; },
};

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (!origemOk(req)) return json(res, 403, { erro: "Origem não autorizada." });
  if (url.pathname === "/api/som/onda") {
    try { return json(res, 200, { picos: await sons.onda(url.searchParams.get("id")) }); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  const rota = rotas[`${req.method} ${url.pathname}`];
  if (rota) {
    try { return json(res, 200, await rota(req.method === "POST" ? await corpo(req) : {})); } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  const arq = path.join(RAIZ, "public", url.pathname === "/" ? "source.html" : path.normalize(url.pathname).replace(/^([\\/])+/, ""));
  if (arq.startsWith(path.join(RAIZ, "public")) && fs.existsSync(arq) && fs.statSync(arq).isFile()) {
    res.writeHead(200, { "Content-Type": arq.endsWith(".html") ? "text/html; charset=utf-8" : "application/javascript" });
    return fs.createReadStream(arq).pipe(res);
  }
  json(res, 404, { erro: "Não encontrado." });
});

// Paginas das fontes: recebem PCM e respondem o nivel tocado (prova de que o OBS esta ouvindo).
new WebSocketServer({ server: servidor, path: "/ws", verifyClient: ({ req }) => origemOk(req) }).on("connection", (ws, req) => {
  const u = new URL(req.url, "http://x").searchParams.get("u") || "";
  if (!paginas.has(u)) paginas.set(u, new Set());
  paginas.get(u).add(ws);
  ws.on("message", (m) => {
    try { const d = JSON.parse(m); const p = pessoas.get(u); if (p && d.nivel > 0.002) p.ultimoOuvido = Date.now(); } catch { /* binario */ }
  });
  ws.on("close", () => paginas.get(u)?.delete(ws));
});

servidor.on("error", (e) => { log(e.code === "EADDRINUSE" ? `Porta ${PORTA} ocupada: o bot já está aberto?` : e.message); process.exit(1); });
servidor.listen(PORTA, "127.0.0.1", () => log(`Discord Faixas OBS em http://127.0.0.1:${PORTA} (heartbeat ok)`));
// Gravacao que ficou aberta (bot fechado no meio): conserta os WAV e avisa.
const recuperada = recuperarSessao(ARQ_SESSAO);
if (recuperada) {
  alertas.set("recuperada", `A última gravação foi interrompida: ${recuperada.arquivos} voz(es) recuperada(s) em ${recuperada.pasta}.`);
  log(`Backup recuperado: ${recuperada.pasta}`);
}
const encerrar = () => { for (const w of sessao?.wavs.values() ?? []) w.fechar(); process.exit(0); };
for (const sinal of ["SIGINT", "SIGTERM", "SIGBREAK"]) process.on(sinal, encerrar);

const batida = () => fs.writeFileSync(path.join(logArq, "heartbeat"), String(Date.now()));
batida(); // já na largada: um heartbeat velho de outra execução não derruba o bot
setInterval(batida, 15000);

