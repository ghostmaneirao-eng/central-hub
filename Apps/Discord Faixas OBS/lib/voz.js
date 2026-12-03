// Bot do Discord: entra no canal, recebe um fluxo por pessoa, toca o soundboard e atende /som e /add.
import {
  Client, GatewayIntentBits, Events, SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} from "discord.js";
import {
  joinVoiceChannel, EndBehaviorType, VoiceConnectionStatus, entersState, createAudioPlayer,
  createAudioResource, StreamType, AudioPlayerStatus,
} from "@discordjs/voice";
import prism from "prism-media";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const POR_PAGINA = 20;

export class Voz {
  /** @param h { aoEntrar(id,nome), aoSair(id), aoPcm(id,buf), aoFalar(id,falando), log, sons, tocar(id) } */
  constructor(cfg, h) {
    this.cfg = cfg; this.h = h;
    this.pronto = false; this.conexao = null; this.player = createAudioPlayer();
    this.cliente = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });
    this.cliente.once(Events.ClientReady, () => this.iniciar().catch((e) => h.log("Discord: " + e.message)));
    this.cliente.on(Events.VoiceStateUpdate, (a, b) => this.mudancaVoz(a, b));
    this.cliente.on(Events.InteractionCreate, (i) => this.interacao(i).catch((e) => h.log("Interacao: " + e.message)));
    this.cliente.login(cfg.token).catch((e) => h.log("Login do bot falhou: " + e.message + " (confira o token no config.json)"));
  }

  async iniciar() {
    this.h.log(`Bot conectado como ${this.cliente.user.tag}.`);
    const guild = await this.cliente.guilds.fetch(this.cfg.guildId);
    await guild.commands.set([
      new SlashCommandBuilder().setName("som").setDescription("Abre o soundboard"),
      new SlashCommandBuilder().setName("add").setDescription("Adiciona um som ao soundboard")
        .addAttachmentOption((o) => o.setName("audio").setDescription("Arquivo de audio ou video").setRequired(true))
        .addStringOption((o) => o.setName("nome").setDescription("Nome do botao").setMaxLength(24)),
    ]);
    await this.entrar();
  }

  async entrar() {
    const guild = await this.cliente.guilds.fetch(this.cfg.guildId);
    const canal = await guild.channels.fetch(this.cfg.canalVozId);
    this.conexao = joinVoiceChannel({ channelId: canal.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
    this.conexao.subscribe(this.player);
    this.conexao.on(VoiceConnectionStatus.Disconnected, async () => {
      this.pronto = false;
      try {
        await Promise.race([entersState(this.conexao, VoiceConnectionStatus.Signalling, 5000), entersState(this.conexao, VoiceConnectionStatus.Connecting, 5000)]);
      } catch {
        this.h.log("Caiu do canal de voz; reconectando...");
        this.reconectar();
      }
    });
    await entersState(this.conexao, VoiceConnectionStatus.Ready, 30000);
    this.pronto = true;
    this.h.log(`No canal de voz: ${canal.name}`);
    this.conexao.receiver.speaking.on("start", (id) => this.ouvir(id));
    this.conexao.receiver.speaking.on("end", (id) => this.h.aoFalar(id, false));
    for (const [, m] of canal.members) if (!m.user.bot || !this.cfg.ignorarBots) this.h.aoEntrar(m.id, m.displayName);
  }

  /** Tenta voltar ao canal ate conseguir, esperando cada vez mais (3 s ... 60 s). */
  reconectar(tentativa = 1) {
    try { this.conexao?.destroy(); } catch { /* ja destruida */ }
    const espera = Math.min(60000, 3000 * 2 ** (tentativa - 1));
    clearTimeout(this.timerReconexao);
    this.timerReconexao = setTimeout(() => {
      this.entrar().catch((e) => {
        this.h.log(`Reconexao ${tentativa} falhou: ${e.message}`);
        this.reconectar(tentativa + 1);
      });
    }, espera);
  }

  ouvir(id) {
    const membro = this.cliente.guilds.cache.get(this.cfg.guildId)?.members.cache.get(id);
    if (id === this.cliente.user.id || (membro?.user.bot && this.cfg.ignorarBots)) return;
    this.h.aoFalar(id, true);
    if (this.conexao.receiver.subscriptions.has(id)) return;
    const opus = this.conexao.receiver.subscribe(id, { end: { behavior: EndBehaviorType.AfterSilence, duration: 400 } });
    const dec = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
    opus.pipe(dec).on("data", (pcm) => this.h.aoPcm(id, pcm)).on("error", () => {});
    opus.on("error", () => {});
  }

  mudancaVoz(antes, depois) {
    const alvo = this.cfg.canalVozId;
    if (depois.member?.user.bot && this.cfg.ignorarBots) return;
    if (depois.channelId === alvo && antes.channelId !== alvo) this.h.aoEntrar(depois.id, depois.member.displayName);
    if (antes.channelId === alvo && depois.channelId !== alvo) this.h.aoSair(antes.id);
  }

  tocarPcm(stream) {
    if (!this.pronto) return;
    this.player.play(createAudioResource(stream, { inputType: StreamType.Raw }));
  }
  parar() { this.player.stop(true); }
  get tocando() { return this.player.state.status === AudioPlayerStatus.Playing; }

  // ── /som: painel publico com botoes ────────────────────────────────────────
  painel(pagina = 0, usuario = null) {
    const sons = [...this.h.sons.dados.sons].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const total = Math.max(1, Math.ceil(sons.length / POR_PAGINA));
    pagina = Math.max(0, Math.min(pagina, total - 1));
    const lista = sons.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
    const linhas = [];
    for (let i = 0; i < lista.length; i += 5) {
      linhas.push(new ActionRowBuilder().addComponents(lista.slice(i, i + 5).map((s) =>
        new ButtonBuilder().setCustomId(`som:${s.id}`).setLabel(s.nome).setEmoji(s.emoji || "🔊")
          .setStyle(usuario && (s.favoritoDe || []).includes(usuario) ? ButtonStyle.Primary : ButtonStyle.Secondary))));
    }
    linhas.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`pag:${pagina - 1}`).setLabel("◀").setStyle(ButtonStyle.Secondary).setDisabled(pagina === 0),
      new ButtonBuilder().setCustomId("aleatorio").setLabel("Aleatório").setEmoji("🎲").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("parar").setLabel("Parar").setEmoji("⏹️").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`pag:${pagina + 1}`).setLabel("▶").setStyle(ButtonStyle.Secondary).setDisabled(pagina >= total - 1)));
    return { content: sons.length ? `**Soundboard** · página ${pagina + 1}/${total}` : "Nenhum som ainda. Use `/add` anexando um áudio.", components: sons.length ? linhas : [] };
  }

  async interacao(i) {
    if (i.isChatInputCommand() && i.commandName === "som") return i.reply(this.painel(0, i.user.id));
    if (i.isChatInputCommand() && i.commandName === "add") {
      await i.deferReply();
      const anexo = i.options.getAttachment("audio");
      const tmp = path.join(os.tmpdir(), `dfo_${Date.now()}_${anexo.name}`);
      fs.writeFileSync(tmp, Buffer.from(await (await fetch(anexo.url)).arrayBuffer()));
      try {
        const nome = i.options.getString("nome") || path.parse(anexo.name).name; // sem o prefixo dfo_<hora>_
        const som = await this.h.sons.adicionar(tmp, nome);
        this.h.tocar(som.id);
        return i.editReply(`Som **${som.nome}** adicionado. Ajuste o trecho e o emoji no painel da Central.`);
      } finally { fs.rmSync(tmp, { force: true }); }
    }
    if (!i.isButton()) return;
    const [tipo, valor] = i.customId.split(":");
    if (tipo === "pag") return i.update(this.painel(Number(valor), i.user.id));
    if (tipo === "parar") { this.h.parar(); return i.deferUpdate(); }
    if (tipo === "aleatorio") {
      const s = this.h.sons.dados.sons; if (s.length) this.h.tocar(s[Math.floor(Math.random() * s.length)].id);
      return i.deferUpdate();
    }
    if (tipo === "som") { this.h.tocar(valor); return i.deferUpdate(); }
  }
}

