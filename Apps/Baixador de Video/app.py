"""Download Tool — janela nova (pywebview + React).

O motor (análise de links, yt-dlp, conversão, organização, coleções, varredura
da página) continua todo no baixador.py; aqui só existe o controlador da janela
nova. A janela Tk antiga continua disponível: `pythonw baixador.py`.

Usa a mesma trava de instância única do baixador.py, então as duas janelas
nunca rodam ao mesmo tempo (brigariam pela área de transferência).
"""
import base64
import ctypes
import io
import json
import os
import queue
import re
import subprocess
import sys
import threading
import time
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import baixador as b  # noqa: E402

try:
    import webview  # noqa: E402
except ImportError:          # sem pywebview: abre a janela clássica
    webview = None

DIST = os.path.join(HERE, "web", "dist", "index.html")
# Modo de teste (só por variável de ambiente): roda ao lado da janela aberta,
# baixa numa pasta descartável e não grava histórico nem cria ícone na bandeja.
TEST_OUT = os.environ.get("BX_TEST_OUT")
COLLECTION_KINDS = ("playlist", "board")
SETTING_KEYS = {"monitor", "clipboard", "topmost", "scan_page", "tray", "parallel", "video_mode", "cookies_browser", "base_dir"}


# ---------------------------------------------------------------- utilitários

def thumb_url(pil, size=520):
    if pil is None:
        return None
    try:
        im = pil.copy()
        im.thumbnail((size, size))
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=84)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return None


def read_clipboard():
    """Texto da área de transferência via Win32 (sem Tk)."""
    if not b.IS_WIN:
        return None
    u, k = ctypes.windll.user32, ctypes.windll.kernel32
    u.GetClipboardData.restype = ctypes.c_void_p
    k.GlobalLock.restype = ctypes.c_void_p
    k.GlobalLock.argtypes = [ctypes.c_void_p]
    k.GlobalUnlock.argtypes = [ctypes.c_void_p]
    if not u.OpenClipboard(0):
        return None
    try:
        h = u.GetClipboardData(13)  # CF_UNICODETEXT
        if not h:
            return None
        p = k.GlobalLock(h)
        if not p:
            return None
        try:
            return ctypes.wstring_at(p)
        finally:
            k.GlobalUnlock(h)
    except Exception:
        return None
    finally:
        u.CloseClipboard()


PCT_RE = re.compile(r"(\d{1,3})\s*%")


# ---------------------------------------------------------------- controlador

class Controller:
    def __init__(self):
        self.cfg = b.load_config()
        self.history = b.load_history()
        self.ffmpeg = b.find_ffmpeg()
        self.window = None
        self.tray = None
        self.hidden = False
        self.fullscreen = False
        self.unseen = 0
        self.items = {}            # cid -> dict
        self.by_key = {}           # url normalizada -> cid
        self.failed = {}           # url -> monotonic de quando falhou
        self.ctls = {}             # cid -> JobCtl
        self.next_cid = 1
        self.next_token = 1
        self.meta_q = queue.Queue()
        self.job_q = queue.Queue()
        self.outbox = queue.Queue()
        self._run_cv = threading.Condition()
        self._running = 0
        self.lock = threading.RLock()
        # vigia do navegador
        self.fg_proc, self.fg_title = "", ""
        self.fg_key, self.fg_url = None, None
        self.last_browser_url = None
        self.last_browser_hwnd = None
        self.scan_base = ""
        self.page_changed_at = 0.0
        self.scanning = False
        self.last_clip = read_clipboard() or ""

    # ---------------------------------------------- envio para a interface
    def push(self, ev, data=None):
        self.outbox.put((ev, data))

    def _pump(self):
        while True:
            time.sleep(0.12)
            lote = []
            try:
                while len(lote) < 200:
                    lote.append(self.outbox.get_nowait())
            except queue.Empty:
                pass
            if not lote or self.window is None:
                continue
            # agrupa: o último estado de cada item basta
            ultimo, ordem = {}, []
            for ev, data in lote:
                chave = (ev, data.get("cid")) if ev == "item" and isinstance(data, dict) else (ev, len(ordem))
                if chave not in ultimo:
                    ordem.append(chave)
                ultimo[chave] = (ev, data)
            payload = json.dumps([ultimo[c] for c in ordem], ensure_ascii=False)
            try:
                self.window.evaluate_js(f"window.__bx && window.__bx({payload})")
            except Exception:
                pass

    def view(self, it):
        return {k: v for k, v in it.items() if k not in ("pil", "key", "token")}

    def emit(self, it):
        self.push("item", self.view(it))

    def header(self):
        """text = frase completa (dica ao passar o mouse); short = o que aparece na tela."""
        if not b.IS_WIN:
            st, txt, short = "off", "Detecção de janela só funciona no Windows", ""
        elif not self.cfg.get("monitor", True):
            st, txt, short = "off", "Vigia do navegador desligado", "vigia off"
        elif self.fg_proc in b.BROWSERS:
            st = "on"
            nome = b.app_label(self.fg_proc)
            txt = f"Lendo {nome} · {b.short(b.clean_title(self.fg_title), 48)}" + (" · varrendo a página" if self.scanning else "")
            short = nome
        elif self.fg_proc:
            st, txt, short = "warn", f"{b.app_label(self.fg_proc)} em primeiro plano · só links copiados", b.app_label(self.fg_proc)
        else:
            st, txt, short = "off", "Aguardando uma janela…", ""
        return {"state": st, "text": txt, "short": short, "unseen": self.unseen}

    def settings(self):
        return {
            **{k: self.cfg.get(k) for k in SETTING_KEYS},
            "out_dir": b.archive_dir(self.cfg.get("base_dir")),
            "base_dir_shown": self.cfg.get("base_dir") or b.downloads_dir(),
            "ffmpeg": bool(self.ffmpeg),
            "has_tray": bool(b.HAS_TRAY),
            "cookie_options": [{"label": l, "value": v} for l, v in b.COOKIE_OPTIONS],
        }

    # ---------------------------------------------- itens
    def history_entry(self, key):
        e = self.history.get(key)
        if e and e.get("path") and os.path.exists(e["path"]):
            return e
        return None

    def action_kind(self, it):
        if it["kind"] == "video" and self.cfg.get("video_mode") == "audio":
            return "audio"
        return it["kind"]

    def add(self, url, title="", source="addr"):
        key = b.norm_url(url)
        with self.lock:
            if key in self.by_key:
                cid = self.by_key[key]
                if source == "manual" and cid in self.items:
                    self.push("focus", {"cid": cid})
                return False
            falhou = self.failed.get(key)
            if falhou and time.monotonic() - falhou < 45 and source != "manual":
                return False
            if source == "scan" and self.history_entry(key):
                return False
            cid = self.next_cid
            self.next_cid += 1
            it = {"cid": cid, "url": url, "key": key, "title": title or "", "hint": title or "", "kind": None,
                  "meta": "", "thumb": None, "platform": b.platform_for_url(url), "state": "analyzing",
                  "progress": 0, "status": "", "path": None, "history": None, "source": source,
                  "created": time.time(), "token": 0}
            self.by_key[key] = cid
            if source != "scan":
                self.items[cid] = it
                self.emit(it)
            else:
                self.items[cid] = it  # varredura: só aparece quando a análise der certo
                it["hidden"] = True
        self.meta_q.put((cid, url, self.cfg.get("cookies_browser", "") or "", title))
        return True

    def _meta_ready(self, cid, meta):
        with self.lock:
            it = self.items.get(cid)
            if not it:
                return
            meta = meta or {}
            pil = meta.get("thumb")
            if not meta.get("kind") or (pil is None and it["source"] != "manual"):
                # análise incompleta: some (ou mostra o erro, se foi você que colou)
                self.failed[it["key"]] = time.monotonic()
                if it["source"] == "manual":
                    it.update(state="failed", status=meta.get("note") or "Não achei vídeo nem imagem nesse link")
                    self.emit(it)
                else:
                    self.by_key.pop(it["key"], None)
                    self.items.pop(cid, None)
                    self.push("remove", {"cid": cid})
                return
            partes = []
            kind = meta.get("kind")
            if kind == "playlist":
                partes.append("Playlist")
            elif kind == "board":
                partes.append("Pasta do Pinterest")
            if meta.get("uploader"):
                partes.append(b.short(meta["uploader"], 28))
            if meta.get("count"):
                partes.append(f"{meta['count']} itens")
            if meta.get("duration"):
                partes.append(b.fmt_duration(meta["duration"]))
            if kind == "image" and meta.get("size"):
                partes.append(meta["size"])
            if meta.get("height") and kind == "video":
                partes.append(f"até {meta['height']}p")
            if meta.get("note"):
                partes.append(meta["note"])
            it.update(kind=kind, title=b.short(meta.get("title") or it["hint"] or it["url"], 120),
                      meta=" · ".join(partes), thumb=thumb_url(pil), state="idle", hidden=False)
            h = self.history_entry(it["key"])
            if h:
                it["history"] = datetime.fromtimestamp(h.get("when", time.time())).strftime("%d/%m")
                it["path"] = h.get("path")
            self.emit(it)
            vivos = [c for c, x in self.items.items() if not x.get("hidden")]
            while len(vivos) > b.MAX_CARDS:
                velho = min(c for c in vivos if self.items[c]["state"] not in ("queued", "running", "paused"))
                self.dismiss(velho)
                vivos.remove(velho)
            if self.hidden:
                self.unseen += 1
                self._update_tray()
                self.push("header", self.header())

    def dismiss(self, cid):
        with self.lock:
            it = self.items.pop(cid, None)
            if not it:
                return
            self.by_key.pop(it["key"], None)
            ctl = self.ctls.pop(cid, None)
            if ctl:
                ctl.cancelled = True
                ctl.paused = False
        self.push("remove", {"cid": cid})

    def download(self, cid, kind=None):
        with self.lock:
            it = self.items.get(cid)
            if not it or it["state"] in ("queued", "running", "paused", "analyzing"):
                return
            k = kind if kind in ("video", "audio", "image", "gif") else self.action_kind(it)
            if it["kind"] in COLLECTION_KINDS:
                k = it["kind"]
            if not k:
                return
            ctl = b.JobCtl()
            token = self.next_token
            self.next_token += 1
            self.ctls[cid] = ctl
            it.update(state="queued", progress=0, status="na fila", token=token, dl_kind=k)
            self.emit(it)
        self.job_q.put((cid, token, ctl, it["url"], k, TEST_OUT or b.archive_dir(self.cfg.get("base_dir")),
                        self.cfg.get("cookies_browser", "") or "", self.ffmpeg, self.cfg.get("video_mode") == "audio"))

    def pause(self, cid):
        with self.lock:
            it, ctl = self.items.get(cid), self.ctls.get(cid)
            if not it or not ctl:
                return
            if it["state"] == "paused":
                ctl.paused = False
                it["state"] = it.get("resume_state", "running")
            elif it["state"] in ("queued", "running"):
                it["resume_state"] = it["state"]
                ctl.paused = True
                it["state"] = "paused"
            self.emit(it)

    def cancel(self, cid):
        with self.lock:
            it, ctl = self.items.get(cid), self.ctls.pop(cid, None)
            if ctl:
                ctl.cancelled = True
                ctl.paused = False
            if it:
                it.update(state="idle", progress=0, status="cancelado", token=-1)
                self.emit(it)

    # ---------------------------------------------- trabalhadores
    def _acquire(self):
        with self._run_cv:
            while self._running >= int(self.cfg.get("parallel", 2)):
                self._run_cv.wait(0.5)
            self._running += 1

    def _release(self):
        with self._run_cv:
            self._running -= 1
            self._run_cv.notify_all()

    def _job_event(self, cid, token, ev, data):
        with self.lock:
            it = self.items.get(cid)
            if not it or it.get("token") != token:
                return
            if ev in ("status", "log"):
                txt = str(data)
                m = PCT_RE.search(txt)
                if m:
                    it["progress"] = min(100, int(m.group(1)))
                if it["state"] == "queued":
                    it["state"] = "running"
                it["status"] = b.short(txt, 120)
            elif ev == "done":
                texto, path = data
                it.update(state="done", progress=100, status=texto.replace("✓ ", ""), path=path, history=datetime.now().strftime("%d/%m"))
                self.ctls.pop(cid, None)
                if not TEST_OUT:
                    self.history[it["key"]] = {"title": it["title"], "path": path, "kind": it.get("dl_kind") or it["kind"], "when": time.time()}
                    b.save_history(self.history)
                self.push("toast", {"text": f"Pronto: {b.short(it['title'], 60)}"})
            elif ev == "fail":
                it.update(state="failed", status=b.short(str(data), 200))
                self.ctls.pop(cid, None)
            self.emit(it)

    def _worker(self):
        while True:
            cid, token, ctl, url, kind, out_dir, cookies, ffmpeg, audio = self.job_q.get()

            def emit(evt, text, _c=cid, _t=token):
                self._job_event(_c, _t, "status" if evt in ("status", "log") else evt, text)

            try:
                ctl.checkpoint()
            except b.DownloadCancelled:
                continue
            self._acquire()
            try:
                if ctl.cancelled:
                    continue
                with self.lock:
                    it = self.items.get(cid)
                    if it and it.get("token") == token and it["state"] == "queued":
                        it.update(state="running", status="Conectando…")
                        self.emit(it)
                if kind in COLLECTION_KINDS:
                    salvos, falhas, pulados, total, pasta = b.do_collection_download(url, kind, out_dir, cookies, ffmpeg, emit, ctl, audio)
                    if ctl.cancelled:
                        continue
                    texto = f"{len(salvos) + pulados} de {total} em “{os.path.basename(pasta)}”" + (f" · {falhas} falharam" if falhas else "")
                    self._job_event(cid, token, "done", (texto, pasta))
                    continue
                salvos = b.do_download(url, kind, out_dir, cookies, ffmpeg, emit, ctl)
                if ctl.cancelled:
                    for s in salvos:
                        try:
                            os.remove(s)
                        except OSError:
                            pass
                    continue
                if salvos:
                    pasta = os.path.basename(os.path.dirname(salvos[0]))
                    self._job_event(cid, token, "done", (f"salvo em {pasta}", salvos[0]))
                else:
                    self._job_event(cid, token, "fail", "nada foi salvo")
            except b.DownloadCancelled:
                pass
            except Exception as exc:
                if not ctl.cancelled:
                    b.log_error(exc)
                    self._job_event(cid, token, "fail", b.friendly_error(exc))
            finally:
                self._release()

    def _meta_worker(self):
        while True:
            cid, url, cookies, titulo = self.meta_q.get()
            try:
                meta = b.analyze_link(url, cookies, titulo)
            except Exception as exc:
                b.log_error(exc)
                meta = {"kind": None, "note": b.short(str(exc), 80)}
            self._meta_ready(cid, meta)

    def _tick(self):
        while True:
            time.sleep(1.5)
            try:
                hwnd, proc, titulo, pid = b.foreground_window()
                if proc and pid != os.getpid() and proc != "msedgewebview2.exe":
                    self.fg_proc, self.fg_title = proc, titulo
                if self.cfg.get("monitor", True) and proc in b.BROWSERS and pid != os.getpid():
                    self.last_browser_hwnd = hwnd
                    self._check_browser(hwnd, titulo)
                if self.cfg.get("clipboard", True):
                    self._check_clipboard()
                self.push("header", self.header())
            except Exception:
                b.log_error()

    def _check_browser(self, hwnd, titulo):
        chave = (hwnd, titulo)
        if chave != self.fg_key:
            self.fg_key = chave
            self.fg_url = b.browser_address(hwnd)
        url = b.extract_url(self.fg_url or "")
        if not url or url == self.last_browser_url:
            return
        self.last_browser_url = url
        self.scan_base = url
        self.page_changed_at = time.monotonic()
        if b.is_media_page(url):
            self.add(url, b.clean_title(titulo))
        alvo = b.collection_target(url)
        if alvo:
            self.add(alvo, "")

    def _check_clipboard(self):
        texto = read_clipboard()
        if texto is None or texto == self.last_clip:
            return
        self.last_clip = texto
        url = b.extract_url(texto)
        if url:
            if b.is_media_page(url):
                self.add(url, "", source="clip")
            alvo = b.collection_target(url)
            if alvo:
                self.add(alvo, "", source="clip")

    def _scan_worker(self):
        ultima = 0.0
        while True:
            time.sleep(1.0)
            try:
                if not (b.IS_WIN and self.cfg.get("scan_page") and self.cfg.get("monitor", True) and self.last_browser_hwnd):
                    continue
                agora = time.monotonic()
                mudou = self.page_changed_at > ultima and agora - self.page_changed_at >= 2.5
                if not (agora - ultima >= 20 or (mudou and agora - ultima >= 3)):
                    continue
                ultima = agora
                self.scanning = True
                try:
                    urls, _ = b.scan_page_links(self.last_browser_hwnd, self.scan_base)
                finally:
                    self.scanning = False
                novos = 0
                for u in urls or []:
                    if novos >= 6:
                        break
                    if self.add(u, "", source="scan"):
                        novos += 1
            except Exception as exc:
                self.scanning = False
                b.log_error(exc)

    # ---------------------------------------------- janela e bandeja
    def _update_tray(self):
        if self.tray is not None:
            try:
                n = self.unseen
                self.tray.icon = b.tray_image(n)
                self.tray.title = f"{b.APP_NAME} · {n} novo{'s' if n > 1 else ''}" if n else b.APP_NAME
            except Exception:
                pass

    def setup_tray(self):
        if self.tray is not None or not b.HAS_TRAY or not self.cfg.get("tray", True):
            return
        try:
            menu = b.pystray.Menu(
                b.pystray.MenuItem("Abrir Download Tool", lambda i, m: self.show_window(), default=True),
                b.pystray.MenuItem("Sair", lambda i, m: self.quit()))
            self.tray = b.pystray.Icon("download_tool", b.tray_image(self.unseen), b.APP_NAME, menu)
            self.tray.run_detached()
        except Exception as exc:
            b.log_error(exc)
            self.tray = None

    def stop_tray(self):
        tray, self.tray = self.tray, None
        if self.hidden:
            self.show_window()
        try:
            if tray:
                tray.stop()
        except Exception:
            pass

    def show_window(self):
        if self.window is None:
            return
        try:
            self.window.show()
            self.window.restore()
        except Exception:
            pass
        self.hidden = False
        self.unseen = 0
        self._update_tray()
        self.push("header", self.header())

    def hide_window(self):
        if self.window is None or self.hidden:
            return
        self.window.hide()
        self.hidden = True
        try:
            if self.tray and not self.cfg.get("tray_avisado"):
                self.tray.notify("Continuo rodando aqui na bandeja. Clique no ícone para abrir.", b.APP_NAME)
                self.cfg["tray_avisado"] = True
                b.save_config(self.cfg)
        except Exception:
            pass

    def on_closing(self):
        if self.tray is not None and self.cfg.get("tray", True) and not getattr(self, "_quitting", False):
            threading.Thread(target=self.hide_window, daemon=True).start()
            return False
        return True

    def quit(self):
        self._quitting = True
        try:
            if self.tray:
                self.tray.stop()
        except Exception:
            pass
        try:
            self.window.destroy()
        except Exception:
            os._exit(0)

    def _escutar_abrir(self):
        if not b.IS_WIN or len(b._instance_handles) < 2:
            return
        try:
            k = b._k32()
            while True:
                if k.WaitForSingleObject(b._instance_handles[1], 0xFFFFFFFF) == 0:
                    self.show_window()
        except Exception:
            pass

    def start_threads(self):
        for _ in range(3):
            threading.Thread(target=self._worker, daemon=True).start()
        for _ in range(2):
            threading.Thread(target=self._meta_worker, daemon=True).start()
        for fn in (self._tick, self._scan_worker, self._escutar_abrir, self._pump):
            threading.Thread(target=fn, daemon=True).start()


# ---------------------------------------------------------------- API para o JavaScript

class Api:
    """Métodos chamados pela interface (window.pywebview.api.*)."""

    def __init__(self, ctl):
        self._c = ctl

    def state(self):
        c = self._c
        with c.lock:
            itens = [c.view(i) for i in c.items.values() if not i.get("hidden")]
        return {"items": itens, "header": c.header(), "settings": c.settings(), "fullscreen": c.fullscreen}

    def add_link(self, text):
        url = b.extract_url(text or "")
        if not url:
            return {"ok": False, "msg": "Não encontrei um link nesse texto."}
        alvo = b.collection_target(url)
        self._c.add(url, "", source="manual")
        if alvo and b.norm_url(alvo) != b.norm_url(url):
            self._c.add(alvo, "", source="manual")
        return {"ok": True}

    def clipboard(self):
        return read_clipboard() or ""

    def download(self, cid, kind=None):
        self._c.download(int(cid), kind)

    def download_all(self):
        with self._c.lock:
            ids = [cid for cid, it in self._c.items.items() if it["state"] == "idle" and not it.get("history") and not it.get("hidden")]
        for cid in ids:
            self._c.download(cid)
        return len(ids)

    def pause(self, cid):
        self._c.pause(int(cid))

    def cancel(self, cid):
        self._c.cancel(int(cid))

    def dismiss(self, cid):
        self._c.dismiss(int(cid))

    def clear_finished(self):
        with self._c.lock:
            ids = [cid for cid, it in self._c.items.items() if it["state"] in ("done", "failed", "idle") and not it.get("hidden")]
        for cid in ids:
            self._c.dismiss(cid)

    def open_path(self, path):
        if not path or not os.path.exists(path):
            return False
        if os.path.isdir(path):
            os.startfile(path)
        else:
            subprocess.Popen(["explorer", "/select,", os.path.normpath(path)])
        return True

    def open_out_dir(self):
        pasta = b.archive_dir(self._c.cfg.get("base_dir"))
        b.ensure_dirs(pasta)
        os.startfile(pasta)

    def choose_dir(self):
        r = self._c.window.create_file_dialog(webview.FOLDER_DIALOG, directory=self._c.cfg.get("base_dir") or b.downloads_dir())
        if not r:
            return None
        escolha = os.path.normpath(r[0] if isinstance(r, (list, tuple)) else r)
        return self.set_setting("base_dir", escolha)

    def set_setting(self, key, value):
        c = self._c
        if key not in SETTING_KEYS:
            return c.settings()
        if key == "parallel":
            value = max(1, min(3, int(value)))
        if key == "video_mode" and value not in ("video", "audio"):
            value = "video"
        if key == "cookies_browser" and value not in dict((v, l) for l, v in b.COOKIE_OPTIONS):
            value = ""
        c.cfg[key] = value
        b.save_config(c.cfg)
        if key == "topmost":
            try:
                c.window.on_top = bool(value)
            except Exception:
                pass
        if key == "tray":
            c.setup_tray() if value else c.stop_tray()
        if key == "base_dir":
            try:
                b.ensure_dirs(b.archive_dir(value))
            except OSError:
                pass
        with c._run_cv:
            c._run_cv.notify_all()
        c.push("header", c.header())
        return c.settings()

    def history(self):
        c = self._c
        itens = sorted(c.history.items(), key=lambda kv: kv[1].get("when", 0), reverse=True)[:400]
        return [{"url": u, "title": v.get("title"), "path": v.get("path"), "kind": v.get("kind"), "when": v.get("when", 0),
                 "exists": bool(v.get("path")) and os.path.exists(v.get("path"))} for u, v in itens]

    def clear_history(self):
        self._c.history = {}
        b.save_history({})
        return True

    def toggle_fullscreen(self):
        c = self._c
        c.window.toggle_fullscreen()
        c.fullscreen = not c.fullscreen
        return c.fullscreen

    def hide(self):
        self._c.hide_window()

    def classic(self):
        """Abre a janela Tk antiga (fecha esta para liberar a instância única)."""
        pyw = os.path.join(os.path.dirname(sys.executable), "pythonw.exe")
        subprocess.Popen([pyw if os.path.exists(pyw) else sys.executable, os.path.join(HERE, "baixador.py")], cwd=HERE)
        self._c.quit()


def main():
    if not TEST_OUT and not b.primeira_instancia():
        return
    b.definir_app_id()
    if webview is None or not os.path.exists(DIST):
        # sem pywebview ou sem a interface compilada: cai na janela clássica
        import tkinter as tk
        root = tk.Tk()
        b.App(root)
        root.mainloop()
        return
    c = Controller()
    api = Api(c)
    fullscreen = "--fullscreen" in sys.argv or c.cfg.get("start_fullscreen") is True
    c.fullscreen = fullscreen
    sw = 1920
    try:
        sw = ctypes.windll.user32.GetSystemMetrics(0)
    except Exception:
        pass
    c.window = webview.create_window(
        b.APP_NAME, url=DIST, js_api=api, width=600, height=780, x=max(sw - 640, 0), y=40,
        min_size=(460, 520), background_color="#111114", on_top=bool(c.cfg.get("topmost", True)),
        fullscreen=fullscreen, text_select=False)
    c.window.events.closing += c.on_closing
    c.start_threads()
    if not TEST_OUT:
        c.setup_tray()
    webview.start(http_server=True, private_mode=False, storage_path=os.path.join(HERE, ".webview"))


if __name__ == "__main__":
    main()
