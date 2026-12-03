import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { getApi, type Ev, type Header, type Hist, type Item, type Settings } from "./bridge";
import { I } from "./icons";
import { Tabs, EASE } from "./ui";
import { ACTIVE, Card, FailedRow } from "./Card";
import { SettingsSheet } from "./Settings";
import ShinyText from "./bits/ShinyText";
import CountUp from "./bits/CountUp";
import SpotlightCard from "./bits/SpotlightCard";
import Magnet from "./bits/Magnet";

type Api = Awaited<ReturnType<typeof getApi>>;
type Tab = "encontrados" | "baixando" | "historico";
const histIcon = (k: string) => (k === "audio" ? I.audio : k === "image" ? I.image : k === "playlist" || k === "board" ? I.stack : I.video);
const sameDay = (t: number) => new Date(t * 1000).toDateString() === new Date().toDateString();

function Section({ icon, title, count, children }: { icon: ReactNode; title: string; count: number; children: ReactNode }) {
  return (
    <motion.section layout className="sec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
      <header title={title}><span className="sec-ico">{icon}</span><span className="count">{count}</span></header>
      {children}
    </motion.section>
  );
}

function Onboarding() {
  const steps = [{ t: "Abra um vídeo", i: I.video }, { t: "Cartão aparece", i: I.image }, { t: "Baixe", i: I.down }];
  return (
    <div className="empty">
      <div className="orb"><i /><i /><i /><span className="orb-core">{I.down}</span></div>
      <p><ShinyText text="Copie, cole ou arraste um link" speed={2.8} color="#8b8b95" shineColor="#ffffff" /></p>
      <div className="steps">
        {steps.map((s, i) => (
          <motion.div key={s.t} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE, delay: 0.2 + i * 0.1 }}>
            <SpotlightCard className="step" spotlightColor="#8b5cf6"><span className="step-ico">{s.i}</span><b>{s.t}</b></SpotlightCard>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [api, setApi] = useState<Api | null>(null);
  const [items, setItems] = useState<Map<number, Item>>(new Map());
  const [header, setHeader] = useState<Header>({ state: "off", text: "Iniciando…", unseen: 0 });
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>("encontrados");
  const [link, setLink] = useState("");
  const [toast, setToast] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [full, setFull] = useState(false);
  const [wide, setWide] = useState(false);
  const [hist, setHist] = useState<Hist[] | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [focusCid, setFocusCid] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const toastT = useRef<number | undefined>(undefined);
  const dragDepth = useRef(0);
  const [failedRef] = useAutoAnimate<HTMLDivElement>();

  const say = useCallback((t: string) => { setToast(t); clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(""), 3200); }, []);
  const loadHist = useCallback((a: Api) => a.history().then(setHist), []);

  useEffect(() => {
    window.__bx = (evs: Ev[]) => {
      setItems((prev) => {
        let next: Map<number, Item> | null = null;
        for (const [ev, d] of evs) {
          if (ev === "item") { next ??= new Map(prev); next.set(d.cid, d); }
          if (ev === "remove") { next ??= new Map(prev); next.delete(d.cid); }
        }
        return next ?? prev;
      });
      for (const [ev, d] of evs) {
        if (ev === "header") setHeader(d);
        if (ev === "toast") { say(d.text); getApi().then(loadHist); }
        if (ev === "focus") { setTab("encontrados"); setFocusCid(d.cid); setTimeout(() => setFocusCid(null), 1600); }
      }
    };
    getApi().then(async (a) => {
      setApi(a);
      const st = await a.state();
      setItems(new Map(st.items.map((i) => [i.cid, i])));
      setHeader(st.header); setSettings(st.settings); setFull(st.fullscreen);
      loadHist(a);
    });
  }, [say, loadHist]);

  const fullscreen = useCallback(async () => { if (api) setFull(await api.toggle_fullscreen()); }, [api]);

  useEffect(() => {
    const check = () => {
      setWide(window.innerWidth >= 1040);
      setFull(window.innerWidth >= screen.width - 2 && window.innerHeight >= screen.height - 2);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // atalhos, colar e arrastar links
  useEffect(() => {
    const addText = (t: string) => api?.add_link(t).then((r) => (r.ok ? setTab("encontrados") : say(r.msg ?? "Link inválido")));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F11") { e.preventDefault(); fullscreen(); }
      if (e.key === "Escape" && showSettings) setShowSettings(false);
    };
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      const t = e.clipboardData?.getData("text");
      if (t) addText(t);
    };
    const onEnter = (e: DragEvent) => { e.preventDefault(); dragDepth.current++; setDrag(true); };
    const onLeave = () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDrag(false); };
    const onOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault(); dragDepth.current = 0; setDrag(false);
      const t = e.dataTransfer?.getData("text/uri-list") || e.dataTransfer?.getData("text/plain");
      if (t) addText(t);
    };
    window.addEventListener("keydown", onKey); window.addEventListener("paste", onPaste);
    window.addEventListener("dragenter", onEnter); window.addEventListener("dragleave", onLeave); window.addEventListener("dragover", onOver); window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("keydown", onKey); window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragenter", onEnter); window.removeEventListener("dragleave", onLeave); window.removeEventListener("dragover", onOver); window.removeEventListener("drop", onDrop);
    };
  }, [api, fullscreen, showSettings, say]);

  useEffect(() => { if (tab === "historico" && api) loadHist(api); }, [tab, api, loadHist]);

  const list = useMemo(() => [...items.values()].sort((a, b) => b.created - a.created), [items]);
  const failed = list.filter((i) => i.state === "failed" || (i.state === "idle" && !i.kind));
  const analyzing = list.filter((i) => i.state === "analyzing");
  const readyNew = list.filter((i) => i.state === "idle" && i.kind && !i.history);
  const readyOld = list.filter((i) => i.state === "idle" && i.kind && i.history);
  const working = list.filter((i) => ACTIVE.has(i.state) || i.state === "done");
  const activeCount = list.filter((i) => ACTIVE.has(i.state)).length;
  const foundCount = analyzing.length + readyNew.length + readyOld.length + failed.length;
  const doneToday = (hist ?? []).filter((h) => sameDay(h.when)).length;

  async function submit(text?: string) {
    if (!api) return;
    const t = (text ?? link).trim();
    if (!t) return;
    const r = await api.add_link(t);
    if (r.ok) { setLink(""); setTab("encontrados"); } else say(r.msg ?? "Não encontrei um link");
  }

  const grid = (arr: Item[], offset = 0) => (
    <div className="list">
      <AnimatePresence initial={false}>{api && arr.map((it, i) => <Card key={it.cid} it={it} api={api} focus={focusCid === it.cid} index={i + offset} />)}</AnimatePresence>
    </div>
  );

  const main = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
        {tab === "encontrados" && (foundCount === 0 ? <Onboarding /> : (
          <>
            {(analyzing.length > 0 || readyNew.length > 0) && (
              <Section icon={I.down} title="Prontos para baixar" count={analyzing.length + readyNew.length}>
                {grid([...analyzing, ...readyNew])}
              </Section>
            )}
            {readyOld.length > 0 && <Section icon={I.hist} title="Você já baixou" count={readyOld.length}>{grid(readyOld, analyzing.length + readyNew.length)}</Section>}
            {failed.length > 0 && (
              <Section icon={I.warn} title="Não deu certo" count={failed.length}>
                <div ref={failedRef} className="frows">{api && failed.map((it) => <FailedRow key={it.cid} it={it} api={api} />)}</div>
              </Section>
            )}
          </>
        ))}

        {tab === "baixando" && (working.length === 0 ? (
          <div className="empty small"><span className="orb-core flat">{I.down}</span></div>
        ) : grid(working))}

        {tab === "historico" && (hist == null ? <div className="list">{[0, 1, 2].map((i) => <div key={i} className="hrow"><span className="sk line" /></div>)}</div> : hist.length === 0 ? (
          <div className="empty small"><span className="orb-core flat">{I.hist}</span></div>
        ) : (
          <>
            <div className="list tight">
              {hist.map((h, i) => (
                <motion.button key={h.url} className={h.exists ? "hrow" : "hrow gone"} disabled={!h.exists} title={h.exists ? h.path : "O arquivo não existe mais"}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE, delay: Math.min(i, 10) * 0.03 }}
                  whileHover={h.exists ? { x: 3 } : undefined} onClick={() => api?.open_path(h.path)}>
                  <span className="hico">{histIcon(h.kind)}</span>
                  <span className="ht"><b>{h.title}</b><small>{new Date(h.when * 1000).toLocaleDateString("pt-BR")}{h.exists ? "" : " · arquivo apagado"}</small></span>
                  {h.exists && <span className="go-arrow">{I.folder}</span>}
                </motion.button>
              ))}
            </div>
            <div className="row end">
              {confirmClear ? (
                <><button className="icon" title="Voltar" aria-label="Voltar" onClick={() => setConfirmClear(false)}>{I.back}</button>
                  <button className="pill danger" title="Os arquivos ficam" onClick={async () => { await api?.clear_history(); setHist([]); setConfirmClear(false); }}>{I.broom}Esquecer tudo</button></>
              ) : <button className="icon" title="Limpar histórico (os arquivos ficam)" aria-label="Limpar histórico" onClick={() => setConfirmClear(true)}>{I.broom}</button>}
            </div>
          </>
        ))}
      </motion.div>
    </AnimatePresence>
  );

  return (
    <div className={`app${full ? " full" : ""}${wide ? " wide" : ""}`}>
      <header className="top-bar">
        <div className="brand">
          <span className="logo">{I.down}</span>
          <div>
            <h1>Download Tool</h1>
            <p className={`status ${header.state}`} title={header.text}><i className="dot" /><span>{header.short ?? header.text}</span></p>
          </div>
        </div>
        <div className="live-stats">
          <AnimatePresence>
            {activeCount > 0 && (
              <motion.span key="a" className="stat act" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
                <i className="dot live" /><b><CountUp to={activeCount} duration={0.5} /></b>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="actions">
          <button className="icon" title={full ? "Sair da tela cheia (F11)" : "Tela cheia (F11)"} onClick={fullscreen}>{full ? I.exitFull : I.full}</button>
          <button className="icon" title="Configurações" onClick={() => setShowSettings(true)}>{I.gear}</button>
        </div>
      </header>

      <div className="scroll">
        <div className="shell">
          <div className="col">
            <motion.form className="hero" onSubmit={(e) => { e.preventDefault(); submit(); }} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
              <SpotlightCard className="hero-in" spotlightColor="#8b5cf6">
                <span className="hero-ico">{I.link}</span>
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Cole um link" spellCheck={false}
                  onPaste={(e) => { const t = e.clipboardData.getData("text"); if (t) { e.preventDefault(); submit(t); } }} />
                <button type="button" className="icon" title="Colar o que você copiou" onClick={async () => api && submit(await api.clipboard())}>{I.paste}</button>
                <button type="submit" className="add-btn" title="Adicionar" aria-label="Adicionar" disabled={!link.trim()}>{I.plus}</button>
              </SpotlightCard>
            </motion.form>

            <div className="bar">
              <Tabs value={tab} onChange={setTab} items={[
                { key: "encontrados", label: "Encontrados", icon: I.scan, badge: foundCount },
                { key: "baixando", label: "Baixando", icon: I.down, badge: working.length, live: activeCount > 0 },
                { key: "historico", label: "Histórico", icon: I.hist },
              ]} />
              <span className="grow" />
              {tab !== "historico" && list.some((i) => !ACTIVE.has(i.state)) && (
                <button className="icon" title="Limpar a lista (não apaga arquivos)" onClick={() => api?.clear_finished()}>{I.broom}</button>
              )}
            </div>

            <main>{main}</main>
          </div>

          {wide && (
            <aside className="aside">
              <SpotlightCard className="panel" spotlightColor="#8b5cf6">
                <div className="kpis">
                  <div title="Baixados hoje"><span className="kico ok">{I.check}</span><b><CountUp to={doneToday} duration={0.8} /></b></div>
                  <div title="Em andamento"><span className="kico">{I.down}</span><b><CountUp to={activeCount} duration={0.6} /></b></div>
                  <div title="Prontos para baixar"><span className="kico">{I.list}</span><b><CountUp to={readyNew.length} duration={0.6} /></b></div>
                </div>
              </SpotlightCard>
              <SpotlightCard className="panel" spotlightColor="#8b5cf6">
                <div className="recent">
                  {(hist ?? []).slice(0, 6).map((h) => (
                    <button key={h.url} disabled={!h.exists} onClick={() => api?.open_path(h.path)} title={h.path}>
                      <span className="hico sm">{histIcon(h.kind)}</span><span className="rt">{h.title}</span>
                    </button>
                  ))}
                  {(hist ?? []).length === 0 && <span className="hico sm">{I.hist}</span>}
                </div>
              </SpotlightCard>
              {settings && <button className="pathchip big" title="Abrir a pasta de downloads" onClick={() => api?.open_out_dir()}>{I.folder}<span>{settings.out_dir}</span></button>}
            </aside>
          )}
        </div>
      </div>

      {!wide && settings && <footer><button className="pathchip" title="Abrir a pasta de downloads" onClick={() => api?.open_out_dir()}>{I.folder}<span>{settings.out_dir}</span></button></footer>}

      <AnimatePresence>
        {tab === "encontrados" && readyNew.length > 1 && (
          <motion.div key="fab" className="fab-wrap" initial={{ opacity: 0, y: 30, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.9 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}>
            <Magnet padding={50} magnetStrength={5}>
              <button className="fab" title={`Baixar os ${readyNew.length} prontos`} aria-label="Baixar todos" onClick={() => api?.download_all()}>{I.down}<b>{readyNew.length}</b></button>
            </Magnet>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {drag && (
          <motion.div key="drop" className="dropzone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <motion.div className="drop-card" initial={{ scale: 0.92 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 26 }}>
              <motion.span animate={{ y: [0, -8, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}>{I.down}</motion.span>
              
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSettings && settings && api && <SettingsSheet key="s" s={settings} api={api} onClose={() => setShowSettings(false)} onChange={setSettings} />}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" initial={{ opacity: 0, y: 12, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%", transition: { duration: 0.35, ease: EASE } }}
            exit={{ opacity: 0, y: 8, x: "-50%", transition: { duration: 0.25, ease: EASE } }}>
            <SpotlightCard className="toast-in">{I.check}{toast}</SpotlightCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
