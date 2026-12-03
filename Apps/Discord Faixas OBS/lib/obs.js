// Conexao com o OBS (obs-websocket 5): fontes por pessoa, faixas, gravacao, fatiar e ducking.
import fs from "node:fs";
import path from "node:path";
import { OBSWebSocket } from "obs-websocket-js";

export function senhaDoObs() {
  try {
    const arq = path.join(process.env.APPDATA, "obs-studio", "plugin_config", "obs-websocket", "config.json");
    return JSON.parse(fs.readFileSync(arq, "utf8")).server_password || "";
  } catch { return ""; }
}

export class Obs {
  constructor(cfg, porta, log, aoEvento) {
    this.cfg = cfg; this.porta = porta; this.log = log; this.aoEvento = aoEvento;
    this.ws = new OBSWebSocket();
    this.conectado = false;
    this.gravacao = { ativa: false, pausada: false, duracaoMs: 0, caminho: null };
    this.ws.on("ConnectionClosed", () => { if (this.conectado) this.log("OBS desconectado; tentando de novo..."); this.conectado = false; });
    this.ws.on("RecordStateChanged", (e) => this.aoEvento("gravacao", e));
    this.ws.on("RecordFileChanged", (e) => this.aoEvento("arquivo", e));
    this.loop();
  }

  async loop() {
    for (;;) {
      if (!this.conectado) {
        try {
          await this.ws.connect(this.cfg.url, this.cfg.senha || senhaDoObs() || undefined);
          this.conectado = true;
          this.log("OBS conectado.");
          await this.garantirSoundboard();
          await this.garantirSidechain();
        } catch { /* OBS fechado: tenta de novo */ }
      } else {
        try {
          const st = await this.ws.call("GetRecordStatus");
          Object.assign(this.gravacao, { ativa: st.outputActive, pausada: st.outputPaused, duracaoMs: st.outputDuration, bytes: st.outputBytes });
        } catch { /* ignora */ }
      }
      await new Promise((r) => setTimeout(r, this.conectado ? 1000 : 3000));
    }
  }

  url(u, canal = "M", agc = 1) { return `http://127.0.0.1:${this.porta}/source.html?u=${encodeURIComponent(u)}&c=${canal}&agc=${agc}`; }

  async fonteExiste(nome) {
    try { await this.ws.call("GetInputSettings", { inputName: nome }); return true; } catch { return false; }
  }

  async criarFonte(nome, url, faixas) {
    if (!this.conectado) return;
    if (!(await this.fonteExiste(nome))) {
      await this.ws.call("CreateInput", {
        sceneName: this.cfg.cena, inputName: nome, inputKind: "browser_source",
        inputSettings: { url, width: 64, height: 64, reroute_audio: true, shutdown: false, restart_when_active: false },
        sceneItemEnabled: true,
      });
      try { await this.ws.call("CreateSourceFilter", { sourceName: nome, filterName: "Limpeza de ruido", filterKind: "noise_suppress_filter_v2", filterSettings: { method: "rnnoise" } }); } catch { /* sem filtro */ }
      try { await this.ws.call("CreateSourceFilter", { sourceName: nome, filterName: "Limitador", filterKind: "limiter_filter", filterSettings: { threshold: -3 } }); } catch { /* sem filtro */ }
    } else {
      await this.ws.call("SetInputSettings", { inputName: nome, inputSettings: { url } });
    }
    const mapa = {}; for (let i = 1; i <= 6; i++) mapa[String(i)] = faixas.includes(i);
    await this.ws.call("SetInputAudioTracks", { inputName: nome, inputAudioTracks: mapa });
    await this.ws.call("SetInputAudioMonitorType", { inputName: nome, monitorType: "OBS_MONITORING_TYPE_NONE" });
  }

  async removerFonte(nome) {
    if (this.conectado && (await this.fonteExiste(nome))) await this.ws.call("RemoveInput", { inputName: nome });
  }

  async recarregarFonte(nome) {
    try { await this.ws.call("PressInputPropertiesButton", { inputName: nome, propertyName: "refreshnocache" }); return true; } catch { return false; }
  }

  async garantirSoundboard() {
    if (!(await this.fonteExiste("Soundboard"))) await this.criarFonte("Soundboard", this.url("soundboard", "M", 0), [1]);
  }

  // Fonte com a mistura das vozes, fora de todas as faixas: so serve de sidechain para o ducking.
  async garantirSidechain() {
    await this.criarFonte("Vozes (sidechain)", this.url("mix", "M", 0), []);
  }

  async aplicarDuck(duck) {
    if (!this.conectado) return;
    for (const fonte of duck.fontes) {
      const filtro = "Ducking (vozes)";
      const settings = { sidechain_source: "Vozes (sidechain)", threshold: duck.threshold, ratio: duck.ratio, attack_time: 6, release_time: 400, output_gain: 0 };
      try {
        await this.ws.call("CreateSourceFilter", { sourceName: fonte, filterName: filtro, filterKind: "compressor_filter", filterSettings: settings });
      } catch {
        try { await this.ws.call("SetSourceFilterSettings", { sourceName: fonte, filterName: filtro, filterSettings: settings }); } catch { /* fonte nao existe */ }
      }
      try { await this.ws.call("SetSourceFilterEnabled", { sourceName: fonte, filterName: filtro, filterEnabled: !!duck.ativo }); } catch { /* ignora */ }
    }
  }

  async volume(nome, db) { await this.ws.call("SetInputVolume", { inputName: nome, inputVolumeDb: db }); }
  async mudo(nome, m) { await this.ws.call("SetInputMute", { inputName: nome, inputMuted: m }); }
  async lerVolume(nome) {
    try { return (await this.ws.call("GetInputVolume", { inputName: nome })).inputVolumeDb; } catch { return null; }
  }

  async gravar(acao) {
    const req = { iniciar: "StartRecord", parar: "StopRecord", pausar: "PauseRecord", retomar: "ResumeRecord" }[acao];
    if (!req) throw new Error("Acao invalida.");
    await this.ws.call(req);
  }

  async fatiarAgora() { await this.ws.call("SplitRecordFile"); }
}

