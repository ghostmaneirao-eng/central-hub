// Só para ver a interface no navegador (npm run dev). No app de verdade quem responde é o Python.
import type { Item, Settings } from "./bridge";

const svgThumb = (h: number, t: string) =>
  "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${h},70%,55%)'/><stop offset='1' stop-color='hsl(${(h + 60) % 360},70%,30%)'/></linearGradient></defs><rect width='400' height='400' fill='url(#g)'/><text x='200' y='215' font-size='90' text-anchor='middle'>${t}</text></svg>`);

export function mockApi() {
  const items: Item[] = [
    { cid: 1, url: "https://youtu.be/x", title: "Como editar Reels em 5 minutos", kind: "video", meta: "Canal Edita · 4:12 · até 1080p", thumb: svgThumb(10, "🎬"), platform: "youtube", state: "idle", progress: 0, status: "", path: null, history: null, source: "addr", created: 1 },
    { cid: 2, url: "https://instagram.com/p/x", title: "Video by meu_cel_ta_travando_dayli", kind: "video", meta: "Instagram · 0:32", thumb: svgThumb(320, "📱"), platform: "instagram", state: "running", progress: 42, status: "Baixando 42%", path: null, history: null, source: "clip", created: 2 },
    { cid: 3, url: "https://pinterest.com/pin/x", title: "Motion Graphics Portfolio", kind: "image", meta: "1080×1350", thumb: svgThumb(200, "🖼️"), platform: "pinterest", state: "done", progress: 100, status: "salvo em imagens", path: "C:/x.jpg", history: "12/11", source: "addr", created: 3 },
    { cid: 4, url: "https://youtube.com/playlist?list=x", title: "South Park: The Stick of Truth", kind: "playlist", meta: "Playlist · 24 itens", thumb: svgThumb(260, "📚"), platform: "youtube", state: "idle", progress: 0, status: "", path: null, history: "08/11", source: "addr", created: 4 },
    { cid: 7, url: "https://youtu.be/y", title: "Entrevista completa com a Dra. Ana sobre o projeto", kind: "video", meta: "Canal Exemplo · 52:08 · até 1080p", thumb: svgThumb(30, "🎙️"), platform: "youtube", state: "paused", progress: 63, status: "Baixando 63%", path: null, history: null, source: "addr", created: 7 },
    { cid: 8, url: "https://tiktok.com/y", title: "Tutorial rápido de transição", kind: "video", meta: "TikTok · 0:21", thumb: svgThumb(175, "✨"), platform: "tiktok", state: "queued", progress: 0, status: "na fila", path: null, history: null, source: "clip", created: 8 },
    { cid: 5, url: "https://tiktok.com/x", title: "", kind: null, meta: "", thumb: null, platform: "tiktok", state: "analyzing", progress: 0, status: "", path: null, history: null, source: "addr", created: 5 },
    { cid: 6, url: "https://x.com/x", title: "Link sem mídia", kind: null, meta: "", thumb: null, platform: "twitter", state: "failed", progress: 0, status: "Não achei vídeo nem imagem nesse link", path: null, history: null, source: "manual", created: 6 },
  ];
  const settings: Settings = {
    monitor: true, clipboard: true, topmost: true, scan_page: true, tray: true, parallel: 2, video_mode: "video", cookies_browser: "",
    base_dir: "C:\\Users\\Ana\\Videos\\Downloads\\Editando", base_dir_shown: "C:\\Users\\Ana\\Videos\\Downloads\\Editando",
    out_dir: "C:\\Users\\Ana\\Videos\\Downloads\\Editando\\Download Tool - Archives", ffmpeg: true, has_tray: true,
    cookie_options: [{ label: "Nenhum (sem login)", value: "" }, { label: "Brave", value: "brave" }, { label: "Firefox", value: "firefox" }],
  };
  const push = (evs: [string, any][]) => window.__bx?.(evs);
  setInterval(() => {
    const it = items.find((i) => i.state === "running");
    if (it) { it.progress = Math.min(100, it.progress + 7); it.status = `Baixando ${it.progress}%`; if (it.progress >= 100) { it.state = "done"; it.status = "salvo em videos"; } push([["item", { ...it }]]); }
  }, 900);
  const set = (k: string, v: unknown) => { (settings as any)[k] = v; return Promise.resolve({ ...settings }); };
  return {
    state: async () => ({ items, header: { state: "on" as const, text: "Lendo Brave · Instagram • Fotos e vídeos", unseen: 0 }, settings, fullscreen: false }),
    add_link: async (t: string) => { const cid = Date.now(); const it: Item = { cid, url: t, title: "", kind: null, meta: "", thumb: null, platform: "youtube", state: "analyzing", progress: 0, status: "", path: null, history: null, source: "manual", created: cid }; push([["item", it]]); setTimeout(() => push([["item", { ...it, state: "idle", kind: "video", title: "Me at the zoo", meta: "jawed · 0:19", thumb: svgThumb(140, "🐘") }]]), 1400); return { ok: true }; },
    clipboard: async () => "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    download: async (cid: number) => { const it = items.find((i) => i.cid === cid); if (it) { it.state = "running"; it.progress = 0; push([["item", { ...it }]]); } },
    download_all: async () => 1,
    pause: async (cid: number) => { const it = items.find((i) => i.cid === cid); if (it) { it.state = it.state === "paused" ? "running" : "paused"; push([["item", { ...it }]]); } },
    cancel: async (cid: number) => { const it = items.find((i) => i.cid === cid); if (it) { it.state = "idle"; it.status = "cancelado"; push([["item", { ...it }]]); } },
    dismiss: async (cid: number) => push([["remove", { cid }]]),
    clear_finished: async () => undefined,
    open_path: async () => true,
    open_out_dir: async () => undefined,
    choose_dir: async () => ({ ...settings }),
    set_setting: set,
    history: async () => [
      { url: "a", title: "Som de Cartoon Correr e Cair - Efeitos Sonoros HD", path: "C:/a.mp3", kind: "audio", when: 1794400000, exists: true },
      { url: "b", title: "My Portfolio | Motion Graphics | Graphic Design", path: "C:/b.mp4", kind: "video", when: 1793793725, exists: true },
      { url: "c", title: "South Park: The Stick of Truth", path: "C:/c", kind: "playlist", when: 1793881050, exists: false },
    ],
    clear_history: async () => true,
    toggle_fullscreen: async () => { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); else await document.exitFullscreen?.(); return !!document.fullscreenElement; },
    classic: async () => undefined,
  };
}
