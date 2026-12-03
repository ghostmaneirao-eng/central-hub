// Ponte com o Python (pywebview). Fora do pywebview (npm run dev) usa dados de mentira.

export type State = "analyzing" | "idle" | "queued" | "running" | "paused" | "done" | "failed";
export interface Item {
  cid: number; url: string; title: string; kind: string | null; meta: string; thumb: string | null; platform: string;
  state: State; progress: number; status: string; path: string | null; history: string | null; source: string; created: number; dl_kind?: string;
}
export interface Header { state: "on" | "warn" | "off"; text: string; short?: string; unseen: number }
export interface Settings {
  monitor: boolean; clipboard: boolean; topmost: boolean; scan_page: boolean; tray: boolean; parallel: number;
  video_mode: "video" | "audio"; cookies_browser: string; base_dir: string; out_dir: string; base_dir_shown: string;
  ffmpeg: boolean; has_tray: boolean; cookie_options: { label: string; value: string }[];
}
export interface Hist { url: string; title: string; path: string; kind: string; when: number; exists: boolean }
export type Ev = [string, any];

interface PyApi {
  state(): Promise<{ items: Item[]; header: Header; settings: Settings; fullscreen: boolean }>;
  add_link(t: string): Promise<{ ok: boolean; msg?: string }>;
  clipboard(): Promise<string>;
  download(cid: number, kind?: string | null): Promise<void>;
  download_all(): Promise<number>;
  pause(cid: number): Promise<void>;
  cancel(cid: number): Promise<void>;
  dismiss(cid: number): Promise<void>;
  clear_finished(): Promise<void>;
  open_path(p: string): Promise<boolean>;
  open_out_dir(): Promise<void>;
  choose_dir(): Promise<Settings | null>;
  set_setting(k: string, v: unknown): Promise<Settings>;
  history(): Promise<Hist[]>;
  clear_history(): Promise<boolean>;
  toggle_fullscreen(): Promise<boolean>;
  classic(): Promise<void>;
}

declare global {
  interface Window { pywebview?: { api: PyApi }; __bx?: (evs: Ev[]) => void }
}

/** Espera o pywebview injetar a API (ou usa o mock no navegador). */
export function getApi(): Promise<PyApi> {
  if (window.pywebview?.api) return Promise.resolve(window.pywebview.api);
  return new Promise((res) => {
    let done = false;
    window.addEventListener("pywebviewready", () => { if (!done) { done = true; res(window.pywebview!.api); } });
    setTimeout(async () => { if (!done && !window.pywebview) { done = true; res((await import("./mock")).mockApi()); } }, 600);
  });
}
