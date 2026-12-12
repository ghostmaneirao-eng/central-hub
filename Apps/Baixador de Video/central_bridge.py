"""Ponte entre a Central e o Baixador.

Reaproveita as funções do baixador.py (análise de links, download, conversão
e organização em pastas) sem abrir a janela Tk. Fala com a Central por
linhas JSON no stdout:  {"ev": "status"|"log"|"meta"|"done"|"error"|..., ...}

Uso:
  python central_bridge.py config
  python central_bridge.py analyze <link>
  python central_bridge.py download <link> <video|audio|image|gif>
  python central_bridge.py history
  python central_bridge.py setdir <pasta>   (pasta de destino global; os arquivos vão para <pasta>/Download Tool - Archives)
  python central_bridge.py watch      (fica rodando: avisa os vídeos que aparecem no navegador e na área de transferência)

O watch também abre um servidor só em 127.0.0.1 (porta avisada em {"ev":"porta"}) que responde config, history,
analyze e setdir sem abrir um Python novo a cada pedido. Só aceita pedidos com o cabeçalho X-AEW-Client (a Central
manda; um site no navegador não consegue mandar sem a pré-checagem de CORS, que este servidor nunca libera).
"""
import base64
import ctypes
import io
import json
import os
import sys
import threading
import time
import traceback
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import baixador as b  # noqa: E402


def out(ev, **kw):
    print(json.dumps({"ev": ev, **kw}, ensure_ascii=False), flush=True)


def thumb_data_url(thumb):
    """Converte a miniatura (imagem PIL) em data URL pequena para a tela."""
    if thumb is None:
        return None
    try:
        im = thumb.copy()
        im.thumbnail((360, 360))
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=82)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return None


_ultimo_log = {}


def registrar_erro(onde):
    """Erro engolido pelo vigia vai para o diagnostico.log (no maximo 1 por minuto por lugar)."""
    agora = time.monotonic()
    if agora - _ultimo_log.get(onde, -999) < 60:
        return
    _ultimo_log[onde] = agora
    try:
        with open(b.DIAG_LOG, "a", encoding="utf-8") as f:
            f.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} [vigia:{onde}] {traceback.format_exc(limit=4)}\n")
    except OSError:
        pass


def registrar_historico(chave, item, espera=10.0):
    """Le, junta e grava o historico com uma trava em arquivo: dois downloads terminando juntos nao se apagam."""
    trava = b.HISTORY_PATH + ".lock"
    fim = time.monotonic() + espera
    fd = None
    while fd is None:
        try:
            fd = os.open(trava, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError:
            try:  # trava esquecida por um processo que morreu
                if time.time() - os.path.getmtime(trava) > 30:
                    os.remove(trava)
                    continue
            except OSError:
                pass
            if time.monotonic() > fim:
                break  # grava mesmo assim: perder a trava e melhor que perder o registro
            time.sleep(0.05)
    try:
        hist = b.load_history()
        hist[chave] = item
        b.save_history(hist)
    finally:
        if fd is not None:
            os.close(fd)
            try:
                os.remove(trava)
            except OSError:
                pass


def tamanho_ou_none(caminho):
    """Uma ida ao disco: tamanho do arquivo, ou None se nao existe mais."""
    try:
        return os.stat(caminho).st_size if caminho else None
    except OSError:
        return None


def resp_config(cfg):
    return {"ev": "config", "out_dir": b.archive_dir(cfg.get("base_dir")), "video_mode": cfg.get("video_mode", "video"),
            "ffmpeg": bool(b.find_ffmpeg()), "parallel": cfg.get("parallel", 2), "base_dir": cfg.get("base_dir", "")}


def resp_history():
    itens = sorted(b.load_history().items(), key=lambda kv: kv[1].get("when", 0), reverse=True)[:300]
    saida = []
    for u, v in itens:
        t = tamanho_ou_none(v.get("path"))
        saida.append({"url": u, **v, "exists": t is not None, "size": t or 0})
    return {"ev": "history", "items": saida}


def resp_analyze(url, cookies):
    try:
        meta = b.analyze_link(url, cookies) or {}
    except Exception as exc:
        return {"ev": "error", "msg": erro_legivel(exc, url)}
    return {"ev": "meta", "url": url, "kind": meta.get("kind"), "title": meta.get("title") or "", "uploader": meta.get("uploader") or "",
            "note": meta.get("note") or "", "duration": meta.get("duration"), "platform": b.platform_for_url(url),
            "thumb": thumb_data_url(meta.get("thumb"))}


def resp_setdir(cfg, pasta):
    pasta = (pasta or "").strip()
    if pasta and not os.path.isdir(pasta):
        return {"ev": "error", "msg": "essa pasta não existe"}
    cfg["base_dir"] = pasta
    b.save_config(cfg)
    return resp_config(cfg)


def servir(cfg):
    """Servidor local do vigia (thread). Devolve a porta."""
    class Pedido(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            if not self.headers.get("X-AEW-Client"):
                self.send_error(403)
                return
            u = urllib.parse.urlparse(self.path)
            q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
            try:
                if u.path == "/config":
                    r = resp_config(b.load_config())
                elif u.path == "/history":
                    r = resp_history()
                elif u.path == "/analyze":
                    url = b.extract_url(q.get("url", "")) or q.get("url", "")
                    r = resp_analyze(url, b.load_config().get("cookies_browser", "") or "")
                elif u.path == "/setdir":
                    r = resp_setdir(b.load_config(), q.get("path", ""))
                else:
                    self.send_error(404)
                    return
            except Exception as exc:  # noqa: BLE001
                registrar_erro("servidor")
                r = {"ev": "error", "msg": str(exc)}
            corpo = json.dumps(r, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(corpo)))
            self.end_headers()
            self.wfile.write(corpo)

    srv = ThreadingHTTPServer(("127.0.0.1", 0), Pedido)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


def erro_legivel(exc, url):
    try:
        return b.explain_error(exc, b.platform_for_url(url))
    except Exception:
        return str(exc)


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


def watch(cfg):
    """Vigia: a cada 1,5 s olha a janela da frente. Se for um navegador, lê a barra de endereço (aba aberta) e, de tempos em tempos, os links da página;
    também olha a área de transferência. Cada vídeo/post novo vira {"ev":"found"}; o estado vira {"ev":"watch"}. Nunca baixa nada sozinho."""
    visto = set()                      # urls já avisadas nesta sessão
    hist = set(b.load_history().keys())
    est = {"hwnd": None, "url": "", "mudou": 0.0, "last_state": None}
    trava = threading.Lock()

    def avisar(url, titulo, origem):
        with trava:
            chave = b.norm_url(url)
            if chave in visto:
                return False
            visto.add(chave)
        out("found", url=url, title=titulo or "", origem=origem, platform=b.platform_for_url(url), baixado=chave in hist)
        return True

    def varrer():
        ultima = 0.0
        while True:
            time.sleep(1.0)
            try:
                if not (b.IS_WIN and cfg.get("scan_page", True) and cfg.get("monitor", True) and est["hwnd"]):
                    continue
                agora = time.monotonic()
                mudou = est["mudou"] > ultima and agora - est["mudou"] >= 2.5
                if not (agora - ultima >= 20 or (mudou and agora - ultima >= 3)):
                    continue
                ultima = agora
                urls, _ = b.scan_page_links(est["hwnd"], est["url"])
                novos = 0
                for u in urls or []:
                    if novos >= 6:
                        break
                    if avisar(u, "", "pagina"):
                        novos += 1
            except Exception:
                registrar_erro("pagina")

    threading.Thread(target=varrer, daemon=True).start()
    last_clip = ""   # o que já estava copiado ao abrir também entra na lista
    fg_key = None
    while True:
        try:
            hwnd, proc, titulo, pid = b.foreground_window()
            if cfg.get("monitor", True) and proc in b.BROWSERS and pid != os.getpid():
                est["hwnd"] = hwnd
                chave = (hwnd, titulo)
                if chave != fg_key:
                    fg_key = chave
                    est["addr"] = b.browser_address(hwnd)
                url = b.extract_url(est.get("addr") or "")
                if url and url != est["url"]:
                    est["url"] = url
                    est["mudou"] = time.monotonic()
                    if b.is_media_page(url):
                        avisar(url, b.clean_title(titulo), "aba")
                    alvo = b.collection_target(url)
                    if alvo:
                        avisar(alvo, "", "aba")
                estado = ("navegador", b.app_label(proc), b.clean_title(titulo)[:60])
            elif not cfg.get("monitor", True):
                estado = ("desligado", "", "")
            else:
                estado = ("outro", b.app_label(proc) if proc else "", "")
            if estado != est["last_state"]:
                est["last_state"] = estado
                out("watch", state=estado[0], app=estado[1], title=estado[2])
            if cfg.get("clipboard", True):
                clip = read_clipboard()
                if clip is not None and clip != last_clip:
                    last_clip = clip
                    url = b.extract_url(clip)
                    if url:
                        if b.is_media_page(url):
                            avisar(url, "", "copiado")
                        alvo = b.collection_target(url)
                        if alvo:
                            avisar(alvo, "", "copiado")
        except Exception:
            registrar_erro("janela")
        time.sleep(1.5)


def main():
    if len(sys.argv) < 2:
        out("error", msg="comando ausente")
        return 2
    cmd = sys.argv[1]
    cfg = b.load_config()
    cookies = cfg.get("cookies_browser", "") or ""

    if cmd == "config":
        out(**resp_config(cfg))
        return 0

    if cmd == "setdir":
        r = resp_setdir(cfg, sys.argv[2] if len(sys.argv) > 2 else "")
        out(**r)
        return 0 if r["ev"] == "config" else 1

    if cmd == "watch":
        out("watch", state="iniciando", app="", title="")
        try:
            out("porta", port=servir(cfg))
        except OSError:
            registrar_erro("servidor")
        watch(cfg)
        return 0

    if cmd == "history":
        out(**resp_history())
        return 0

    if len(sys.argv) < 3:
        out("error", msg="link ausente")
        return 2
    url = b.extract_url(sys.argv[2]) or sys.argv[2].strip()

    if cmd == "analyze":
        r = resp_analyze(url, cookies)
        out(**r)
        return 0 if r["ev"] == "meta" else 1

    if cmd == "download":
        kind = sys.argv[3] if len(sys.argv) > 3 else "video"
        if kind == "video-max":  # arvore de opcoes: "Video na maxima qualidade"
            b.QUALIDADE_MAXIMA = True
            kind = "video"
        if kind not in ("video", "audio", "image", "gif"):
            out("error", msg=f"tipo não suportado aqui: {kind}. Use a janela clássica para coleções.")
            return 2
        # CENTRAL_BRIDGE_OUT: pasta de teste (não mexe nos seus arquivos nem no histórico)
        teste = os.environ.get("CENTRAL_BRIDGE_OUT")
        out_dir = teste or b.archive_dir(cfg.get("base_dir"))
        ffmpeg = b.find_ffmpeg()

        def emit(tipo, msg=""):
            out("status" if tipo == "status" else "log", msg=str(msg))

        try:
            salvos = b.do_download(url, kind, out_dir, cookies, ffmpeg, emit)
        except Exception as exc:
            out("error", msg=erro_legivel(exc, url))
            return 1
        if not salvos:
            out("error", msg="nada foi baixado")
            return 1
        if not teste:
            registrar_historico(b.norm_url(url), {"title": os.path.splitext(os.path.basename(salvos[0]))[0], "path": salvos[0], "kind": kind, "when": time.time()})
        try:
            tamanho = sum(os.path.getsize(f) for f in salvos if os.path.isfile(f))
        except OSError:
            tamanho = 0
        out("done", files=salvos, size=tamanho)
        return 0

    out("error", msg=f"comando desconhecido: {cmd}")
    return 2


if __name__ == "__main__":
    sys.exit(main())
