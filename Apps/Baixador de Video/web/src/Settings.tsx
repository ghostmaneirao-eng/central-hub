import { motion } from "motion/react";
import type { getApi, Settings } from "./bridge";
import { I } from "./icons";
import { EASE, Segmented, Switch } from "./ui";

type Api = Awaited<ReturnType<typeof getApi>>;

export function SettingsSheet({ s, api, onClose, onChange }: { s: Settings; api: Api; onClose: () => void; onChange: (s: Settings) => void }) {
  const set = async (k: string, v: unknown) => onChange(await api.set_setting(k, v));
  const Row = ({ t, d, k }: { t: string; d?: string; k: keyof Settings }) => (
    <div className="srow" title={d}><b>{t}</b><Switch on={!!s[k]} label={t} onChange={(v) => set(k, v)} /></div>
  );
  return (
    <>
      <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.4, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.35 } }} />
      <motion.aside className="sheet" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.4, ease: EASE } }} exit={{ x: 30, opacity: 0, transition: { duration: 0.3, ease: EASE } }}>
        <header><button className="icon" onClick={onClose} aria-label="Voltar" title="Voltar (Esc)">{I.back}</button><span className="sheet-ico">{I.gear}</span></header>

        <section>
          <h3>{I.folder}</h3>
          <div className="folder">
            <b title={s.out_dir}>{s.out_dir}</b>
            <div className="row"><button className="pill" onClick={async () => { const r = await api.choose_dir(); if (r) onChange(r); }}>Trocar…</button><button className="icon" title="Abrir a pasta" aria-label="Abrir a pasta" onClick={() => api.open_out_dir()}>{I.folder}</button></div>
          </div>
        </section>

        <section>
          <h3>{I.scan}</h3>
          <Row t="Ler o navegador" d="Mostra o vídeo da aba aberta" k="monitor" />
          <Row t="Varrer a página" d="A cada 20 s: feeds do Instagram, Pinterest…" k="scan_page" />
          <Row t="Links copiados" d="Detecta o Ctrl+C em qualquer lugar" k="clipboard" />
        </section>

        <section>
          <h3>{I.down}</h3>
          <div className="srow"><b title="Como baixar vídeos">{I.video}</b><Segmented value={s.video_mode} onChange={(v) => set("video_mode", v)} options={[{ v: "video", l: "Vídeo MP4" }, { v: "audio", l: "Áudio MP3" }]} /></div>
          <div className="srow"><b title="Downloads ao mesmo tempo">{I.list}</b><Segmented value={s.parallel} onChange={(v) => set("parallel", v)} options={[{ v: 1, l: "1" }, { v: 2, l: "2" }, { v: 3, l: "3" }]} /></div>
          <div className="srow col" title="Só se o site pedir login (Instagram, TikTok). Feche esse navegador antes de baixar."><b>Login do navegador</b>
            <div className="chips">{s.cookie_options.map((o) => <button key={o.value} className={o.value === s.cookies_browser ? "chip sel" : "chip"} onClick={() => set("cookies_browser", o.value)}>{o.label}</button>)}</div></div>
          <div className={s.ffmpeg ? "note ok" : "note warn"} title={s.ffmpeg ? "Qualidade máxima e conversões ativas" : "Sem MP3 nem junção em máxima qualidade. Instale: winget install Gyan.FFmpeg"}>{s.ffmpeg ? I.check : I.warn}FFmpeg</div>
        </section>

        <section>
          <h3>{I.window}</h3>
          <Row t="Sempre no topo" k="topmost" />
          {s.has_tray && <Row t="Fechar vai para a bandeja" d="Continua detectando links em segundo plano" k="tray" />}
          <div className="srow" title="A versão antiga, em Tkinter"><b>Janela clássica</b><button className="icon" aria-label="Abrir a janela clássica" onClick={() => api.classic()}>{I.window}</button></div>
        </section>
      </motion.aside>
    </>
  );
}
