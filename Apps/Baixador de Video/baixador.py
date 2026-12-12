#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Download Tool

- Fica de canto e observa o navegador que você está usando e os links que você copia.
- Cada vídeo/post de YouTube, Instagram, TikTok, Kwai, X/Twitter ou Pinterest
  entra sozinho na lista "Encontrados".
- Cada item tem um único botão: baixa o que o link é (vídeo -> MP4, imagem -> JPG,
  áudio -> MP3), sempre na maior qualidade disponível.
- Tudo é salvo em "Download Tool - Archives" (por padrão dentro de Downloads), já
  dividido em: imagens/, videos/, audios/.
- As opções ficam na engrenagem (canto superior direito).
"""

import ctypes
import html
import io
import json
import math
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import uuid
from datetime import datetime
from urllib.parse import parse_qs, quote, unquote, urljoin, urlparse

import tkinter as tk
from tkinter import filedialog, messagebox, ttk

try:
    import requests
    import yt_dlp
    from PIL import Image, ImageFilter, ImageDraw, ImageFont
except ImportError as exc:  # falta alguma biblioteca
    if os.environ.get("BAIXADOR_SEM_JANELA"):  # testes: o erro aparece no terminal, sem janela travando
        raise
    _root = tk.Tk()
    _root.withdraw()
    messagebox.showerror(
        "Biblioteca faltando",
        f"Falta a biblioteca: {exc.name}\n\nRode o Iniciar.bat para instalar tudo.",
    )
    sys.exit(1)


# ---------------------------------------------------------------- constantes

APP_NAME = "Download Tool"
ARCHIVE_DIRNAME = "Download Tool - Archives"

IS_WIN = os.name == "nt"
APP_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(APP_DIR, "config.json")
ERROR_LOG = os.path.join(APP_DIR, "erros.log")
DIAG_LOG = os.path.join(APP_DIR, "diagnostico.log")
ICON_PATH = os.path.join(APP_DIR, "icone.ico")
APP_ID = "Central.DownloadTool"
CREATE_NO_WINDOW = 0x08000000 if IS_WIN else 0
MAX_CARDS = 40
QUALIDADE_MAXIMA = False  # a ponte liga para o tipo "video-max" (resolucao maxima em vez de H.264)

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

PASTA_IMAGENS = "imagens"
PASTA_VIDEOS = "videos"
PASTA_AUDIOS = "audios"
PASTA_OUTROS = "outros"
SUBPASTAS = (PASTA_IMAGENS, PASTA_VIDEOS, PASTA_AUDIOS)

EXT_VIDEO = {"mp4", "mkv", "webm", "mov", "avi", "flv", "3gp", "m4v", "ts", "wmv"}
EXT_AUDIO = {"mp3", "m4a", "wav", "ogg", "oga", "opus", "aac", "flac", "wma", "weba"}
EXT_IMAGEM = {"jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff"}
LINK_VIDEO = {"mp4", "webm", "mov", "mkv", "m4v", "avi"}
LINK_AUDIO = {"mp3", "m4a", "wav", "ogg", "flac", "aac", "opus"}
LINK_IMAGEM = {"jpg", "jpeg", "png", "webp", "gif", "bmp"}

PLATAFORMAS = {
    "youtube": ("YouTube", r"(^|\.)(youtube\.com|youtu\.be)$", "#ff4d4d"),
    "instagram": ("Instagram", r"(^|\.)instagram\.com$", "#e1306c"),
    "tiktok": ("TikTok", r"(^|\.)tiktok\.com$", "#25f4ee"),
    "kwai": ("Kwai", r"(^|\.)(kwai\.com|kwai-video\.com|kwai\.link|kw\.ai)$", "#ff8a00"),
    "twitter": ("X / Twitter", r"(^|\.)(twitter\.com|x\.com)$", "#1d9bf0"),
    "pinterest": ("Pinterest", r"(^|\.)(pinterest\.[a-z.]+|pin\.it)$", "#e60023"),
}
BADGE_DARK_TEXT = {"tiktok", "kwai"}
VIDEO_FIRST = {"youtube", "tiktok", "kwai"}
LOGIN_HINTS = ("login", "sign in", "cookies", "private", "authenticat",
               "rate-limit", "rate limit", "confirm you")

BTN_LABEL = {"video": "Baixar vídeo", "audio": "Baixar áudio", "image": "Baixar imagem", "gif": "Baixar GIF",
             "playlist": "Baixar playlist", "board": "Baixar pasta"}
TYPE_LABEL = {"video": "vídeo", "audio": "áudio", "image": "imagem", "gif": "GIF",
              "playlist": "playlist", "board": "pasta"}

BROWSER_NAMES = {
    "brave.exe": "Brave", "chrome.exe": "Chrome", "msedge.exe": "Edge",
    "firefox.exe": "Firefox", "opera.exe": "Opera", "opera_gx.exe": "Opera GX",
    "vivaldi.exe": "Vivaldi",
}
BROWSERS = set(BROWSER_NAMES)

COOKIE_OPTIONS = [
    ("Nenhum (sem login)", ""),
    ("Brave", "brave"),
    ("Chrome", "chrome"),
    ("Edge", "edge"),
    ("Firefox", "firefox"),
    ("Opera", "opera"),
    ("Vivaldi", "vivaldi"),
]
VIDEO_MODE_OPTIONS = [("Vídeo (MP4)", "video"), ("Só o áudio (MP3)", "audio")]

URL_RE = re.compile(r"https?://[^\s<>\"']+", re.I)
BARE_URL_RE = re.compile(r"^(www\.|m\.)?[\w.-]+\.[a-z]{2,}/\S*$", re.I)
IMG_META_PATTERNS = [
    r'<meta[^>]+property=["\']og:image(?::secure_url)?["\'][^>]+content=["\']([^"\']+)["\']',
    r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image(?::secure_url)?["\']',
    r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
    r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']twitter:image["\']',
]
TITLE_SUFFIX_RE = re.compile(
    r"\s+[-–—|]\s+(Brave|Google Chrome|Microsoft.?\s?Edge|Mozilla Firefox|Opera( GX)?|Vivaldi|"
    r"YouTube|Instagram|TikTok|Kwai|X|Twitter|Pinterest)\s*$", re.I)

BG = "#0e0e12"
SURFACE = "#17171d"
SURFACE2 = "#22222b"
BORDER = "#2f2f3b"
FG = "#ececf1"
MUTED = "#8b8b9a"
ACCENT = "#8b6cff"
ACCENT_H = "#a48dff"
OK = "#3ddc97"
ERR = "#ff6b6b"
WARN = "#ffcf5c"


# ---------------------------------------------------------------- pastas e configuração

class _GUID(ctypes.Structure):
    _fields_ = [("Data1", ctypes.c_ulong), ("Data2", ctypes.c_ushort),
                ("Data3", ctypes.c_ushort), ("Data4", ctypes.c_ubyte * 8)]


def downloads_dir():
    padrao = os.path.join(os.path.expanduser("~"), "Downloads")
    if not IS_WIN:
        return padrao
    try:
        u = uuid.UUID("374DE290-123F-4565-9164-39C4925E467B")
        guid = _GUID(u.time_low, u.time_mid, u.time_hi_version,
                     (ctypes.c_ubyte * 8)(*u.bytes[8:]))
        ptr = ctypes.c_wchar_p()
        if ctypes.windll.shell32.SHGetKnownFolderPath(
                ctypes.byref(guid), 0, None, ctypes.byref(ptr)) == 0:
            caminho = ptr.value
            ctypes.windll.ole32.CoTaskMemFree(ptr)
            if caminho:
                return caminho
    except Exception:
        pass
    return padrao


def archive_dir(base_dir):
    return os.path.join(base_dir or downloads_dir(), ARCHIVE_DIRNAME)


def load_config():
    cfg = {
        "base_dir": "",
        "monitor": True,
        "clipboard": True,
        "topmost": True,
        "cookies_browser": "",
        "video_mode": "video",
        "compact": False,
        "scan_page": True,
        "parallel": 2,
        "tray": True,
    }
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            salvo = json.load(f)
        for chave in cfg:
            if chave in salvo:
                cfg[chave] = salvo[chave]
    except ValueError:
        guardar_corrompido(CONFIG_PATH)  # o próximo save_config apagaria o que dava para salvar
    except OSError:
        pass
    return cfg


def guardar_corrompido(caminho):
    try:
        shutil.copyfile(caminho, caminho + ".bak")
    except OSError:
        pass


def gravar_json(caminho, dados, **kw):
    """Grava num temporário próprio (por processo e thread) e troca de uma vez."""
    tmp = f"{caminho}.{os.getpid()}.{threading.get_ident()}.tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(dados, f, ensure_ascii=False, **kw)
        os.replace(tmp, caminho)
    except OSError:
        try:
            os.remove(tmp)
        except OSError:
            pass


def save_config(cfg):
    gravar_json(CONFIG_PATH, cfg, indent=2)


def log_error(exc=None):
    try:
        with open(ERROR_LOG, "a", encoding="utf-8") as f:
            f.write(f"\n[{datetime.now():%Y-%m-%d %H:%M:%S}]\n")
            f.write(traceback.format_exc() if exc is None else "".join(
                traceback.format_exception(type(exc), exc, exc.__traceback__)))
    except OSError:
        pass


def find_ffmpeg():
    local = os.path.join(APP_DIR, "ffmpeg.exe" if IS_WIN else "ffmpeg")
    if os.path.isfile(local):
        return local
    return shutil.which("ffmpeg")


# ---------------------------------------------------------------- detecção de link

def extract_url(text):
    if not text:
        return None
    text = text.strip()
    m = URL_RE.search(text)
    if m:
        return m.group(0).rstrip(".,);")
    if BARE_URL_RE.match(text):
        return "https://" + text
    return None


def platform_for_url(url):
    try:
        host = (urlparse(url).hostname or "").lower()
    except ValueError:
        return None
    for key, (_name, host_re, _cor) in PLATAFORMAS.items():
        if re.search(host_re, host):
            return key
    return None


def kind_from_extension(url):
    try:
        caminho = urlparse(url).path.lower()
    except ValueError:
        return None
    ext = caminho.rsplit(".", 1)[-1] if "." in caminho.rsplit("/", 1)[-1] else ""
    if ext in LINK_VIDEO:
        return "video"
    if ext in LINK_AUDIO:
        return "audio"
    if ext in LINK_IMAGEM:
        return "image"
    return None


GIF_HOSTS = r"(^|\.)(giphy\.com|gph\.is|tenor\.com|tenor\.co)$"


def is_gif_url(url):
    """GIF direto (.gif/.gifv) ou página do Giphy/Tenor."""
    try:
        u = urlparse(url)
    except ValueError:
        return False
    host = (u.hostname or "").lower()
    caminho = (u.path or "").lower()
    if caminho.endswith((".gif", ".gifv")):
        return True
    if re.search(GIF_HOSTS, host):
        return host.startswith("media") or "/gifs/" in caminho or "/view/" in caminho or "/media/" in caminho or host == "gph.is"
    return False


def is_media_page(url):
    if is_gif_url(url) or kind_from_extension(url):
        return True
    plat = platform_for_url(url)
    if not plat:
        return False
    try:
        u = urlparse(url)
    except ValueError:
        return False
    host = (u.hostname or "").lower()
    path = u.path or "/"
    if plat == "youtube":
        if host.endswith("youtu.be"):
            return len(path) > 1
        return ((path.startswith("/watch") and "v=" in u.query)
                or path.startswith(("/shorts/", "/live/", "/embed/")))
    if plat == "instagram":
        # precisa de um código depois de /p/, /reel/…: "/reels/" sozinho é só o feed
        return bool(re.match(r"^/(p|reel|reels|tv)/[\w-]{5,}", path)
                    or re.match(r"^/stories/[^/]+/\d+", path)
                    or re.match(r"^/[^/]+/(p|reel)/[\w-]{5,}", path))
    if plat == "tiktok":
        return ("/video/" in path or "/photo/" in path
                or host.startswith(("vm.", "vt.")) or path.startswith("/t/"))
    if plat == "kwai":
        return len(path) > 1
    if plat == "twitter":
        return "/status/" in path
    if plat == "pinterest":
        return path.startswith("/pin/") or host == "pin.it"
    return False


# ---- coleções inteiras: playlist do YouTube e pasta (board) do Pinterest

PINTEREST_RESERVADOS = {
    "pin", "search", "ideas", "today", "explore", "business", "settings", "shop", "topics",
    "news_hub", "videos", "login", "_", "discover", "following", "about", "careers", "help",
    "policy", "resource", "oauth", "lite", "ads", "creators", "download", "notifications",
    "pin-builder", "pin-creation-tool", "ideas-hub", "homefeed", "password", "signup",
}
PINTEREST_NAO_PASTA = {"_created", "_saved", "_pins", "pins", "boards", "followers",
                       "following", "_tools", "_shop"}


def playlist_id(url):
    """ID da playlist do YouTube no link (ignora os 'mixes' infinitos que começam com RD)."""
    try:
        consulta = parse_qs(urlparse(url).query)
    except ValueError:
        return None
    lid = (consulta.get("list") or [""])[0]
    if not lid or (lid.startswith("RD") and not lid.startswith("RDCLAK")):
        return None
    if lid in ("LL", "WL") or re.fullmatch(r"[\w-]{10,}", lid):
        return lid
    return None


def collection_kind(url):
    """'playlist' (YouTube) ou 'board' (pasta do Pinterest) quando o link é uma coleção inteira."""
    plat = platform_for_url(url)
    try:
        u = urlparse(url)
    except ValueError:
        return None
    caminho = (u.path or "/").rstrip("/")
    if plat == "youtube":
        if caminho == "/playlist" and playlist_id(url):
            return "playlist"
        return None
    if plat == "pinterest":
        if (u.hostname or "").lower() == "pin.it":
            return None
        partes = [unquote(p) for p in caminho.split("/") if p]
        if (len(partes) == 2 and partes[0].lower() not in PINTEREST_RESERVADOS
                and partes[1].lower() not in PINTEREST_NAO_PASTA):
            return "board"
    return None


def collection_target(url):
    """Link da coleção a oferecer para esta página: a própria, ou a playlist de um vídeo dela."""
    if collection_kind(url):
        return url
    if platform_for_url(url) == "youtube":
        lid = playlist_id(url)
        if lid and urlparse(url).path.startswith("/watch"):
            return f"https://www.youtube.com/playlist?list={lid}"
    return None


def nome_da_colecao(url):
    if platform_for_url(url) == "youtube":
        return f"Playlist {playlist_id(url) or ''}".strip()
    partes = [p for p in urlparse(url).path.split("/") if p]
    slug = unquote(partes[-1]) if partes else "Coleção"
    return re.sub(r"[-_]+", " ", slug).strip().title() or "Coleção"


_instance_handles = []


def _k32():
    k = ctypes.WinDLL("kernel32", use_last_error=True)
    k.CreateMutexW.restype = ctypes.c_void_p
    k.CreateMutexW.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_wchar_p]
    k.CreateEventW.restype = ctypes.c_void_p
    k.CreateEventW.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_wchar_p]
    k.OpenEventW.restype = ctypes.c_void_p
    k.OpenEventW.argtypes = [ctypes.c_uint32, ctypes.c_int, ctypes.c_wchar_p]
    k.SetEvent.argtypes = [ctypes.c_void_p]
    k.WaitForSingleObject.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    k.CloseHandle.argtypes = [ctypes.c_void_p]
    return k


def primeira_instancia():
    """True se esta é a primeira janela; senão pede à que já está aberta para aparecer."""
    if not IS_WIN:
        return True
    try:
        k = _k32()
        mutex = k.CreateMutexW(None, 0, "Local\\DownloadTool_Instancia")
        if ctypes.get_last_error() == 183:          # ERROR_ALREADY_EXISTS
            ev = k.OpenEventW(0x0002, 0, "Local\\DownloadTool_Abrir")
            if ev:
                k.SetEvent(ev)
                k.CloseHandle(ev)
            return False
        _instance_handles.append(mutex)
        _instance_handles.append(k.CreateEventW(None, 0, 0, "Local\\DownloadTool_Abrir"))
    except Exception:
        pass
    return True


def definir_app_id():
    """Faz a barra de tarefas usar o ícone do app (e não o do Python)."""
    if IS_WIN:
        try:
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
        except Exception:
            pass


def aplicar_icone(root):
    if not os.path.exists(ICON_PATH):
        try:
            import gerar_icone
            gerar_icone.gerar(APP_DIR)
        except Exception:
            return
    try:
        root.iconbitmap(default=ICON_PATH)
    except tk.TclError:
        pass


def norm_url(url):
    """Chave canônica para impedir o mesmo link de entrar mais de uma vez."""
    try:
        parsed = urlparse(url.strip())
        scheme = (parsed.scheme or "https").lower()
        host = (parsed.hostname or "").lower()
        if host.startswith("www."):
            host = host[4:]
        port = parsed.port
        netloc = host
        if port and not ((scheme == "https" and port == 443) or
                         (scheme == "http" and port == 80)):
            netloc += f":{port}"
        path = parsed.path.rstrip("/") or "/"
        # Fragmentos não mudam o conteúdo; mantém query pois pode conter o ID da mídia.
        query = "&".join(sorted(parsed.query.split("&"))) if parsed.query else ""
        return parsed._replace(scheme=scheme, netloc=netloc, path=path,
                               query=query, fragment="").geturl()
    except Exception:
        return url.strip().rstrip("/").lower()


def app_label(proc):
    if not proc:
        return "—"
    if proc in BROWSER_NAMES:
        return BROWSER_NAMES[proc]
    nome = proc[:-4] if proc.endswith(".exe") else proc
    return nome.replace("_", " ").replace("-", " ").title()


def clean_title(title):
    title = (title or "").strip()
    for _ in range(3):
        novo = TITLE_SUFFIX_RE.sub("", title)
        if novo == title:
            break
        title = novo
    return title


def fmt_duration(seconds):
    if not seconds:
        return ""
    seconds = int(seconds)
    h, rest = divmod(seconds, 3600)
    m, s = divmod(rest, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def short(text, limit):
    text = text or ""
    return text if len(text) <= limit else text[: limit - 1] + "…"


# ---------------------------------------------------------------- janela ativa (Windows)

if IS_WIN:
    _user32 = ctypes.windll.user32
    _kernel32 = ctypes.windll.kernel32
    _kernel32.OpenProcess.restype = ctypes.c_void_p
    _kernel32.OpenProcess.argtypes = [ctypes.c_ulong, ctypes.c_int, ctypes.c_ulong]
    _kernel32.QueryFullProcessImageNameW.argtypes = [
        ctypes.c_void_p, ctypes.c_ulong, ctypes.c_wchar_p, ctypes.POINTER(ctypes.c_ulong)]
    _kernel32.CloseHandle.argtypes = [ctypes.c_void_p]


def _process_name(pid):
    handle = _kernel32.OpenProcess(0x1000, False, pid)
    if not handle:
        return ""
    try:
        size = ctypes.c_ulong(1024)
        buf = ctypes.create_unicode_buffer(1024)
        _kernel32.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size))
        return os.path.basename(buf.value).lower()
    finally:
        _kernel32.CloseHandle(handle)


def foreground_window():
    if not IS_WIN:
        return None, "", "", 0
    hwnd = _user32.GetForegroundWindow()
    if not hwnd:
        return None, "", "", 0
    length = _user32.GetWindowTextLengthW(hwnd)
    buf = ctypes.create_unicode_buffer(length + 1)
    _user32.GetWindowTextW(hwnd, buf, length + 1)
    pid = ctypes.c_ulong(0)
    _user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    return hwnd, _process_name(pid.value), buf.value, pid.value


_uia = None


def browser_address(hwnd):
    global _uia
    if not IS_WIN or not hwnd:
        return None
    if _uia is None:
        try:
            import uiautomation as auto
            _uia = auto
        except ImportError:
            _uia = False
    if not _uia:
        return None
    try:
        win = _uia.ControlFromHandle(hwnd)
        edit = win.EditControl(searchDepth=12)
        if not edit.Exists(0, 0):
            return None
        return edit.GetValuePattern().Value or None
    except Exception:
        return None


def dark_titlebar(win):
    if not IS_WIN:
        return
    try:
        win.update_idletasks()
        hwnd = ctypes.windll.user32.GetParent(win.winfo_id())
        val = ctypes.c_int(1)
        for attr in (20, 19):
            ctypes.windll.dwmapi.DwmSetWindowAttribute(
                hwnd, attr, ctypes.byref(val), ctypes.sizeof(val))
    except Exception:
        pass


# ---------------------------------------------------------------- análise do link

class _SilentLogger:
    def debug(self, msg): pass
    def info(self, msg): pass
    def warning(self, msg): pass
    def error(self, msg): pass


def diag(texto):
    """Registra o que aconteceu na análise de cada link (para diagnosticar falhas)."""
    try:
        if os.path.exists(DIAG_LOG) and os.path.getsize(DIAG_LOG) > 300_000:
            os.replace(DIAG_LOG, DIAG_LOG + ".old")
        with open(DIAG_LOG, "a", encoding="utf-8") as f:
            f.write(f"[{datetime.now():%H:%M:%S}] {texto}\n")
    except OSError:
        pass


BROWSER_HEADERS = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}
RESAMPLING = getattr(Image, "Resampling", Image).LANCZOS


CRAWLER_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"


def http_get(url, timeout=20, referer=None, crawler=False):
    """GET que imita um navegador de verdade (curl_cffi) quando ele está instalado.
    crawler=True se apresenta como o robô de prévias do Facebook (sites devolvem OpenGraph)."""
    headers = dict(BROWSER_HEADERS)
    if referer:
        headers["Referer"] = referer
    if crawler:
        headers["User-Agent"] = CRAWLER_UA
        r = requests.get(url, headers=headers, timeout=timeout)
        if r.status_code >= 400:
            raise requests.HTTPError(f"HTTP {r.status_code}")
        return r
    try:
        from curl_cffi import requests as cffi
        cffi_headers = {k: v for k, v in headers.items() if k != "User-Agent"}
        r = cffi.get(url, impersonate="chrome", timeout=timeout, headers=cffi_headers)
    except Exception:           # sem curl_cffi (ou ele falhou): usa o requests comum
        r = requests.get(url, headers=headers, timeout=timeout)
    if r.status_code >= 400:
        raise requests.HTTPError(f"HTTP {r.status_code}")
    return r


def nova_sessao():
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8"})
    return s


_IMPERSONATE = None


def impersonate_for(url):
    """Alvo 'chrome' do curl_cffi, se instalado. Instagram/TikTok/X exigem; YouTube não."""
    global _IMPERSONATE
    if platform_for_url(url) in (None, "youtube"):
        return None
    if _IMPERSONATE is None:
        _IMPERSONATE = False
        try:
            from yt_dlp.networking.impersonate import ImpersonateTarget
            with yt_dlp.YoutubeDL({"quiet": True, "logger": _SilentLogger()}) as ydl:
                if ydl._get_available_impersonate_targets():
                    _IMPERSONATE = ImpersonateTarget.from_str("chrome")
        except Exception:
            _IMPERSONATE = False
        if not _IMPERSONATE:
            diag("curl-cffi NÃO está disponível: Instagram/TikTok podem bloquear (rode o Iniciar.bat)")
    return _IMPERSONATE or None


def ydl_opts(url, cookies="", **extra):
    opts = {"quiet": True, "no_warnings": True, "noplaylist": True,
            "socket_timeout": 20, "logger": _SilentLogger()}
    alvo = impersonate_for(url)
    if alvo:
        opts["impersonate"] = alvo
    if cookies:
        opts["cookiesfrombrowser"] = (cookies,)
    opts.update(extra)
    return opts


def baixar_miniatura(urls, referer=None):
    """Baixa a primeira imagem que funcionar e devolve uma miniatura (PIL) ou None."""
    for u in urls:
        if not u:
            continue
        try:
            r = http_get(u, timeout=15, referer=referer)
            with Image.open(io.BytesIO(r.content)) as im:
                im = im.convert("RGB")
                im.thumbnail((320, 180), RESAMPLING)
                return im.copy()
        except Exception as exc:
            diag(f"  miniatura falhou ({short(str(exc), 80)}): {short(u, 90)}")
    return None


def _tem(f, campo_codec, campo_ext):
    return (f.get(campo_codec) not in (None, "none")) or (f.get(campo_ext) not in (None, "none"))


def fetch_meta(url, cookies=""):
    with yt_dlp.YoutubeDL(ydl_opts(url, cookies, skip_download=True)) as ydl:
        info = ydl.extract_info(url, download=False)
    if info and info.get("entries"):
        itens = [e for e in info["entries"] if e]
        info = itens[0] if itens else info
    if not info:
        return None
    fmts = info.get("formats") or [info]
    alturas = [f.get("height") for f in fmts if f.get("height")]
    meta = {
        "title": info.get("title"),
        "uploader": info.get("uploader") or info.get("channel"),
        "duration": info.get("duration"),
        "height": max(alturas) if alturas else info.get("height"),
        "has_video": any(_tem(f, "vcodec", "video_ext") for f in fmts),
        "has_audio": any(_tem(f, "acodec", "audio_ext") for f in fmts),
        "thumb": None,
    }
    thumbs = [t for t in (info.get("thumbnails") or []) if t.get("url")]
    thumbs.sort(key=lambda t: (t.get("width") or 0) * (t.get("height") or 0), reverse=True)
    urls = [t["url"] for t in thumbs[:3]] + [info.get("thumbnail")]
    meta["thumb"] = baixar_miniatura(list(dict.fromkeys(u for u in urls if u)), referer=url)
    return meta


# ---- plano B: ler a própria página (OpenGraph) e o oEmbed do site

META_TAG_RE = re.compile(r"<meta\b[^>]*>", re.I | re.S)
LINK_TAG_RE = re.compile(r"<link\b[^>]*>", re.I | re.S)
ATTR_RE = re.compile(r"""([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.S)
GENERIC_TITLES = ("instagram", "tiktok", "tiktok - make your day", "x", "twitter", "pinterest",
                  "kwai", "youtube", "log in", "login", "sign up", "entrar", "just a moment",
                  "attention required", "access denied")
OEMBED_ENDPOINTS = {
    "youtube": "https://www.youtube.com/oembed?format=json&url={url}",
    "tiktok": "https://www.tiktok.com/oembed?url={url}",
}
RETRY_PATTERNS = ("rehydration", "unexpected response", "timed out", "timeout", "temporar",
                  "connection reset", "empty media response")


def _attrs(tag):
    return {m.group(1).lower(): html.unescape(m.group(2) if m.group(2) is not None else m.group(3))
            for m in ATTR_RE.finditer(tag)}


def parse_page_info(page, base_url):
    """Título, imagem, descrição e 'é vídeo?' a partir das tags OpenGraph/Twitter da página."""
    meta = {}
    for tag in META_TAG_RE.findall(page):
        a = _attrs(tag)
        chave = (a.get("property") or a.get("name") or "").lower()
        if chave and "content" in a:
            meta.setdefault(chave, a["content"])
    titulo = meta.get("og:title") or meta.get("twitter:title") or ""
    if not titulo:
        m = re.search(r"<title[^>]*>(.*?)</title>", page, re.I | re.S)
        titulo = html.unescape(m.group(1)) if m else ""
    imagem = (meta.get("og:image") or meta.get("og:image:secure_url")
              or meta.get("twitter:image") or meta.get("twitter:image:src"))
    video = (meta.get("og:video") or meta.get("og:video:url")
             or meta.get("og:video:secure_url") or meta.get("twitter:player:stream"))
    oembed = None
    for tag in LINK_TAG_RE.findall(page):
        a = _attrs(tag)
        if "json+oembed" in a.get("type", "").lower() and a.get("href"):
            oembed = urljoin(base_url, a["href"])
            break
    return {
        "title": " ".join(titulo.split()),
        "image": urljoin(base_url, imagem) if imagem else None,
        "description": meta.get("og:description") or meta.get("description") or "",
        "has_video": bool(video) or meta.get("og:type", "").lower().startswith("video"),
        "oembed": oembed,
    }


def titulo_generico(titulo):
    t = (titulo or "").strip().lower()
    return (not t) or t in GENERIC_TITLES or t.startswith(("log in", "login", "sign up", "entrar"))


def oembed_info(url, plat, descoberto=None):
    candidatos = []
    if plat in OEMBED_ENDPOINTS:
        candidatos.append(OEMBED_ENDPOINTS[plat].format(url=quote(url, safe="")))
    if descoberto and descoberto.startswith(("http://", "https://")):
        candidatos.append(descoberto)
    for ep in candidatos:
        try:
            dados = http_get(ep, timeout=12, referer=url).json()
        except Exception as exc:
            diag(f"  oEmbed falhou ({short(str(exc), 80)}): {short(ep, 90)}")
            continue
        if isinstance(dados, dict) and (dados.get("title") or dados.get("thumbnail_url")):
            return {"title": dados.get("title"), "uploader": dados.get("author_name"),
                    "image": dados.get("thumbnail_url")}
    return {}


def url_hint(url, plat):
    """Informação mínima tirada do próprio link: (título genérico, @usuário)."""
    caminho = urlparse(url).path
    user = None
    m = re.search(r"/@([\w.\-]+)", caminho)
    if m:
        user = "@" + m.group(1)
    if plat == "twitter":
        m = re.match(r"^/(\w+)/status/", caminho)
        user = "@" + m.group(1) if m else user
    if plat == "instagram":
        m = re.match(r"^/([\w.]+)/(?:p|reel)/", caminho)
        user = "@" + m.group(1) if m else user
    if plat == "youtube":
        titulo = "Vídeo do YouTube"
    elif plat == "tiktok":
        titulo = "Fotos do TikTok" if "/photo/" in caminho else "Vídeo do TikTok"
    elif plat == "instagram":
        titulo = ("Reel do Instagram" if "/reel" in caminho else
                  "Vídeo do Instagram" if "/tv/" in caminho else
                  "Story do Instagram" if "/stories/" in caminho else "Post do Instagram")
    elif plat == "twitter":
        titulo = "Post do X"
    elif plat == "pinterest":
        titulo = "Pin do Pinterest"
    elif plat == "kwai":
        titulo = "Vídeo do Kwai"
    else:
        titulo = (urlparse(url).hostname or "Link").replace("www.", "")
    return titulo, user


def explain_error(exc, plat):
    """Motivo curto (cabe no card) para a análise não ter funcionado."""
    texto = str(exc).lower()
    nome = PLATAFORMAS.get(plat, ("O site",))[0]
    if "impersonate" in texto or "empty media response" in texto:
        return f"{nome} bloqueou a leitura. Rode o Iniciar.bat (instala o curl-cffi)."
    if any(k in texto for k in LOGIN_HINTS):
        return f"{nome} pede login: escolha o navegador na engrenagem."
    if "rehydration" in texto or "unexpected response" in texto:
        return f"{nome} bloqueou agora. Tente de novo em instantes."
    if any(k in texto for k in ("timed out", "timeout", "connection", "resolve", "unreachable")):
        return "Sem conexão com o site agora."
    if "unsupported url" in texto or "no video" in texto:
        return ""
    return short(str(exc).replace("ERROR:", "").strip(), 80)


def _strip_tags(texto):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", texto)).split())


def instagram_embed(url):
    """A página /embed/captioned/ do Instagram mostra imagem, autor e legenda sem login."""
    m = re.search(r"instagram\.com/(?:[\w.]+/)?(p|reel|reels|tv)/([\w-]+)", url)
    if not m:
        return {}
    tipo = "reel" if m.group(1) == "reels" else m.group(1)
    emb = f"https://www.instagram.com/{tipo}/{m.group(2)}/embed/captioned/"
    pagina = http_get(emb, referer="https://www.instagram.com/").text
    out = {}
    img = re.search(r'class="[^"]*EmbeddedMediaImage[^"]*"[^>]*\ssrc="([^"]+)"', pagina) \
        or re.search(r'<img[^>]+\ssrc="([^"]+)"[^>]*class="[^"]*EmbeddedMediaImage', pagina)
    if img:
        out["image"] = html.unescape(img.group(1))
    usr = re.search(r'class="[^"]*UsernameText[^"]*"[^>]*>(.*?)</', pagina, re.S)
    if usr:
        out["uploader"] = "@" + _strip_tags(usr.group(1)).lstrip("@")
    leg = re.search(r'class="[^"]*Caption[^"]*"[^>]*>(.*?)<div class="[^"]*CaptionComments', pagina, re.S)
    if leg:
        texto = _strip_tags(re.sub(r'<a[^>]*class="[^"]*CaptionUsername[^"]*"[^>]*>.*?</a>', "", leg.group(1), flags=re.S))
        if texto:
            out["title"] = texto
    out["has_video"] = ("/reel/" in emb) or ("video" in pagina.lower() and "EmbeddedMediaImage" in pagina and "Video" in pagina)
    return out


def twitter_info(url):
    """api.fxtwitter.com devolve texto, autor e miniatura de qualquer post público."""
    m = re.search(r"(?:x|twitter)\.com/(\w+)/status/(\d+)", url)
    if not m:
        return {}
    dados = http_get(f"https://api.fxtwitter.com/{m.group(1)}/status/{m.group(2)}", timeout=15).json()
    tw = dados.get("tweet") or {}
    out = {"title": tw.get("text") or "", "uploader": "@" + ((tw.get("author") or {}).get("screen_name") or m.group(1))}
    media = tw.get("media") or {}
    if media.get("videos"):
        out["image"] = media["videos"][0].get("thumbnail_url")
        out["has_video"] = True
    elif media.get("photos"):
        out["image"] = media["photos"][0].get("url")
        out["has_video"] = False
    return out


def limpar_titulo_og(plat, titulo):
    """Instagram usa 'Nome on Instagram: "legenda"': fica só a legenda."""
    m = re.search(r'on Instagram:\s*[\u201c"](.*?)[\u201d"]?\s*$', titulo or "", re.S)
    return m.group(1).strip() if m else titulo


def fallback_meta(url, plat):
    """Plano B sem yt-dlp: lê a página, o oEmbed e APIs públicas. Devolve o que achou."""
    info = {"title": "", "uploader": "", "image": None, "has_video": None}
    oembed_href = None
    extras = []
    if plat == "instagram":
        extras = [("embed do Instagram", lambda: instagram_embed(url))]
    elif plat == "twitter":
        extras = [("fxtwitter", lambda: twitter_info(url))]
    for nome, fn in extras:
        try:
            ex = fn()
            diag(f"  {nome}: imagem={bool(ex.get('image'))} título={bool(ex.get('title'))}")
            for k in ("title", "uploader", "image", "has_video"):
                if ex.get(k) not in (None, "") and not info.get(k):
                    info[k] = ex[k]
        except Exception as exc:
            diag(f"  {nome} falhou ({short(str(exc), 90)})")
    if info["image"] and info["title"]:
        return info
    # robô de prévias (Instagram/Facebook entregam OpenGraph a ele mesmo sem login)
    paginas = [("página", lambda: http_get(url))]
    if plat in ("instagram", "twitter", "pinterest", "kwai"):
        paginas.append(("página (robô)", lambda: http_get(url, crawler=True)))
    for nome, get in paginas:
        if info["image"] and info["title"]:
            break
        try:
            pagina = parse_page_info(get().text, url)
            if titulo_generico(pagina["title"]):
                diag(f"  {nome} genérica/bloqueio (título='{short(pagina['title'], 40)}')")
                pagina["title"] = ""
            pagina["title"] = limpar_titulo_og(plat, pagina["title"])
            for k_src, k_dst in (("title", "title"), ("image", "image")):
                if pagina[k_src] and not info[k_dst]:
                    info[k_dst] = pagina[k_src]
            if info["has_video"] is None and pagina["has_video"]:
                info["has_video"] = True
            oembed_href = oembed_href or pagina["oembed"]
            diag(f"  {nome}: título={bool(pagina['title'])} imagem={bool(pagina['image'])} "
                 f"vídeo={pagina['has_video']} oembed={bool(pagina['oembed'])}")
        except Exception as exc:
            diag(f"  {nome} falhou ({short(str(exc), 90)})")
    if not info["image"] or not info["title"]:
        oe = oembed_info(url, plat, oembed_href)
        if oe:
            diag(f"  oEmbed ok: título={bool(oe.get('title'))} imagem={bool(oe.get('image'))}")
        for k in ("title", "uploader", "image"):
            if oe.get(k) and not info.get(k):
                info[k] = oe[k]
    return info


def descobrir_imagem(sessao, url):
    """Acha a imagem principal de uma página. Retorna (titulo, endereco_da_imagem)."""
    if kind_from_extension(url) == "image":
        nome = os.path.splitext(os.path.basename(urlparse(url).path))[0]
        return nome, url
    html = http_get(url).text
    pagina = parse_page_info(html, url)
    if is_gif_url(url):
        achado = _gif_na_pagina(html, url)
        if achado:
            return pagina["title"] or os.path.basename(urlparse(url).path), achado
    return pagina["title"], pagina["image"]


def _gif_direto(url):
    """imgur .gifv é um vídeo; o mesmo endereço com .gif é a animação de verdade."""
    url = re.sub(r"\.gifv(\?|$)", r".gif", url, flags=re.I)
    m = re.match(r"https?://media\d*\.giphy\.com/media/(?:[^/]+/)*?([A-Za-z0-9]+)/[^/]+\.gif", url)
    return f"https://i.giphy.com/media/{m.group(1)}/giphy.gif" if m else url


def _gif_na_pagina(html, url):
    """Giphy/Tenor não põem o GIF no og:image: procura o endereço do .gif da própria página."""
    host = (urlparse(url).hostname or "").lower()
    achados = list(dict.fromkeys(re.findall(r"""https://media\d*\.(?:giphy|tenor)\.com/[^"'\s\\<>]+?\.gif""", html)))
    if not achados:
        return None
    if "giphy" in host:
        slug = (urlparse(url).path.rstrip("/").rsplit("/", 1)[-1] or "").split("-")[-1]
        if slug:
            return f"https://i.giphy.com/media/{slug}/giphy.gif"   # o servidor media*.giphy.com devolve uma página, não o arquivo
        return None
    return achados[0]


def pin_gif(url):
    """Pin animado do Pinterest: a página traz o GIF original com o mesmo código da imagem de capa. None se o pin não for GIF."""
    if platform_for_url(url) != "pinterest" or "/pin/" not in (urlparse(url).path or ""):
        return None
    try:
        html = http_get(url, timeout=25).text
        capa = parse_page_info(html, url).get("image") or ""
    except Exception as exc:
        diag(f"  pin: página não abriu ({short(str(exc), 80)})")
        return None
    codigo = os.path.splitext(os.path.basename(urlparse(capa).path))[0]
    if not codigo:
        return None
    m = re.search(r"https://i\.pinimg\.com/originals/[^\"'\s\<>]*?" + re.escape(codigo) + r"\.gif", html)
    return m.group(0) if m else None


def image_meta(url):
    titulo, img_url = descobrir_imagem(None, url)
    if not img_url:
        return None
    r = http_get(urljoin(url, img_url), referer=url)
    with Image.open(io.BytesIO(r.content)) as im:
        w, h = im.size
        thumb = im.convert("RGB")
        thumb.thumbnail((320, 180), RESAMPLING)
        thumb = thumb.copy()
    return {"kind": "image", "title": titulo, "size": f"{w}×{h}", "thumb": thumb}


def url_parece_video(url, plat):
    caminho = urlparse(url).path
    if plat in ("youtube", "kwai"):
        return True
    if plat == "tiktok":
        return "/photo/" not in caminho
    if plat == "instagram":
        return bool(re.match(r"^(/[^/]+)?/(reel|reels|tv)/", caminho))
    return False


def analyze_link(url, cookies="", tab_title=""):
    """Descobre o que o link é (vídeo, áudio, imagem) e junta título/miniatura/detalhes."""
    plat = platform_for_url(url)
    ext_kind = kind_from_extension(url)
    diag(f"analisando [{plat or 'link'}] {short(url, 120)}")

    coleção = collection_kind(url)
    if coleção:
        return collection_meta(url, coleção, cookies)

    gif_pin = pin_gif(url) if plat == "pinterest" else None
    if is_gif_url(url) or gif_pin:
        try:
            meta = image_meta(gif_pin or _gif_direto(url)) or {}
        except Exception as exc:
            diag(f"  gif falhou: {short(str(exc), 120)}")
            meta = {}
        meta["kind"] = "gif"
        meta.setdefault("title", os.path.splitext(os.path.basename(urlparse(url).path))[0] or "GIF")
        return meta

    if ext_kind == "image":
        try:
            return image_meta(url) or {"kind": "image"}
        except Exception as exc:
            diag(f"  imagem direta falhou: {short(str(exc), 120)}")
            return {"kind": "image"}

    meta, erro = None, None
    for tentativa in range(3):          # TikTok/Instagram falham de vez em quando: repete
        try:
            meta = fetch_meta(url, cookies)
            erro = None
            break
        except Exception as exc:
            erro = exc
            diag(f"  yt-dlp falhou (tentativa {tentativa + 1}): {short(str(exc), 220)}")
            if not any(p in str(exc).lower() for p in RETRY_PATTERNS):
                break
            time.sleep(1.5 * (tentativa + 1))

    hint_titulo, hint_user = url_hint(url, plat)

    if meta and (meta.get("has_video") or meta.get("has_audio")):
        meta["kind"] = "video" if meta["has_video"] else "audio"
        if meta.get("thumb") is None or not meta.get("title"):   # completa o que faltou
            extra = fallback_meta(url, plat)
            if meta.get("thumb") is None and extra.get("image"):
                meta["thumb"] = baixar_miniatura([extra["image"]], referer=url)
            meta["title"] = meta.get("title") or extra.get("title")
            meta["uploader"] = meta.get("uploader") or extra.get("uploader")
        meta["title"] = meta.get("title") or tab_title or hint_titulo
        meta["uploader"] = meta.get("uploader") or hint_user
        diag(f"  ok via yt-dlp: {meta['kind']} miniatura={meta['thumb'] is not None}")
        return meta

    # yt-dlp não entregou vídeo/áudio: plano B
    extra = fallback_meta(url, plat)
    thumb = baixar_miniatura([extra["image"]], referer=url) if extra.get("image") else None
    texto_erro = str(erro).lower() if erro is not None else ""
    bloqueio = erro is not None and (any(k in texto_erro for k in LOGIN_HINTS)
                                     or any(k in texto_erro for k in RETRY_PATTERNS))
    if ext_kind in ("video", "audio"):
        kind = ext_kind
    elif extra.get("has_video") or url_parece_video(url, plat):
        kind = "video"
    elif thumb is not None:
        kind = "image"
    elif bloqueio:
        kind = "video"
    else:
        kind = None
    nota = explain_error(erro, plat) if erro is not None else ""
    if thumb is not None and kind is not None:
        nota = ""                       # achou prévia: não precisa alarmar
    diag(f"  plano B: kind={kind} miniatura={thumb is not None} nota='{short(nota, 60)}'")
    return {
        "kind": kind,
        "title": extra.get("title") or tab_title or hint_titulo,
        "uploader": extra.get("uploader") or hint_user,
        "thumb": thumb,
        "note": nota,
    }


# ---------------------------------------------------------------- download e organização

def listar_colecao(url, cookies="", limite=None):
    """Lê a lista (sem baixar nada). Devolve (info, entradas)."""
    extra = {"extract_flat": "in_playlist", "skip_download": True, "noplaylist": False}
    if limite:
        extra["playlistend"] = limite
        extra["lazy_playlist"] = True
    with yt_dlp.YoutubeDL(ydl_opts(url, cookies, **extra)) as ydl:
        info = ydl.extract_info(url, download=False)
    info = info or {}
    entradas = [e for e in (info.get("entries") or []) if e]
    return info, entradas


def _entry_url(e, plat):
    u = e.get("url") or e.get("webpage_url") or ""
    if u.startswith("http"):
        return u
    eid = e.get("id")
    if not eid:
        return None
    if plat == "youtube":
        return f"https://www.youtube.com/watch?v={eid}"
    if plat == "pinterest":
        return f"https://www.pinterest.com/pin/{eid}/"
    return None


def thumb_placeholder(plat):
    cor = hex_rgb(PLATAFORMAS.get(plat, ("", "", ACCENT))[2])
    img = Image.new("RGB", (320, 180), tuple(int(c * 0.5) for c in cor))
    d = ImageDraw.Draw(img)
    for i, largura in enumerate((150, 150, 110)):
        y = 62 + i * 24
        d.rounded_rectangle((85, y, 85 + largura, y + 12), radius=6, fill=(255, 255, 255))
    return img


def collection_meta(url, kind, cookies=""):
    """Dados do card de uma playlist/pasta: nome, dono, quantidade e uma imagem de capa."""
    plat = platform_for_url(url)
    info, entradas, erro = {}, [], None
    try:
        info, entradas = listar_colecao(url, cookies, limite=1)
    except Exception as exc:
        erro = exc
        diag(f"  lista falhou: {short(str(exc), 200)}")

    extra = {}
    if plat == "youtube" and not entradas:
        return {"kind": None,
                "note": explain_error(erro, plat) if erro is not None else "Playlist vazia ou privada"}
    if plat == "pinterest" and not entradas:
        extra = fallback_meta(url, plat)
        if not (extra.get("title") or extra.get("image")):
            return {"kind": None,
                    "note": explain_error(erro, plat) if erro is not None else "Pasta vazia ou privada"}

    titulo = info.get("title") or extra.get("title") or nome_da_colecao(url)
    uploader = info.get("uploader") or info.get("channel") or extra.get("uploader") or ""
    total = info.get("playlist_count") or info.get("n_entries")

    def area(t):
        return (t.get("width") or 0) * (t.get("height") or 0)

    imagens = [t["url"] for t in sorted([t for t in (info.get("thumbnails") or []) if t.get("url")],
                                        key=area, reverse=True)[:2]]
    if entradas:
        e0 = entradas[0]
        imagens += [t["url"] for t in sorted([t for t in (e0.get("thumbnails") or []) if t.get("url")],
                                             key=area, reverse=True)[:2]]
        if plat == "youtube" and e0.get("id"):
            imagens.append(f"https://i.ytimg.com/vi/{e0['id']}/hqdefault.jpg")
    if extra.get("image"):
        imagens.append(extra["image"])
    thumb = baixar_miniatura(list(dict.fromkeys(imagens)), referer=url) if imagens else None
    if thumb is None and plat == "pinterest" and not extra:
        extra = fallback_meta(url, plat)
        if extra.get("image"):
            thumb = baixar_miniatura([extra["image"]], referer=url)
    if thumb is None:
        thumb = thumb_placeholder(plat)
    diag(f"  coleção ok: {kind} '{short(titulo, 50)}' itens={total}")
    return {"kind": kind, "title": titulo, "uploader": uploader, "count": total,
            "thumb": thumb, "note": ""}


def unique_path(folder, filename):
    name, ext = os.path.splitext(filename)
    path = os.path.join(folder, filename)
    i = 2
    while os.path.exists(path):
        path = os.path.join(folder, f"{name} ({i}){ext}")
        i += 1
    return path


def safe_name(text, limit=80):
    text = re.sub(r'[\\/:*?"<>|\r\n\t]+', "_", text or "").strip(" ._")
    return text[:limit] or "arquivo"


def ensure_dirs(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for sub in SUBPASTAS:
        os.makedirs(os.path.join(out_dir, sub), exist_ok=True)


def ffmpeg_convert(ffmpeg, src, dest, audio_only, copy_video):
    if audio_only:
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-i", src,
               "-vn", "-c:a", "libmp3lame", "-q:a", "0", dest]
    elif copy_video:
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-i", src,
               "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", dest]
    else:
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-i", src,
               "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
               "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", dest]
    r = subprocess.run(cmd, capture_output=True, text=True, creationflags=CREATE_NO_WINDOW)
    return r.returncode == 0, (r.stderr or "").strip()


def converter_imagem(src, dest):
    with Image.open(src) as im:
        im.load()
        if im.mode in ("RGBA", "LA", "P"):
            rgba = im.convert("RGBA")
            fundo = Image.new("RGB", rgba.size, (255, 255, 255))
            fundo.paste(rgba, mask=rgba.split()[-1])
            out = fundo
        else:
            out = im.convert("RGB")
        out.save(dest, "JPEG", quality=95)


def organizar(src, out_dir, ffmpeg, emit, flat_dir=None):
    base, ext = os.path.splitext(os.path.basename(src))
    ext = ext.lower().lstrip(".")

    if ext in EXT_AUDIO:
        pasta, alvo = PASTA_AUDIOS, "mp3"
    elif ext in EXT_VIDEO:
        pasta, alvo = PASTA_VIDEOS, "mp4"
    elif ext in EXT_IMAGEM:
        pasta, alvo = PASTA_IMAGENS, "jpg"
    else:
        pasta = flat_dir or os.path.join(out_dir, PASTA_OUTROS)
        os.makedirs(pasta, exist_ok=True)
        dest = unique_path(pasta, os.path.basename(src))
        shutil.move(src, dest)
        return dest

    dest_dir = flat_dir or os.path.join(out_dir, pasta)
    os.makedirs(dest_dir, exist_ok=True)
    ja_certo = ext == alvo or (alvo == "jpg" and ext == "jpeg")

    if ja_certo:
        dest = unique_path(dest_dir, f"{base}.{alvo}")
        shutil.move(src, dest)
        return dest

    dest = unique_path(dest_dir, f"{base}.{alvo}")
    if pasta == PASTA_IMAGENS:
        converter_imagem(src, dest)
        os.remove(src)
        return dest

    if not ffmpeg:
        emit("log", f"ffmpeg não encontrado: '{os.path.basename(src)}' foi salvo sem converter.")
        dest = unique_path(dest_dir, os.path.basename(src))
        shutil.move(src, dest)
        return dest

    ok, erro = ffmpeg_convert(
        ffmpeg, src, dest,
        audio_only=(pasta == PASTA_AUDIOS),
        copy_video=(ext in ("mov", "m4v")),
    )
    if not ok:
        raise RuntimeError(f"falha ao converter para {alvo}: {erro[:200]}")
    os.remove(src)
    return dest


def baixar_midia(url, kind, work, cookies, ffmpeg, emit, ctl=None):
    def hook(d):
        if ctl is not None:
            ctl.checkpoint()
        if d.get("status") == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            feito = d.get("downloaded_bytes", 0)
            if total:
                extra = ""
                vel, eta = d.get("speed"), d.get("eta")
                if vel:
                    extra += f" · {vel / 1048576:.1f} MB/s".replace(".", ",")
                if eta is not None and eta >= 0:
                    extra += f" · faltam {int(eta) // 60}:{int(eta) % 60:02d}"
                emit("status", f"Baixando {feito * 100 / total:.0f}%{extra}")
        elif d.get("status") == "finished":
            emit("status", "Processando…")

    opts = {
        "outtmpl": os.path.join(work, "%(title).120B [%(id)s].%(ext)s"),
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "progress_hooks": [hook],
        "windowsfilenames": True,
        "retries": 3,
        "fragment_retries": 3,
        "concurrent_fragments": 4,
        "overwrites": True,
    }
    if ffmpeg:
        opts["ffmpeg_location"] = os.path.dirname(ffmpeg)

    if kind == "video":
        opts["format_sort"] = ["res", "fps", "codec:h264:av1:vp9", "br"]
        if ffmpeg and QUALIDADE_MAXIMA:
            # resolucao maxima (4K/8K costuma ser VP9/AV1): melhor imagem, mas o Premiere pode nao abrir
            opts["format"] = "bv*+ba/b"
            opts["merge_output_format"] = "mp4"
        elif ffmpeg:
            # H.264 + AAC primeiro: o Premiere (Windows) não abre AV1/VP9 e mostra só o áudio
            opts["format"] = "bv*[vcodec^=avc1]+ba[acodec^=mp4a]/bv*+ba/b"
            opts["merge_output_format"] = "mp4"
        else:
            opts["format"] = "b"
    else:
        opts["format"] = "ba/b"
        if ffmpeg:
            opts["postprocessors"] = [{
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "0",
            }]

    if cookies:
        opts["cookiesfrombrowser"] = (cookies,)
    alvo = impersonate_for(url)
    if alvo:
        opts["impersonate"] = alvo

    emit("status", "Conectando…")
    for tentativa in range(3):
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                ydl.download([url])
            break
        except Exception as exc:
            if ctl is not None and ctl.cancelled:
                raise
            if tentativa == 2 or not any(p in str(exc).lower() for p in RETRY_PATTERNS):
                raise
            emit("status", f"Tentando de novo ({tentativa + 2}/3)…")
            time.sleep(2 * (tentativa + 1))
    return [os.path.join(work, f) for f in os.listdir(work)]


def imagem_original(img_url):
    host = (urlparse(img_url).hostname or "").lower()
    if host.endswith("pinimg.com"):
        return re.sub(r"/\d+x\d*/", "/originals/", img_url, count=1)
    if host == "pbs.twimg.com":
        if re.search(r"[?&]name=", img_url):
            return re.sub(r"([?&]name=)[^&]*", r"\1orig", img_url)
        return img_url + ("&" if "?" in img_url else "?") + "name=orig"
    return img_url


def baixar_imagem(url, work, emit):
    sessao = nova_sessao()
    emit("status", "Procurando a imagem…")

    titulo, img_url = "", None
    try:
        titulo, img_url = descobrir_imagem(sessao, url)
    except Exception as exc:
        emit("log", f"Não consegui abrir a página: {exc}")

    if not img_url:
        try:
            with yt_dlp.YoutubeDL(ydl_opts(url, skip_download=True)) as ydl:
                info = ydl.extract_info(url, download=False)
            img_url = (info or {}).get("thumbnail")
            titulo = titulo or (info or {}).get("title", "")
        except Exception:
            img_url = None

    if not img_url:
        raise RuntimeError("não encontrei nenhuma imagem nesse link")

    base = urljoin(url, img_url)
    resp = None
    for candidato in dict.fromkeys([imagem_original(base), base]):
        try:
            r = http_get(candidato, timeout=60, referer=url)
            if r.headers.get("Content-Type", "").startswith("image/"):
                resp = r
                break
        except Exception:
            continue
    if resp is None:
        raise RuntimeError("a imagem não pôde ser baixada")
    tipo = resp.headers.get("Content-Type", "").split(";")[0].strip().lower()
    ext = {"image/png": "png", "image/webp": "webp", "image/gif": "gif",
           "image/bmp": "bmp"}.get(tipo, "jpg")
    caminho = os.path.join(work, f"{safe_name(titulo, 70)}.{ext}")
    with open(caminho, "wb") as f:
        f.write(resp.content)
    return [caminho]


def _processo_vivo(pid):
    if not IS_WIN:
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False
    k = ctypes.WinDLL("kernel32", use_last_error=True)  # no Windows, os.kill(pid, 0) encerraria o processo
    k.OpenProcess.restype = ctypes.c_void_p
    h = k.OpenProcess(0x1000, False, pid)
    if not h:
        return ctypes.get_last_error() == 5  # acesso negado: existe
    codigo = ctypes.c_ulong()
    ok = k.GetExitCodeProcess(ctypes.c_void_p(h), ctypes.byref(codigo))
    k.CloseHandle(ctypes.c_void_p(h))
    return bool(ok) and codigo.value == 259  # STILL_ACTIVE


def limpar_trabalhos(pasta):
    """Apaga pastas .trabalho_ deixadas por um download cancelado (processo morto)."""
    try:
        nomes = os.listdir(pasta)
    except OSError:
        return
    for nome in nomes:
        caminho = os.path.join(pasta, nome)
        if not nome.startswith(".trabalho_") or not os.path.isdir(caminho):
            continue
        m = re.match(r"\.trabalho_(\d+)_", nome)
        try:
            orfa = not _processo_vivo(int(m.group(1))) if m else time.time() - os.path.getmtime(caminho) > 86400
        except OSError:
            continue
        if orfa:
            shutil.rmtree(caminho, ignore_errors=True)


def nova_pasta_de_trabalho(pasta):
    limpar_trabalhos(pasta)
    return tempfile.mkdtemp(prefix=f".trabalho_{os.getpid()}_", dir=pasta)


def do_download(url, kind, out_dir, cookies, ffmpeg, emit, ctl=None):
    ensure_dirs(out_dir)
    work = nova_pasta_de_trabalho(out_dir)
    try:
        if kind == "gif":
            # o GIF fica animado e vai para a mesma pasta dos vídeos
            baixados = baixar_imagem(pin_gif(url) or _gif_direto(url), work, emit)
            pasta = os.path.join(out_dir, PASTA_VIDEOS)
            os.makedirs(pasta, exist_ok=True)
            salvos = []
            for a in baixados:
                if os.path.isfile(a) and os.path.getsize(a) > 0:
                    dest = unique_path(pasta, os.path.basename(a))
                    shutil.move(a, dest)
                    salvos.append(dest)
            return salvos
        if kind == "image":
            arquivos = baixar_imagem(url, work, emit)
        else:
            arquivos = baixar_midia(url, kind, work, cookies, ffmpeg, emit, ctl)

        arquivos = [a for a in arquivos
                    if os.path.isfile(a) and not a.endswith((".part", ".ytdl", ".temp"))
                    and os.path.getsize(a) > 0]
        if not arquivos:
            return []
        if ctl is not None:
            ctl.checkpoint()
        emit("status", "Organizando…")
        salvos = [organizar(a, out_dir, ffmpeg, emit) for a in arquivos]
        return [s for s in salvos if s]
    finally:
        shutil.rmtree(work, ignore_errors=True)


_PARCIAIS = (".part", ".ytdl", ".temp")


def _arquivos_prontos(arquivos):
    return [a for a in arquivos if os.path.isfile(a) and not a.endswith(_PARCIAIS)
            and os.path.getsize(a) > 0]


def _baixar_item_colecao(item_url, plat, kind, work, cookies, ffmpeg, emit, ctl):
    if plat != "pinterest":
        return baixar_midia(item_url, kind, work, cookies, ffmpeg, emit, ctl)
    # pin: tenta como vídeo; se não for, baixa a imagem em qualidade original
    try:
        prontos = _arquivos_prontos(baixar_midia(item_url, "video", work, cookies, ffmpeg, emit, ctl))
        if prontos:
            return prontos
    except DownloadCancelled:
        raise
    except Exception as exc:
        if ctl.cancelled:
            raise
        diag(f"  pin sem vídeo ({short(str(exc), 90)}); tentando imagem")
    for f in os.listdir(work):
        try:
            os.remove(os.path.join(work, f))
        except OSError:
            pass
    return baixar_imagem(item_url, work, emit)


def do_collection_download(url, kind, out_dir, cookies, ffmpeg, emit, ctl, audio=False):
    """Baixa tudo de uma playlist/pasta para out_dir/<nome da lista>/.
    Devolve (salvos, falhas, já_baixados_antes, total, pasta)."""
    plat = platform_for_url(url)
    emit("status", "Lendo a lista…")
    info, entradas = listar_colecao(url, cookies)
    ctl.checkpoint()
    if not entradas:
        raise RuntimeError("não achei nenhum item nessa lista (privada? "
                           "tente Login do navegador na engrenagem)")
    pasta = os.path.join(out_dir, safe_name(info.get("title") or nome_da_colecao(url), 90))
    os.makedirs(pasta, exist_ok=True)

    manifesto = os.path.join(pasta, ".baixador_ids.txt")     # o que já foi baixado antes
    try:
        with open(manifesto, encoding="utf-8") as f:
            feitos = {linha.strip() for linha in f if linha.strip()}
    except OSError:
        feitos = set()

    total = len(entradas)
    largura = len(str(total))
    item_kind = "audio" if (audio and plat == "youtube") else "video"
    salvos, falhas, pulados = [], 0, 0

    for i, e in enumerate(entradas):
        ctl.checkpoint()
        eid = str(e.get("id") or e.get("url") or "")
        item_url = _entry_url(e, plat)
        indisponivel = (e.get("title") or "").lower() in ("[private video]", "[deleted video]")
        if not item_url or indisponivel:
            falhas += 1
            continue
        if eid and eid in feitos:
            pulados += 1
            continue
        emit("status", f"Baixando {i * 100 // total}%  ·  item {i + 1}/{total}")

        def sub_emit(evt, text, _i=i):
            if evt == "status":
                m = re.search(r"(\d+)%", text)
                if m:
                    geral = (_i + int(m.group(1)) / 100) / total * 100
                    emit("status", f"Baixando {geral:.0f}%  ·  item {_i + 1}/{total}")
                else:
                    emit("status", f"{text}  ·  item {_i + 1}/{total}")
            else:
                emit(evt, text)

        work = nova_pasta_de_trabalho(pasta)
        try:
            arquivos = _arquivos_prontos(
                _baixar_item_colecao(item_url, plat, item_kind, work, cookies, ffmpeg, sub_emit, ctl))
            if not arquivos:
                raise RuntimeError("nada foi baixado")
            ctl.checkpoint()
            sub_emit("status", "Organizando…")
            for a in arquivos:
                if kind == "playlist":                       # mantém a ordem da playlist
                    novo = os.path.join(os.path.dirname(a), f"{i + 1:0{largura}d} - {os.path.basename(a)}")
                    os.replace(a, novo)
                    a = novo
                destino = organizar(a, out_dir, ffmpeg, sub_emit, flat_dir=pasta)
                if destino:
                    salvos.append(destino)
            if eid:
                feitos.add(eid)
                with open(manifesto, "a", encoding="utf-8") as f:
                    f.write(eid + "\n")
                if IS_WIN and len(feitos) == 1:
                    try:
                        ctypes.windll.kernel32.SetFileAttributesW(manifesto, 2)   # oculto
                    except Exception:
                        pass
        except Exception as exc:
            if ctl.cancelled:
                raise
            falhas += 1
            diag(f"  item {i + 1}/{total} falhou: {short(str(exc), 160)}")
        finally:
            shutil.rmtree(work, ignore_errors=True)

    if not salvos and not pulados:
        raise RuntimeError(f"nenhum dos {total} itens pôde ser baixado. "
                           "Se a lista for privada, use Login do navegador na engrenagem.")
    return salvos, falhas, pulados, total, pasta


def friendly_error(exc):
    msg = re.sub(r"^ERROR:\s*", "", str(exc)).strip()
    low = msg.lower()
    dica = ""
    if "impersonate" in low or "empty media response" in low:
        dica = " Rode o Iniciar.bat (instala o curl-cffi) ou escolha o navegador na engrenagem."
    elif any(k in low for k in ("login", "cookies", "sign in", "private", "authenticat")):
        dica = " Dica: engrenagem > Login do navegador e tente de novo."
    elif "cookie" in low:
        dica = " Feche o navegador escolhido (ou escolha outro) e tente de novo."
    elif "ffmpeg" in low:
        dica = " Instale o ffmpeg (veja o Iniciar.bat)."
    elif "unsupported url" in low or "no video" in low:
        dica = " Esse link pode não ser suportado. Atualize o yt-dlp pelo Iniciar.bat."
    return (msg[:220] + dica) if msg else "erro desconhecido"


def reveal(path):
    try:
        if IS_WIN and os.path.isdir(path):
            os.startfile(os.path.normpath(path))
        elif IS_WIN:
            subprocess.Popen(["explorer", "/select,", os.path.normpath(path)])
        else:
            subprocess.Popen(["xdg-open", os.path.dirname(path)])
    except OSError:
        pass


# ---------------------------------------------------------------- tema escuro

def setup_style(root):
    root.configure(bg=BG)
    s = ttk.Style(root)
    s.theme_use("clam")
    s.configure(".", background=BG, foreground=FG, fieldbackground=SURFACE2,
                bordercolor=BORDER, lightcolor=BORDER, darkcolor=BORDER,
                troughcolor=SURFACE, focuscolor=BG, font=("Segoe UI", 10))
    s.configure("TFrame", background=BG)
    s.configure("Card.TFrame", background=SURFACE)
    s.configure("TLabel", background=BG, foreground=FG)
    s.configure("Muted.TLabel", background=BG, foreground=MUTED, font=("Segoe UI", 9))
    s.configure("Title.TLabel", background=BG, font=("Segoe UI", 15, "bold"))
    s.configure("Card.TLabel", background=SURFACE, foreground=FG)
    s.configure("CardTitle.TLabel", background=SURFACE, foreground=FG, font=("Segoe UI", 10, "bold"))
    s.configure("CardMuted.TLabel", background=SURFACE, foreground=MUTED, font=("Segoe UI", 9))

    s.configure("TButton", background=SURFACE2, foreground=FG, borderwidth=0,
                padding=(10, 6), relief="flat")
    s.map("TButton", background=[("active", BORDER), ("disabled", SURFACE)],
          foreground=[("disabled", MUTED)])
    s.configure("Accent.TButton", background=ACCENT, foreground="#ffffff", padding=(16, 7),
                font=("Segoe UI", 10, "bold"))
    s.map("Accent.TButton", background=[("active", ACCENT_H), ("disabled", SURFACE2)],
          foreground=[("disabled", MUTED)])
    s.configure("Icon.TButton", font=("Segoe UI Symbol", 14), padding=(9, 3))
    s.configure("Ghost.TButton", background=SURFACE, foreground=MUTED, padding=(6, 2))
    s.map("Ghost.TButton", background=[("active", SURFACE2)], foreground=[("active", FG)])
    s.configure("Close.TButton", background=SURFACE, foreground=MUTED, padding=(6, 2),
                font=("Segoe UI Symbol", 10))
    s.map("Close.TButton", background=[("active", SURFACE2)], foreground=[("active", FG)])

    s.configure("TCheckbutton", background=BG, foreground=FG, focuscolor=BG,
                indicatorbackground=SURFACE2, indicatorforeground=ACCENT)
    s.map("TCheckbutton", background=[("active", BG)],
          indicatorbackground=[("selected", ACCENT)])
    s.configure("TEntry", fieldbackground=SURFACE2, foreground=FG, insertcolor=FG,
                bordercolor=BORDER, padding=6)
    s.configure("TCombobox", fieldbackground=SURFACE2, background=SURFACE2, foreground=FG,
                arrowcolor=FG, bordercolor=BORDER, padding=4)
    s.map("TCombobox", fieldbackground=[("readonly", SURFACE2)],
          foreground=[("readonly", FG)], selectbackground=[("readonly", SURFACE2)],
          selectforeground=[("readonly", FG)])
    s.configure("Vertical.TScrollbar", background=SURFACE2, troughcolor=BG,
                bordercolor=BG, arrowcolor=MUTED, lightcolor=SURFACE2, darkcolor=SURFACE2)
    s.map("Vertical.TScrollbar",
          background=[("disabled", BG), ("active", BORDER), ("!disabled", SURFACE2)],
          arrowcolor=[("disabled", BG)])
    s.configure("Card.Horizontal.TProgressbar", background=ACCENT, troughcolor=SURFACE2,
                bordercolor=SURFACE, lightcolor=ACCENT, darkcolor=ACCENT, thickness=5)

    root.option_add("*TCombobox*Listbox.background", SURFACE2)
    root.option_add("*TCombobox*Listbox.foreground", FG)
    root.option_add("*TCombobox*Listbox.selectBackground", ACCENT)
    root.option_add("*TCombobox*Listbox.selectForeground", "#ffffff")


# ---------------------------------------------------------------- histórico, fila e varredura

HISTORY_PATH = os.path.join(APP_DIR, "historico.json")


def load_history():
    try:
        with open(HISTORY_PATH, encoding="utf-8") as f:
            dados = json.load(f)
        return dados if isinstance(dados, dict) else {}
    except ValueError:
        guardar_corrompido(HISTORY_PATH)
        return {}
    except OSError:
        return {}


def save_history(hist):
    itens = sorted(hist.items(), key=lambda kv: kv[1].get("when", 0))[-2000:]
    gravar_json(HISTORY_PATH, dict(itens))


class DownloadCancelled(Exception):
    pass


class JobCtl:
    """Controle de um download: pausar (bloqueia o progresso) e cancelar."""

    def __init__(self):
        self.cancelled = False
        self.paused = False

    def checkpoint(self):
        while self.paused and not self.cancelled:
            time.sleep(0.15)
        if self.cancelled:
            raise DownloadCancelled()


def scan_page_links(hwnd, base_url="", budget=4.0, max_nodes=4000):
    """Lê os links da página aberta (árvore de acessibilidade do navegador).
    Devolve (lista de urls de mídia, resumo para o diagnóstico)."""
    if not IS_WIN or not hwnd:
        return [], "sem janela/Windows"
    try:
        import uiautomation as auto
    except ImportError:
        return [], "uiautomation não instalado"
    import contextlib
    inicializador = getattr(auto, "UIAutomationInitializerInThread", None)
    contexto = inicializador() if inicializador else contextlib.nullcontext()
    achados, vistos = [], set()
    nos = links = 0
    t0 = time.monotonic()
    try:
        with contexto:
            win = auto.ControlFromHandle(hwnd)
            doc = win.DocumentControl(searchDepth=14)
            if not doc.Exists(0, 0):
                return [], "documento da página não encontrado (acessibilidade do navegador desligada?)"
            for ctrl, _depth in auto.WalkControl(doc, includeTop=False, maxDepth=70):
                nos += 1
                if nos > max_nodes or time.monotonic() - t0 > budget:
                    break
                if ctrl.ControlTypeName != "HyperlinkControl":
                    continue
                links += 1
                href = ""
                for getter in ("GetLegacyIAccessiblePattern", "GetValuePattern"):
                    try:
                        href = getattr(ctrl, getter)().Value or ""
                    except Exception:
                        href = ""
                    if href:
                        break
                if not href:
                    continue
                href = urljoin(base_url, href.strip()) if base_url else href.strip()
                if not href.startswith(("http://", "https://")):
                    continue
                chave = norm_url(href)
                if chave in vistos:
                    continue
                vistos.add(chave)
                if is_media_page(href):
                    achados.append(href)
    except Exception as exc:
        return achados, f"erro na leitura ({short(str(exc), 80)})"
    return achados, f"{nos} elementos, {links} links, {len(achados)} de mídia em {time.monotonic() - t0:.1f}s"


# ---------------------------------------------------------------- utilidades visuais

def hex_rgb(cor):
    cor = cor.lstrip("#")
    return tuple(int(cor[i:i + 2], 16) for i in (0, 2, 4))


def blend_hex(a, b, t):
    ra, rb = hex_rgb(a), hex_rgb(b)
    t = max(0.0, min(1.0, t))
    return "#%02x%02x%02x" % tuple(int(x + (y - x) * t) for x, y in zip(ra, rb))


def ease_out_cubic(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def ease_in_cubic(t):
    t = max(0.0, min(1.0, t))
    return t ** 3


def ease_out_back(t):
    t = max(0.0, min(1.0, t))
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2


def collapse_widget(root, frame, canvas, full_h, on_frame, on_done, dur=0.30):
    """Encolhe um item da lista até sumir; os de baixo sobem junto, suavemente."""
    t0 = time.monotonic()

    def step():
        try:
            f = min(1.0, (time.monotonic() - t0) / dur)
            k = 1 - ease_in_cubic(f)                  # 1 -> 0
            canvas.configure(height=max(1, int(full_h * k)))
            frame.pack_configure(pady=(0, int(8 * k)))
            if on_frame:
                on_frame(k, full_h)
            if f < 1.0:
                root.after(16, step)
            else:
                on_done()
        except tk.TclError:
            on_done()

    step()


FONT_CACHE = {}


def load_font(size, bold=False):
    chave = (size, bold)
    if chave in FONT_CACHE:
        return FONT_CACHE[chave]
    candidatos = (["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf",
                   "DejaVuSans-Bold.ttf"] if bold else
                  ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf",
                   "DejaVuSans.ttf"])
    fonte = None
    for caminho in candidatos:
        try:
            fonte = ImageFont.truetype(caminho, size=size)
            break
        except Exception:
            pass
    FONT_CACHE[chave] = fonte or ImageFont.load_default()
    return FONT_CACHE[chave]


def draw_platform_badge(canvas_img, x, y, size, plat):
    """Ícone pequeno e colorido da plataforma (desenhado em 4x e reduzido: bordas suaves)."""
    k = 4
    S = size * k
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r = int(S * 0.27)
    w = "#ffffff"
    if plat == "youtube":
        d.rounded_rectangle((0, int(S * .14), S - 1, int(S * .86)), radius=int(S * .26), fill="#ff0000")
        d.polygon([(S * .42, S * .34), (S * .42, S * .66), (S * .68, S * .5)], fill=w)
    elif plat == "instagram":
        grad = Image.linear_gradient("L").rotate(45, expand=False).resize((S, S))
        base = Image.composite(Image.new("RGB", (S, S), "#feda75"), Image.new("RGB", (S, S), "#c1358a"), grad)
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=r, fill=255)
        layer.paste(base, (0, 0), mask)
        d.rounded_rectangle((S * .22, S * .22, S * .78, S * .78), radius=int(S * .17), outline=w, width=max(2, S // 16))
        d.ellipse((S * .37, S * .37, S * .63, S * .63), outline=w, width=max(2, S // 16))
        d.ellipse((S * .64, S * .26, S * .72, S * .34), fill=w)
    elif plat == "tiktok":
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=r, fill="#0b0b0f")
        cx, top, bot = S * .47, S * .22, S * .64
        for off, cor in ((-S * .035, "#25f4ee"), (S * .035, "#fe2c55"), (0, w)):
            d.line((cx + off, top, cx + off, bot), fill=cor, width=max(3, S // 12))
            d.ellipse((cx + off - S * .17, bot - S * .06, cx + off + S * .03, bot + S * .14), fill=cor)
            d.arc((cx + off - S * .02, top - S * .02, cx + off + S * .3, top + S * .3), 270, 20, fill=cor,
                  width=max(3, S // 12))
    elif plat == "twitter":
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=r, fill="#0b0b0f")
        d.line((S * .27, S * .25, S * .73, S * .75), fill=w, width=max(3, S // 9))
        d.line((S * .73, S * .25, S * .27, S * .75), fill=w, width=max(3, S // 9))
    elif plat == "pinterest":
        d.ellipse((0, 0, S - 1, S - 1), fill="#e60023")
        d.text((S / 2, S / 2), "P", font=load_font(int(S * .62), True), fill=w, anchor="mm")
    elif plat == "kwai":
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=r, fill="#ff6a00")
        d.polygon([(S * .38, S * .28), (S * .38, S * .72), (S * .72, S * .5)], fill=w)
    else:
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=r, fill="#4a4a5a")
        d.text((S / 2, S / 2), "↓", font=load_font(int(S * .6), True), fill=w, anchor="mm")
    layer = layer.resize((size, size), getattr(Image, "Resampling", Image).LANCZOS)
    canvas_img.alpha_composite(layer, (int(x), int(y)))


# ---------------------------------------------------------------- item da lista

class Card:
    """Banner horizontal com miniatura, selo da plataforma, anel de progresso e animações."""

    H_FULL = 154
    H_COMPACT = 96
    ACTIVE = ("queued", "running", "paused")

    def __init__(self, app, cid, url, title, before=None, animate=True):
        self.app, self.cid, self.url = app, cid, url
        self.kind = None
        self.analyzed = False
        self.saved_path = None
        self.history = None
        self.state = "idle"        # idle | queued | running | paused | done | error
        self.ctl = None
        self.job_token = 0
        self._armed_until = 0.0
        self.compact = bool(app.compact)
        self.h = self.H_COMPACT if self.compact else self.H_FULL
        self.plat = platform_for_url(url)
        self.platform_name, _re, self.platform_color = PLATAFORMAS.get(
            self.plat, ("Link", "", MUTED))
        self.hint_title, self.hint_user = url_hint(url, self.plat)
        self.title_hint = title or ""
        self.title = short(self.title_hint or self.hint_title, 100)
        self.meta_text = "Pronto para baixar"
        self.source_thumb = None
        self._base_visual = None
        self._static_key = None
        self._static_img = None
        self._draw_job = None
        self._last_width = 0
        self._can_download = False
        self._download_queued = False
        self.status_text = "Pronto para baixar"
        self.status_color = "#eeeeF4"
        self.progress = None
        self._shown_p = 0.0
        self._hovered = False
        self._mouse = (0.5, 0.5)
        self._tilt = (0.0, 0.0)
        self._anim_job = None
        self._fx_job = None
        self._anim_phase = 0.0
        self._enter_t0 = time.monotonic() if animate else None
        self._exit = None            # (t0, duração) quando está saindo
        self._done_t0 = None
        self._dead = False
        self.photo = None

        self.frame = tk.Frame(app.list_inner, bg=BG, bd=0, highlightthickness=0)
        opts = {"fill": "x", "expand": True, "pady": (0, 8)}
        if before is not None:
            opts["before"] = before
        self.frame.pack(**opts)
        self.canvas = tk.Canvas(self.frame, height=self.h, bg=BG, bd=0,
                                highlightthickness=0, relief="flat", cursor="arrow")
        self.canvas.pack(fill="x", expand=True)
        self.canvas.bind("<Configure>", self._on_resize)
        self.canvas.bind("<Enter>", self._on_hover_enter)
        self.canvas.bind("<Motion>", self._on_hover_motion)
        self.canvas.bind("<Leave>", self._on_hover_leave)
        self.canvas.bind("<Button-1>", self._on_click)
        self._redraw()
        self._ensure_fx()

    # ------------------------------------------------------------ geometria
    def _geo(self, width):
        h = self.h
        if self.compact:
            th = h - 20
            return dict(tx=10, ty=10, tw=min(150, int(th * 16 / 9)), th=th, gap=16,
                        title=(23, 16), title_y=12, meta=(14, 12), meta_y=44, status_y=67,
                        badge=20, blur=14)
        return dict(tx=12, ty=12, tw=min(246, max(150, int(width * .235))), th=h - 24, gap=25,
                    title=(37, 27), title_y=31, meta=(17, 14), meta_y=83, status_y=119,
                    badge=28, blur=19)

    def _font(self, size, bold=False):
        return load_font(size, bold)

    # ------------------------------------------------------------ imagens
    def _cover_image(self, image, width, height):
        resampling = getattr(Image, "Resampling", Image).LANCZOS
        image = image.convert("RGB")
        scale = max(width / image.width, height / image.height)
        nw, nh = max(width, int(image.width * scale)), max(height, int(image.height * scale))
        image = image.resize((nw, nh), resampling)
        left = max(0, (nw - width) // 2)
        top = max(0, (nh - height) // 2)
        return image.crop((left, top, left + width, top + height))

    def _rounded_paste(self, base, image, xy, radius=13):
        image = image.convert("RGBA")
        mask = Image.new("L", image.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, image.width - 1, image.height - 1), radius=radius, fill=255)
        image.putalpha(mask)
        base.alpha_composite(image, xy)

    def _fit_text(self, draw, text, max_width, initial_size, bold=False, minimum=16):
        size = initial_size
        while size > minimum:
            font = self._font(size, bold)
            if draw.textbbox((0, 0), text, font=font)[2] <= max_width:
                return text, font
            size -= 1
        font = self._font(minimum, bold)
        while text and draw.textbbox((0, 0), text + "…", font=font)[2] > max_width:
            text = text[:-1]
        return text + ("…" if text else ""), font

    def _plat_rgb(self):
        try:
            return hex_rgb(self.platform_color)
        except Exception:
            return (139, 139, 154)

    def _gradient(self, width, height):
        cor = self._plat_rgb()
        topo = tuple(int(c * 0.40) + 14 for c in cor)
        mask = Image.linear_gradient("L").resize((width, height))
        return Image.composite(Image.new("RGB", (width, height), (24, 22, 29)),
                               Image.new("RGB", (width, height), topo), mask)

    def _wrap(self, draw, text, font, max_width, max_lines=2):
        def cortar(linha):
            while linha and draw.textbbox((0, 0), linha, font=font)[2] > max_width:
                linha = linha[:-1]
            return linha

        linhas, atual = [], ""
        for palavra in text.split():
            teste = f"{atual} {palavra}".strip()
            if draw.textbbox((0, 0), teste, font=font)[2] <= max_width:
                atual = teste
            else:
                if atual:
                    linhas.append(atual)
                atual = palavra
        if atual:
            linhas.append(atual)
        if len(linhas) > max_lines:
            linhas = linhas[:max_lines]
            ultima = linhas[-1]
            while ultima and draw.textbbox((0, 0), ultima + "…", font=font)[2] > max_width:
                ultima = ultima[:-1]
            linhas[-1] = ultima + "…"
        return [cortar(l) for l in linhas] or [""]

    def _make_backdrop(self, width, height):
        """Visual pesado (blur/textos) só é refeito quando algo muda; inclinação é barata."""
        ativo = self.state in self.ACTIVE
        key = (width, height, id(self.source_thumb), self.title, self.meta_text,
               self.status_text if not ativo else None, self.status_color, ativo,
               self.saved_path, self.analyzed, self.kind, bool(self.history), self.compact)
        if key != self._static_key or self._static_img is None:
            self._static_img = self._make_static(width, height)
            self._static_key = key
        canvas = self._static_img
        angle = max(-0.8, min(0.8, self._tilt[0] * 0.8))
        if abs(angle) > 0.03 and self._enter_t0 is None and self._exit is None:
            canvas = canvas.rotate(angle, resample=getattr(Image, "Resampling", Image).BILINEAR,
                                   center=(width / 2, height / 2), fillcolor=(8, 8, 12, 255))
        return canvas

    def _make_static(self, width, height):
        g = self._geo(width)
        width, height = max(1, width), max(1, height)
        if self.source_thumb is not None:
            base = self._cover_image(self.source_thumb, width, height)
        else:
            base = self._gradient(width, height)
        base = base.filter(ImageFilter.GaussianBlur(radius=g["blur"]))
        base = Image.blend(base, Image.new("RGB", base.size, (7, 7, 11)), 0.55)
        canvas = base.convert("RGBA")

        tx, ty, tw, th = g["tx"], g["ty"], g["tw"], g["th"]
        if self.source_thumb is not None:
            thumb = self._cover_image(self.source_thumb, tw, th)
            shadow = Image.new("RGBA", (tw + 12, th + 12), (0, 0, 0, 0))
            ImageDraw.Draw(shadow).rounded_rectangle(
                (2, 2, tw + 9, th + 9), radius=15, fill=(0, 0, 0, 145))
            canvas.alpha_composite(shadow, (tx - 5, ty - 4))
            self._rounded_paste(canvas, thumb, (tx, ty), 12)
        else:
            cor = self._plat_rgb()
            tile = tuple(int(c * 0.55) for c in cor) + (235,)
            self._rounded_paste(canvas, Image.new("RGBA", (tw, th), tile), (tx, ty), 12)

        draw = ImageDraw.Draw(canvas)
        if self.history and not self.saved_path_is_new():
            pill = "JÁ BAIXADO"
            f = self._font(11, True)
            pw = draw.textbbox((0, 0), pill, font=f)[2] + 18
            py = ty + th - 24
            draw.rounded_rectangle((tx + 6, py, tx + 6 + pw, py + 18), radius=9, fill=(10, 10, 14, 215))
            draw.text((tx + 6 + pw / 2, py + 9), pill, font=f, fill=OK, anchor="mm")

        text_x = tx + tw + g["gap"]
        max_text = max(120, width - text_x - 78)

        title = short(self.title, 100).upper()
        title, title_font = self._fit_text(draw, title, max_text, g["title"][0], True, g["title"][1])
        draw.text((text_x, g["title_y"]), title, font=title_font, fill="#ffffff")

        meta = self.meta_text
        linha, meta_font = self._fit_text(draw, meta, max_text, g["meta"][0], False, g["meta"][1])
        if linha == meta or self.compact:
            linhas_meta = [linha]
        else:
            meta_font = self._font(14)
            linhas_meta = self._wrap(draw, meta, meta_font, max_text, 2)
        meta_y = g["meta_y"] if len(linhas_meta) == 1 else g["meta_y"] - 7
        for i, texto in enumerate(linhas_meta):
            draw.text((text_x + 3, meta_y + i * 19), texto, font=meta_font, fill="#f1edf4")

        if self.state not in self.ACTIVE:
            status, status_font = self._fit_text(draw, self.status_text, max_text,
                                                 13 if not self.compact else 12, False, 11)
            sy = g["status_y"] + (3 if len(linhas_meta) > 1 else 0)
            draw.text((text_x + 3, sy), status, font=status_font, fill=self.status_color)

        if self.saved_path and self.state not in self.ACTIVE:
            draw.text((width - 37, height - 17), "↗", font=self._font(15), fill="#d7d4e2", anchor="mm")

        draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=16,
                               outline=(65, 63, 72, 150), width=1)
        return canvas

    def saved_path_is_new(self):
        """True se o arquivo acabou de ser baixado agora (não mostra 'já baixado')."""
        return self.state == "done"

    # ------------------------------------------------------------ desenho
    def _redraw(self):
        if self._dead:
            return
        try:
            width = max(300, self.canvas.winfo_width())
            self._base_visual = self._make_backdrop(width, self.h)
            self._show_visual()
        except tk.TclError:
            pass

    def _compose_motion(self, img):
        """Entrada (desliza de baixo + aparece) e saída (apaga) aplicadas sobre a imagem pronta."""
        now = time.monotonic()
        alpha, off = 1.0, 0
        if self._enter_t0 is not None:
            e = ease_out_cubic((now - self._enter_t0) / 0.40)
            alpha, off = e, int((1 - e) * 28)
            if e >= 1.0:
                self._enter_t0 = None
        if self._exit is not None:
            alpha = min(alpha, self._exit[0])       # fator k (1 -> 0) vindo do collapse
        if alpha >= 0.999 and off == 0:
            return img
        bg = Image.new("RGB", img.size, hex_rgb(BG))
        moved = Image.new("RGB", img.size, hex_rgb(BG))
        moved.paste(img.convert("RGB"), (0, off))
        return Image.blend(bg, moved, max(0.0, alpha))

    def _show_visual(self):
        if self._base_visual is None:
            return
        from PIL import ImageTk
        img = self._compose_motion(self._base_visual)
        self.photo = ImageTk.PhotoImage(img)
        self.canvas.delete("all")
        ch = int(self.canvas.cget("height"))
        self.canvas.create_image(0, -(self.h - ch) // 2, image=self.photo, anchor="nw", tags=("bg",))
        self._draw_overlay()

    def _draw_overlay(self):
        """Anel de progresso, controles, pulso de conclusão e selo ✓ (itens leves do Tk)."""
        c = self.canvas
        c.delete("fx")
        if self._exit is not None:
            return
        width = max(300, c.winfo_width())
        g = self._geo(width)
        now = time.monotonic()
        cx, cy = g["tx"] + g["tw"] / 2, g["ty"] + g["th"] / 2
        r = max(14, min(30, g["th"] / 2 - 9))
        ativo = self.state in self.ACTIVE

        if ativo:
            # texto de status e controles (à direita)
            text_x = g["tx"] + g["tw"] + g["gap"] + 3
            sy = g["status_y"]
            if self.state == "paused":
                msg = "pausado"
            elif self.state == "queued":
                msg = "na fila…"
            else:
                msg = self.status_text
            c.create_text(text_x, sy + 2, text=short(msg, 60), fill=WARN if self.state == "paused" else "#eeeeF4",
                          anchor="nw", font=("Segoe UI", -(13 if not self.compact else 12)), tags="fx")
            for (bx, by, kind) in self._ctl_buttons(width):
                c.create_oval(bx - 13, by - 13, bx + 13, by + 13, fill="#25232d", outline="#4a4658", tags="fx")
                if kind == "cancel":
                    c.create_line(bx - 5, by - 5, bx + 5, by + 5, fill="#ffffff", width=2, tags="fx")
                    c.create_line(bx + 5, by - 5, bx - 5, by + 5, fill="#ffffff", width=2, tags="fx")
                elif self.state == "paused":
                    c.create_polygon(bx - 4, by - 7, bx - 4, by + 7, bx + 7, by, fill="#ffffff",
                                     outline="", tags="fx")
                else:
                    for dx in (-5, 2):
                        c.create_rectangle(bx + dx, by - 6, bx + dx + 3, by + 6, fill="#ffffff",
                                           outline="", tags="fx")

        if self._done_t0 is not None:
            t = now - self._done_t0
            if t < 1.0:
                pulso = ease_out_cubic(t / 0.9)
                rr = r + 6 + 38 * pulso
                c.create_oval(cx - rr, cy - rr, cx + rr, cy + rr, outline=blend_hex(OK, BG, pulso),
                              width=max(1, int(4 * (1 - pulso)) + 1), tags="fx")
                if t < 0.75:
                    R = (r + 4) * ease_out_back(t / 0.30)
                else:
                    R = (r + 4) * max(0.0, 1 - (t - 0.75) / 0.25)
                if R > 1:
                    c.create_oval(cx - R, cy - R, cx + R, cy + R, fill=OK, outline="", tags="fx")
                    c.create_line(cx - R * .42, cy + R * .02, cx - R * .1, cy + R * .34, cx + R * .46, cy - R * .30,
                                  fill="#06281a", width=max(2, int(R * .16)), capstyle="round",
                                  joinstyle="round", tags="fx")
            else:
                self._done_t0 = None
        if self.state == "done":      # selo permanente de concluído
            bx, by = g["tx"] + g["tw"] - 15, g["ty"] + g["th"] - 15
            c.create_oval(bx - 10, by - 10, bx + 10, by + 10, fill=OK, outline="#0e0e12", width=2, tags="fx")
            c.create_line(bx - 4, by, bx - 1, by + 3, bx + 5, by - 4, fill="#06281a", width=2,
                          capstyle="round", joinstyle="round", tags="fx")

    def _ctl_buttons(self, width):
        by = self.h - (22 if self.compact else 24)
        return [(width - 64, by, "pause"), (width - 28, by, "cancel")]

    # ------------------------------------------------------------ animações
    def _needs_fx(self):
        return (self.state in self.ACTIVE or self._done_t0 is not None
                or self._enter_t0 is not None or self._exit is not None)

    def _ensure_fx(self):
        if self._fx_job is None and not self._dead:
            self._fx_tick()

    def _fx_tick(self):
        self._fx_job = None
        if self._dead:
            return
        try:
            if time.monotonic() - self.app.last_scroll < 0.20:
                self._fx_job = self.canvas.after(50, self._fx_tick)
                return
            if self._enter_t0 is not None or self._exit is not None:
                self._redraw()
            elif self._needs_fx():
                self._draw_overlay()
            if self._needs_fx():
                self._fx_job = self.canvas.after(33, self._fx_tick)
        except tk.TclError:
            pass

    def dismiss(self, on_done):
        """Saída: encolhe e some; os cards de baixo sobem suavemente."""
        if self._dead:
            return
        def on_frame(k, _h):
            self._exit = (k, 0)
            self._redraw()

        def done():
            self.destroy()
            on_done()

        self._cancel_jobs()
        collapse_widget(self.app.root, self.frame, self.canvas, self.h, on_frame, done)

    def _cancel_jobs(self):
        for nome in ("_anim_job", "_fx_job", "_draw_job"):
            job = getattr(self, nome, None)
            if job:
                try:
                    self.canvas.after_cancel(job)
                except tk.TclError:
                    pass
                setattr(self, nome, None)

    def destroy(self):
        self._dead = True
        self._cancel_jobs()
        try:
            self.frame.destroy()
        except tk.TclError:
            pass

    # ------------------------------------------------------------ hover
    def _on_resize(self, event):
        width = max(100, event.width)
        if width == self._last_width:
            return
        self._last_width = width
        if self._draw_job:
            try:
                self.canvas.after_cancel(self._draw_job)
            except tk.TclError:
                pass
        self._draw_job = self.canvas.after(50, self._redraw)

    def _on_hover_enter(self, _event=None):
        self._hovered = True
        self._start_animation()

    def _on_hover_motion(self, event):
        width = max(1, self.canvas.winfo_width())
        height = max(1, self.canvas.winfo_height())
        self._mouse = ((event.x / width - 0.5) * 2, (event.y / height - 0.5) * 2)

    def _on_hover_leave(self, _event=None):
        self._hovered = False
        self._mouse = (0.0, 0.0)
        self._start_animation()

    def _start_animation(self):
        if self._anim_job is None and not self._dead:
            self._animate_hover()

    def _animate_hover(self):
        self._anim_job = None
        if self._dead or self._exit is not None:
            return
        target_x = self._mouse[0] * 0.75 if self._hovered else 0.0
        target_y = self._mouse[1] * -0.55 if self._hovered else 0.0
        if time.monotonic() - self.app.last_scroll < 0.30:
            self._anim_job = self.canvas.after(80, self._animate_hover)
            return
        x, y = self._tilt
        self._tilt = (x + (target_x - x) * 0.22, y + (target_y - y) * 0.22)
        self._anim_phase += 0.22
        self._redraw()
        moving = (abs(self._tilt[0] - target_x) > 0.025 or abs(self._tilt[1] - target_y) > 0.025)
        if self._hovered or moving:
            self._anim_job = self.canvas.after(40, self._animate_hover)

    # ------------------------------------------------------------ cliques
    def _on_click(self, event):
        if self._exit is not None:
            return
        width = max(300, self.canvas.winfo_width())
        if self.state in self.ACTIVE:
            for bx, by, kind in self._ctl_buttons(width):
                if (event.x - bx) ** 2 + (event.y - by) ** 2 <= 17 ** 2:
                    if kind == "pause":
                        self.app.toggle_pause(self)
                    else:
                        self.app.cancel_download(self)
                    return
            return
        if self.saved_path and event.x >= width - 77 and event.y >= self.h - 34:
            reveal(self.saved_path)
            return
        if not self._can_download or self._download_queued:
            return
        if self.history and time.monotonic() > self._armed_until:
            self._armed_until = time.monotonic() + 5
            self.status_text = "já baixado — clique de novo para baixar outra vez"
            self.status_color = WARN
            self._redraw()
            self.canvas.after(5200, self._disarm)
            return
        self.app.download(self)

    def _disarm(self):
        if self._dead or self.state != "idle" or time.monotonic() < self._armed_until - 0.2:
            return
        if self.history:
            self.set_history(self.history)

    def action_kind(self):
        if self.kind == "video" and self.app.cfg.get("video_mode") == "audio":
            return "audio"
        return self.kind

    def refresh_button(self):
        if not self.analyzed:
            return
        self._can_download = bool(self.action_kind())
        try:
            self.canvas.configure(cursor="hand2" if self._can_download else "arrow")
        except tk.TclError:
            return
        self._redraw()

    # ------------------------------------------------------------ dados
    def set_history(self, entrada):
        self.history = entrada
        if entrada:
            quando = datetime.fromtimestamp(entrada.get("when", time.time())).strftime("%d/%m")
            self.saved_path = entrada.get("path")
            self.status_text = f"já baixado em {quando}  ·  clique para baixar de novo"
            self.status_color = WARN
        self._redraw()

    def set_meta(self, meta):
        meta = meta or {}
        self.analyzed = True
        self.kind = meta.get("kind")
        self.title = short(meta.get("title") or self.title_hint or self.hint_title, 100)
        partes = []
        if self.kind == "playlist":
            partes.append("Playlist")
        elif self.kind == "board":
            partes.append("Pasta do Pinterest")
        if meta.get("uploader"):
            partes.append(short(meta["uploader"], 28))
        if meta.get("count"):
            partes.append(f"{meta['count']} itens")
        if meta.get("duration"):
            partes.append(fmt_duration(meta["duration"]))
        if self.kind == "image" and meta.get("size"):
            partes.append(meta["size"])
        if meta.get("height") and self.kind == "video":
            partes.append(f"até {meta['height']}p")
        nota = meta.get("note") or ""
        if self.kind is None:
            self.meta_text = nota or "Não achei vídeo nem imagem para baixar nesse link"
        else:
            texto = "  ·  ".join(partes)
            if nota:
                texto = f"{texto}  ·  {nota}" if texto else nota
            self.meta_text = texto or "Pronto para baixar"
        pil = meta.get("thumb")
        if pil is not None:
            self.source_thumb = pil.copy()
        self.refresh_button()

    def start_job(self, ctl, token):
        self.ctl, self.job_token = ctl, token
        self._download_queued = True
        self.state = "queued"
        self.progress, self._shown_p = None, 0.0
        self.status_text, self.status_color = "na fila", MUTED
        self._armed_until = 0.0
        self._redraw()
        self._ensure_fx()

    def set_status(self, text, color=MUTED):
        self.status_text = text
        self.status_color = color
        match = re.search(r"(\d+)%", text)
        self.progress = int(match.group(1)) if match and color == MUTED else None
        if self.state == "queued":
            self.state = "running"
            self._static_key = None
        self._redraw()
        self._ensure_fx()

    def reset_idle(self, text):
        self.state = "idle"
        self.ctl = None
        self._download_queued = False
        self.progress, self._shown_p = None, 0.0
        self.status_text, self.status_color = text, MUTED
        self._redraw()

    def finish(self, ok, text, path=None):
        self.progress = None
        self.ctl = None
        if not ok:
            self._download_queued = False
            self.state = "error"
        else:
            self.state = "done"
            self._done_t0 = time.monotonic()
        self.status_text, self.status_color = text, (OK if ok else ERR)
        if ok and path:
            self.saved_path = path
        self._static_key = None
        self._redraw()
        self._ensure_fx()

    def set_compact(self, compact):
        self.compact = bool(compact)
        self.h = self.H_COMPACT if self.compact else self.H_FULL
        self._static_key = None
        try:
            self.canvas.configure(height=self.h)
        except tk.TclError:
            return
        self._redraw()


class Skeleton:
    """Marcador de 'lendo o link…': faixa de brilho passando enquanto o card não fica pronto."""

    def __init__(self, app, url):
        self.app, self.url = app, url
        self.plat = platform_for_url(url)
        self.name = PLATAFORMAS.get(self.plat, ("o link",))[0]
        self.compact = bool(app.compact)
        self.h = Card.H_COMPACT if self.compact else Card.H_FULL
        self._dead = False
        self._job = None
        self._phase = 0.0
        self._base = None
        self._band = None
        self.photo = None
        self.frame = tk.Frame(app.list_inner, bg=BG, bd=0, highlightthickness=0)
        self.frame.pack(fill="x", expand=True, pady=(0, 8))
        self.canvas = tk.Canvas(self.frame, height=self.h, bg=BG, bd=0, highlightthickness=0)
        self.canvas.pack(fill="x", expand=True)
        self.canvas.bind("<Configure>", lambda e: self._rebuild())
        self._tick()

    def _rebuild(self):
        width = max(300, self.canvas.winfo_width())
        h = self.h
        base = Image.new("RGBA", (width, h), (23, 22, 29, 255))
        d = ImageDraw.Draw(base)
        tw = min(246, max(150, int(width * .235))) if not self.compact else min(150, int((h - 20) * 16 / 9))
        pad = 12 if not self.compact else 10
        d.rounded_rectangle((pad, pad, pad + tw, h - pad), radius=12, fill=(36, 34, 44, 255))
        tx = pad + tw + (25 if not self.compact else 16)
        d.rounded_rectangle((tx, pad + 16, min(width - 90, tx + 280), pad + 36), radius=8, fill=(42, 40, 52, 255))
        d.rounded_rectangle((tx, pad + 48, min(width - 90, tx + 190), pad + 64), radius=8, fill=(36, 34, 44, 255))
        d.text((tx + 2, h - pad - 24), f"Lendo o link do {self.name}…", font=load_font(12), fill=(139, 139, 154, 255))
        d.rounded_rectangle((0, 0, width - 1, h - 1), radius=16, outline=(65, 63, 72, 150), width=1)
        self._base = base
        band_w = 150
        band = Image.new("RGBA", (band_w, h), (0, 0, 0, 0))
        px = band.load()
        for x in range(band_w):
            a = int(46 * (1 - abs(x - band_w / 2) / (band_w / 2)) ** 1.6)
            for y in range(h):
                px[x, y] = (255, 255, 255, a)
        self._band = band.rotate(-14, resample=getattr(Image, "Resampling", Image).BILINEAR, expand=False)
        self._paint()

    def _paint(self):
        if self._base is None or self._dead:
            return
        from PIL import ImageTk
        w = self._base.width
        x = int((self._phase % 1.0) * (w + 300)) - 220
        frame = self._base.copy()
        sx0, dx0 = max(0, -x), max(0, x)
        sx1 = min(self._band.width, w - x)
        if sx1 > sx0:
            frame.alpha_composite(self._band.crop((sx0, 0, sx1, self._band.height)), (dx0, 0))
        # recorta o brilho para os cantos arredondados
        mask = Image.new("L", frame.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, frame.width - 1, frame.height - 1), radius=16, fill=255)
        out = Image.new("RGB", frame.size, hex_rgb(BG))
        out.paste(frame.convert("RGB"), (0, 0), mask)
        self.photo = ImageTk.PhotoImage(out)
        ch = int(self.canvas.cget("height"))
        self.canvas.delete("all")
        self.canvas.create_image(0, -(self.h - ch) // 2, image=self.photo, anchor="nw")

    def _tick(self):
        self._job = None
        if self._dead:
            return
        try:
            if time.monotonic() - self.app.last_scroll >= 0.2:
                self._phase += 0.035
                self._paint()
            self._job = self.canvas.after(45, self._tick)
        except tk.TclError:
            pass

    def set_compact(self, compact):
        self.compact = bool(compact)
        self.h = Card.H_COMPACT if self.compact else Card.H_FULL
        try:
            self.canvas.configure(height=self.h)
        except tk.TclError:
            return
        self._rebuild()

    def destroy(self):
        self._dead = True
        if self._job:
            try:
                self.canvas.after_cancel(self._job)
            except tk.TclError:
                pass
        try:
            self.frame.destroy()
        except tk.TclError:
            pass

    def collapse(self, on_done):
        def on_frame(k, _h):
            self._paint()

        def done():
            self.destroy()
            on_done()

        collapse_widget(self.app.root, self.frame, self.canvas, self.h, on_frame, done, dur=0.25)


class EmptyState(tk.Canvas):
    """Tela vazia: ilustração leve que flutua + dica de uso + plataformas aceitas."""

    def __init__(self, master):
        super().__init__(master, bg=BG, bd=0, highlightthickness=0, height=340)
        self._phase = 0.0
        self._job = None
        self._last = 0
        self.bind("<Configure>", self._on_conf)

    def _on_conf(self, e):
        if e.width != self._last:
            self._last = e.width
            self._draw()

    def pack(self, *a, **k):
        super().pack(*a, **k)
        if self._job is None:
            self._float()

    def pack_forget(self):
        super().pack_forget()
        if self._job:
            try:
                self.after_cancel(self._job)
            except tk.TclError:
                pass
            self._job = None

    def _round(self, x1, y1, x2, y2, r, **kw):
        pts = [x1 + r, y1, x2 - r, y1, x2, y1, x2, y1 + r, x2, y2 - r, x2, y2, x2 - r, y2,
               x1 + r, y2, x1, y2, x1, y2 - r, x1, y1 + r, x1, y1]
        return self.create_polygon(pts, smooth=True, **kw)

    def _draw(self):
        self.delete("all")
        w = max(300, self.winfo_width())
        cx = w / 2
        # ilustração (grupo "ill" flutua)
        self._round(cx - 92, 62, cx + 78, 160, 16, fill="#17171d", outline="#262632", tags="ill")
        self._round(cx - 80, 46, cx + 90, 144, 16, fill="#1d1d26", outline="#33333f", tags="ill")
        self._round(cx - 68, 58, cx - 8, 112, 10, fill="#2a2740", outline="", tags="ill")
        self.create_polygon(cx - 46, 72, cx - 46, 98, cx - 24, 85, fill=ACCENT_H, outline="", tags="ill")
        self._round(cx + 4, 62, cx + 70, 72, 4, fill="#3a3848", outline="", tags="ill")
        self._round(cx + 4, 80, cx + 52, 88, 4, fill="#2c2a38", outline="", tags="ill")
        self._round(cx + 4, 100, cx + 62, 106, 3, fill="#2c2a38", outline="", tags="ill")
        self.create_oval(cx + 76, 38, cx + 90, 52, fill="#165d44", outline="", tags="ill")
        self.create_oval(cx + 79, 41, cx + 87, 49, fill=OK, outline="", tags="ill")
        # seta indicando que "cai" na lista
        self.create_line(cx + 6, 156, cx + 6, 178, fill="#3a3848", width=3, capstyle="round", tags="ill")
        self.create_polygon(cx - 3, 174, cx + 15, 174, cx + 6, 188, fill="#3a3848", outline="", tags="ill")
        self.create_text(cx, 222, text="Nada por aqui ainda", fill=FG,
                         font=("Segoe UI", 14, "bold"))
        self.create_text(cx, 252, justify="center", fill=MUTED, font=("Segoe UI", 10),
                         text="Abra um vídeo ou post no navegador\nou copie o link (Ctrl+C): ele aparece aqui sozinho.")
        # chips das plataformas
        nomes = [("YouTube", "#ff4d4d"), ("Instagram", "#e1306c"), ("TikTok", "#25f4ee"),
                 ("X", "#1d9bf0"), ("Pinterest", "#e60023"), ("Kwai", "#ff8a00")]
        larg = [len(n) * 7 + 26 for n, _ in nomes]
        total = sum(larg) + 8 * (len(nomes) - 1)
        if total > w - 24:       # janela estreita: duas linhas
            linhas = [nomes[:3], nomes[3:]]
        else:
            linhas = [nomes]
        y = 292
        for grupo in linhas:
            lw = sum(len(n) * 7 + 26 for n, _ in grupo) + 8 * (len(grupo) - 1)
            x = cx - lw / 2
            for nome, cor in grupo:
                cw = len(nome) * 7 + 26
                self._round(x, y, x + cw, y + 22, 11, fill="#17171d", outline="#262632")
                self.create_oval(x + 8, y + 8, x + 14, y + 14, fill=cor, outline="")
                self.create_text(x + 19, y + 11, text=nome, fill=MUTED, anchor="w", font=("Segoe UI", 8))
                x += cw + 8
            y += 28

    def _float(self):
        self._job = None
        try:
            if not self.winfo_ismapped():
                return
            self._phase += 0.09
            dy = math.sin(self._phase) * 0.9
            self.move("ill", 0, dy - getattr(self, "_last_dy", 0.0))
            self._last_dy = dy
            self._job = self.after(60, self._float)
        except tk.TclError:
            pass


# ---------------------------------------------------------------- bandeja do Windows

try:
    import pystray
    HAS_TRAY = True
except Exception:       # sem pystray (ou sem ambiente gráfico): funciona sem bandeja
    pystray = None
    HAS_TRAY = False


def tray_image(count=0):
    """Ícone da bandeja: quadrado roxo com seta e, se houver novos, bolinha com o número."""
    S = 64
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((2, 2, S - 3, S - 3), radius=15, fill=ACCENT)
    d.line((32, 14, 32, 38), fill="#ffffff", width=7)
    d.polygon([(18, 33), (46, 33), (32, 49)], fill="#ffffff")
    d.line((17, 54, 47, 54), fill="#ffffff", width=5)
    if count > 0:
        d.ellipse((30, 0, 63, 33), fill=OK, outline="#0e0e12", width=3)
        d.text((46.5, 16.5), str(count) if count < 10 else "9+", font=load_font(22, True),
               fill="#06281a", anchor="mm")
    return img


# ---------------------------------------------------------------- interface

class App:
    def __init__(self, root):
        self.root = root
        self.cfg = load_config()
        self.compact = True          # só existe o modo compacto
        self.history = load_history()
        self.skeletons = {}
        self.next_token = 1
        self._run_cv = threading.Condition()
        self._running = 0
        self.last_browser_hwnd = None
        self.scan_base = ""
        self.page_changed_at = 0.0
        self.scanning = False
        self.tray = None
        self.hidden = False
        self.ffmpeg = find_ffmpeg()
        self.events = queue.Queue()
        self.job_q = queue.Queue()
        self.meta_q = queue.Queue()
        self.cards = {}
        self.cards_by_url = {}
        self.pending = {}            # análises em andamento (o card só aparece pronto)
        self.failed = {}             # url -> quando falhou (evita repetir sem parar)
        self.last_scroll = 0.0
        self._scroll_target = 0.0
        self._scroll_job = None
        self.next_cid = 1
        self.unseen = 0
        self.settings = None
        self.fg_proc, self.fg_title = "", ""
        self.last_browser_url = None
        self.fg_key = None
        self.fg_url = None
        self.last_clip = self._read_clipboard() or ""

        self.var_dir = tk.StringVar(value=self.cfg["base_dir"] or downloads_dir())
        self.var_path = tk.StringVar()
        self.var_monitor = tk.BooleanVar(value=self.cfg["monitor"])
        self.var_clip = tk.BooleanVar(value=self.cfg["clipboard"])
        self.var_top = tk.BooleanVar(value=self.cfg["topmost"])
        self.var_cookie = tk.StringVar(value=next(
            (lbl for lbl, val in COOKIE_OPTIONS if val == self.cfg["cookies_browser"]),
            COOKIE_OPTIONS[0][0]))
        self.var_scan = tk.BooleanVar(value=bool(self.cfg.get("scan_page", True)))
        self.var_compact = tk.BooleanVar(value=self.compact)
        self.var_tray = tk.BooleanVar(value=bool(self.cfg.get("tray", True)))
        self.var_parallel = tk.StringVar(value=str(self.cfg.get("parallel", 2)))
        self.var_vmode = tk.StringVar(value=next(
            (lbl for lbl, val in VIDEO_MODE_OPTIONS if val == self.cfg["video_mode"]),
            VIDEO_MODE_OPTIONS[0][0]))
        self._update_path_label()

        root.title("Download Tool")
        aplicar_icone(root)
        sw = root.winfo_screenwidth()
        root.geometry(f"560x720+{max(sw - 580, 0)}+40")
        root.minsize(500, 400)
        setup_style(root)
        self._build_ui()
        root.attributes("-topmost", self.var_top.get())
        root.bind("<FocusIn>", self._on_focus)
        dark_titlebar(root)

        for _ in range(3):                 # 3 vagas de download; o limite real vem da config
            threading.Thread(target=self._worker, daemon=True).start()
        threading.Thread(target=self._scan_worker, daemon=True).start()
        threading.Thread(target=self._escutar_abrir, daemon=True).start()
        root.protocol("WM_DELETE_WINDOW", self._on_close)
        root.bind("<Unmap>", self._on_unmap)
        self._setup_tray()
        for _ in range(2):                 # 2 análises em paralelo (uma lenta não trava as outras)
            threading.Thread(target=self._meta_worker, daemon=True).start()
        self._pulse_phase = 0
        self.root.after(800, self._tick)
        self.root.after(150, self._pump)
        self.root.after(700, self._pulse_status_dot)

    def out_dir(self):
        return archive_dir(self.var_dir.get())

    def _update_path_label(self):
        self.var_path.set(f"Salva em: {self.out_dir()}")

    def _build_ui(self):
        main = ttk.Frame(self.root, padding=(16, 14, 16, 12))
        main.pack(fill="both", expand=True)

        topo = ttk.Frame(main)
        topo.pack(fill="x", pady=(0, 5))
        tk.Button(topo, text="⚙", command=self._open_settings, bg=BG, fg=MUTED,
                  activebackground=BG, activeforeground=FG, relief="flat", bd=0,
                  highlightthickness=0, font=("Segoe UI Symbol", 15), cursor="hand2").pack(side="right")

        st = ttk.Frame(main)
        st.pack(fill="x", pady=(2, 12))
        self.dot = tk.Label(st, text="●", bg=BG, fg=MUTED, font=("Segoe UI Symbol", 10))
        self.dot.pack(side="left")
        self.lbl_app = ttk.Label(st, text="Aguardando…", style="Muted.TLabel")
        self.lbl_app.pack(side="left", padx=(6, 0))

        lh = ttk.Frame(main)
        lh.pack(fill="x")
        ttk.Label(lh, text="ENCONTRADOS", style="Muted.TLabel").pack(side="left")

        wrap = ttk.Frame(main)
        wrap.pack(fill="both", expand=True, pady=(4, 0))
        
        self.canvas = tk.Canvas(wrap, bg=BG, highlightthickness=0, bd=0)
        sb = ttk.Scrollbar(wrap, orient="vertical", command=self._yview_cmd)
        self.canvas.configure(yscrollcommand=sb.set)
        self.scrollbar = sb
        self.canvas.pack(side="left", fill="both", expand=True)
        
        self.list_inner = tk.Frame(self.canvas, bg=BG)
        self.win_id = self.canvas.create_window((0, 0), window=self.list_inner, anchor="nw")
        
        self.list_inner.bind("<Configure>", self._on_list_configure)
        self.canvas.bind("<Configure>", self._on_canvas_configure)
        self.root.bind_all("<MouseWheel>", self._on_wheel)

        self.empty = EmptyState(self.list_inner)
        self.empty.pack(fill="x", pady=(10, 0))

    def _on_canvas_configure(self, event):
        self.canvas.itemconfigure(self.win_id, width=event.width)
        self.root.after_idle(self._sync_scrollbar)

    def _on_list_configure(self, _event=None):
        self.canvas.configure(scrollregion=self.canvas.bbox("all"))
        self.root.after_idle(self._sync_scrollbar)

    def _sync_scrollbar(self):
        try:
            bbox = self.canvas.bbox("all")
            if not bbox:
                self.scrollbar.place_forget()
                return
            conteudo = bbox[3] - bbox[1]
            visivel = max(1, self.canvas.winfo_height())
            if conteudo > visivel + 2:
                self.scrollbar.place(relx=1.0, rely=0, relheight=1, anchor="ne", width=8)
            else:
                self.scrollbar.place_forget()
                self.canvas.yview_moveto(0)
        except tk.TclError:
            pass

    def _yview_cmd(self, *args):
        self.last_scroll = time.monotonic()
        self.canvas.yview(*args)

    def _scroll_metrics(self):
        bbox = self.canvas.bbox("all")
        if not bbox:
            return 0, 0, 0
        total = max(1, bbox[3] - bbox[1])
        return total, total - max(1, self.canvas.winfo_height()), bbox[1]

    def _on_wheel(self, e):
        w = self.root.winfo_containing(e.x_root, e.y_root)
        while w is not None:
            if w is self.canvas:
                total, maxoff, _top = self._scroll_metrics()
                if maxoff > 2:
                    passos = e.delta / 120 or (1 if e.delta > 0 else -1)
                    base = (self.canvas.yview()[0] * total) if self._scroll_job is None else self._scroll_target
                    self._scroll_target = max(0.0, min(float(maxoff), base - passos * 110))
                    self.last_scroll = time.monotonic()
                    if self._scroll_job is None:
                        self._scroll_step()
                return
            w = getattr(w, "master", None)

    def _scroll_step(self):
        """Rolagem com inércia: anda uma fração da distância restante a cada quadro."""
        try:
            total, maxoff, _top = self._scroll_metrics()
            if maxoff <= 2:
                self._scroll_job = None
                return
            atual = self.canvas.yview()[0] * total
            falta = self._scroll_target - atual
            self.last_scroll = time.monotonic()
            if abs(falta) < 1.2:
                self.canvas.yview_moveto(self._scroll_target / total)
                self._scroll_job = None
                return
            passo = falta * 0.26
            if abs(passo) < 1.5:
                passo = 1.5 if falta > 0 else -1.5
            self.canvas.yview_moveto((atual + passo) / total)
            self._scroll_job = self.root.after(16, self._scroll_step)
        except tk.TclError:
            self._scroll_job = None

    def _open_settings(self):
        if self.settings is not None and self.settings.winfo_exists():
            self.settings.lift()
            return
        win = tk.Toplevel(self.root)
        self.settings = win
        win.title("Configurações")
        win.configure(bg=BG)
        win.transient(self.root)
        win.resizable(False, False)
        dark_titlebar(win)
        f = ttk.Frame(win, padding=20)
        f.pack(fill="both", expand=True)
        f.columnconfigure(0, weight=1)
        linha = [0]

        def prox():
            linha[0] += 1
            return linha[0]

        ttk.Label(f, text="Configurações", style="Title.TLabel").grid(
            row=0, column=0, columnspan=3, sticky="w", pady=(0, 14))

        ttk.Label(f, text="Onde criar a pasta de downloads").grid(
            row=prox(), column=0, columnspan=3, sticky="w")
        r = prox()
        ttk.Entry(f, textvariable=self.var_dir, state="readonly", width=44).grid(
            row=r, column=0, sticky="ew", pady=(4, 0))
        ttk.Button(f, text="Escolher…", command=self._choose_dir).grid(row=r, column=1, padx=(6, 0), pady=(4, 0))
        ttk.Button(f, text="Abrir", command=self._open_dir).grid(row=r, column=2, padx=(6, 0), pady=(4, 0))
        ttk.Label(f, textvariable=self.var_path, style="Muted.TLabel", wraplength=470,
                  justify="left").grid(row=prox(), column=0, columnspan=3, sticky="w", pady=(4, 0))
        ttk.Label(f, text="Dentro dela: imagens / videos / audios", style="Muted.TLabel").grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(0, 14))

        for texto, var, cmd in (
                ("Detectar o navegador que estou usando", self.var_monitor, self._save),
                ("Varrer a página inteira a cada 20 s (feeds do Instagram, Pinterest…)", self.var_scan, self._save),
                ("Detectar links copiados (Ctrl+C)", self.var_clip, self._save),
                ("Manter esta janela sempre no topo", self.var_top, self._toggle_top)):
            ttk.Checkbutton(f, text=texto, variable=var, command=cmd).grid(
                row=prox(), column=0, columnspan=3, sticky="w", pady=2)
        if HAS_TRAY:
            ttk.Checkbutton(f, text="Fechar/minimizar manda para a bandeja do Windows",
                            variable=self.var_tray, command=self._save).grid(
                row=prox(), column=0, columnspan=3, sticky="w", pady=2)

        ttk.Label(f, text="Downloads ao mesmo tempo").grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(14, 0))
        par = ttk.Combobox(f, textvariable=self.var_parallel, state="readonly", width=6,
                           values=["1", "2", "3"])
        par.grid(row=prox(), column=0, sticky="w", pady=(4, 0))
        par.bind("<<ComboboxSelected>>", lambda e: self._save())

        ttk.Label(f, text="Quando o link for um vídeo, baixar como").grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(14, 0))
        vm = ttk.Combobox(f, textvariable=self.var_vmode, state="readonly", width=24,
                          values=[lbl for lbl, _ in VIDEO_MODE_OPTIONS])
        vm.grid(row=prox(), column=0, sticky="w", pady=(4, 0))
        vm.bind("<<ComboboxSelected>>", lambda e: self._save())

        ttk.Label(f, text="Login do navegador (Instagram/TikTok, se pedir)").grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(14, 0))
        cb = ttk.Combobox(f, textvariable=self.var_cookie, state="readonly", width=24,
                          values=[lbl for lbl, _ in COOKIE_OPTIONS])
        cb.grid(row=prox(), column=0, sticky="w", pady=(4, 0))
        cb.bind("<<ComboboxSelected>>", lambda e: self._save())
        ttk.Label(f, text="Só precisa se o site pedir login. Feche esse navegador antes de baixar;\n"
                          "Chrome/Brave/Edge recentes às vezes bloqueiam essa leitura (Firefox costuma funcionar).",
                  style="Muted.TLabel", justify="left").grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(2, 14))

        if self.ffmpeg:
            ttk.Label(f, text="ffmpeg: encontrado (qualidade máxima + conversões ativas)",
                      style="Muted.TLabel").grid(row=prox(), column=0, columnspan=3, sticky="w")
        else:
            tk.Label(f, bg=BG, fg=WARN, justify="left", font=("Segoe UI", 9),
                     text="ffmpeg não encontrado: sem ele não há MP3, junção em máxima\n"
                          "qualidade nem conversão. Instale: winget install Gyan.FFmpeg").grid(
                row=prox(), column=0, columnspan=3, sticky="w")

        ttk.Button(f, text="Limpar histórico de downloads", command=self._clear_history).grid(
            row=prox(), column=0, columnspan=3, sticky="w", pady=(12, 0))
        ttk.Button(f, text="Fechar", style="Accent.TButton", command=win.destroy).grid(
            row=prox(), column=0, columnspan=3, sticky="e", pady=(16, 0))

        win.update_idletasks()
        x = self.root.winfo_rootx() + 20
        y = self.root.winfo_rooty() + 40
        win.geometry(f"+{x}+{y}")

    def _clear_history(self):
        if messagebox.askyesno("Histórico", "Esquecer tudo o que já foi baixado?",
                               parent=self.settings or self.root):
            self.history = {}
            save_history(self.history)

    def _set_compact(self, valor):
        self.compact = bool(valor)
        self.var_compact.set(self.compact)
        self.cfg["compact"] = self.compact
        save_config(self.cfg)
        for card in self.cards.values():
            card.set_compact(self.compact)
        for sk in self.skeletons.values():
            sk.set_compact(self.compact)
        self.root.after_idle(self._sync_scrollbar)

    def _toggle_top(self):
        self.root.attributes("-topmost", self.var_top.get())
        self._save()

    def _save(self):
        self.cfg["monitor"] = self.var_monitor.get()
        self.cfg["clipboard"] = self.var_clip.get()
        self.cfg["topmost"] = self.var_top.get()
        self.cfg["base_dir"] = self.var_dir.get()
        self.cfg["cookies_browser"] = dict(COOKIE_OPTIONS).get(self.var_cookie.get(), "")
        self.cfg["video_mode"] = dict(VIDEO_MODE_OPTIONS).get(self.var_vmode.get(), "video")
        self.cfg["scan_page"] = self.var_scan.get()
        self.cfg["compact"] = self.compact
        self.cfg["tray"] = self.var_tray.get()
        try:
            self.cfg["parallel"] = max(1, min(3, int(self.var_parallel.get())))
        except ValueError:
            self.cfg["parallel"] = 2
        save_config(self.cfg)
        if self.cfg["tray"] and self.tray is None:
            self._setup_tray()
        elif not self.cfg["tray"] and self.tray is not None:
            self._stop_tray()
        with self._run_cv:
            self._run_cv.notify_all()
        self._update_path_label()
        for card in self.cards.values():
            card.refresh_button()

    def _choose_dir(self):
        escolha = filedialog.askdirectory(parent=self.settings or self.root,
                                          initialdir=self.var_dir.get() or downloads_dir(),
                                          title="Escolha onde criar a pasta de downloads")
        if not escolha:
            return
        self.var_dir.set(os.path.normpath(escolha))
        self._save()
        try:
            ensure_dirs(self.out_dir())
        except OSError as exc:
            messagebox.showerror("Erro", f"Não consegui usar esse local:\n{exc}")

    def _open_dir(self):
        pasta = self.out_dir()
        try:
            ensure_dirs(pasta)
            if IS_WIN:
                os.startfile(pasta)
            else:
                subprocess.Popen(["xdg-open", pasta])
        except OSError as exc:
            messagebox.showerror("Erro", str(exc))

    def _tick(self):
        try:
            hwnd, proc, titulo, pid = foreground_window()
            if proc and pid != os.getpid():
                self.fg_proc, self.fg_title = proc, titulo
            self._refresh_header()
            if self.var_monitor.get() and proc in BROWSERS and pid != os.getpid():
                self.last_browser_hwnd = hwnd
                self._check_browser(hwnd, titulo)
            if self.var_clip.get():
                self._check_clipboard()
        except Exception:
            log_error()
        self.root.after(1500, self._tick)

    def _pulse_status_dot(self):
        try:
            ativo = self.fg_proc in BROWSERS and self.var_monitor.get()
            if ativo:
                cores = ("#238b63", OK, "#238b63", "#31b982")
                self.dot.config(fg=cores[self._pulse_phase % len(cores)])
                self._pulse_phase += 1
            self.root.after(720, self._pulse_status_dot)
        except tk.TclError:
            return

    def _refresh_header(self):
        if not IS_WIN:
            cor, texto = MUTED, "Detecção de janela só funciona no Windows (links copiados funcionam)"
        elif not self.var_monitor.get():
            cor, texto = MUTED, "Monitor do navegador desligado (engrenagem para ligar)"
        elif self.fg_proc in BROWSERS:
            cor = OK
            texto = f"Analisando {app_label(self.fg_proc)}  ·  {short(clean_title(self.fg_title), 45)}"
            if self.scanning:
                texto += "  ·  lendo a página…"
        elif self.fg_proc:
            cor = WARN
            texto = f"Janela ativa: {app_label(self.fg_proc)}  ·  não é navegador (só links copiados)"
        else:
            cor, texto = MUTED, "Aguardando uma janela…"
        self.dot.config(fg=cor)
        self.lbl_app.config(text=texto)

    def _check_browser(self, hwnd, titulo):
        chave = (hwnd, titulo)
        if chave != self.fg_key:
            self.fg_key = chave
            self.fg_url = browser_address(hwnd)
        url = extract_url(self.fg_url or "")
        if not url or url == self.last_browser_url:
            return
        self.last_browser_url = url
        self.scan_base = url
        self.page_changed_at = time.monotonic()
        if is_media_page(url):
            self.add_card(url, clean_title(titulo))
        self._maybe_collection(url)

    def _maybe_collection(self, url):
        """Playlist do YouTube ou pasta do Pinterest: oferece o download da lista toda."""
        alvo = collection_target(url)
        if alvo:
            self.add_card(alvo, "")

    def _read_clipboard(self):
        try:
            return self.root.clipboard_get()
        except tk.TclError:
            return None

    def _check_clipboard(self):
        texto = self._read_clipboard()
        if texto is None or texto == self.last_clip:
            return
        self.last_clip = texto
        url = extract_url(texto)
        if url:
            if is_media_page(url):
                self.add_card(url, "")
            self._maybe_collection(url)

    def _on_focus(self, _e=None):
        if self.unseen:
            self.unseen = 0
            self._update_unseen()

    # ------------------------------------------------------------ bandeja
    def _setup_tray(self):
        if self.tray is not None or not HAS_TRAY or not self.cfg.get("tray", True):
            return
        try:
            menu = pystray.Menu(
                pystray.MenuItem("Abrir Download Tool", lambda i, m: self._ui(self.show_window), default=True),
                pystray.MenuItem("Sair", lambda i, m: self._ui(self.quit_app)))
            self.tray = pystray.Icon("download_tool", tray_image(self.unseen), APP_NAME, menu)
            self.tray.run_detached()
        except Exception as exc:
            log_error(exc)
            self.tray = None

    def _stop_tray(self):
        tray, self.tray = self.tray, None
        if self.hidden:
            self.show_window()
        try:
            if tray:
                tray.stop()
        except Exception:
            pass

    def _escutar_abrir(self):
        """Quando o atalho é aberto de novo, traz esta janela para a frente."""
        if not IS_WIN or len(_instance_handles) < 2:
            return
        try:
            k = _k32()
            while True:
                if k.WaitForSingleObject(_instance_handles[1], 0xFFFFFFFF) == 0:
                    self._ui(self.show_window)
        except Exception:
            pass

    def _ui(self, fn):
        self.events.put(("ui", 0, fn))

    def show_window(self):
        self.root.deiconify()
        self.root.lift()
        try:
            self.root.focus_force()
        except tk.TclError:
            pass
        self.hidden = False
        self.unseen = 0
        self._update_unseen()

    def hide_window(self):
        if self.hidden:
            return
        self.root.withdraw()
        self.hidden = True
        try:
            if self.tray and not self.cfg.get("tray_avisado"):
                self.tray.notify("Continuo rodando aqui na bandeja. Clique no ícone para abrir.", APP_NAME)
                self.cfg["tray_avisado"] = True
                save_config(self.cfg)
        except Exception:
            pass

    def _on_close(self):
        if self.tray is not None and self.cfg.get("tray", True):
            self.hide_window()
        else:
            self.quit_app()

    def _on_unmap(self, e):
        if (e.widget is self.root and self.tray is not None and self.cfg.get("tray", True)
                and self.root.state() == "iconic"):
            self.root.after(10, self.hide_window)

    def quit_app(self):
        try:
            if self.tray:
                self.tray.stop()
        except Exception:
            pass
        self.root.destroy()

    def _update_unseen(self):
        n = self.unseen
        self.root.title(f"{APP_NAME} · {n} novo{'s' if n > 1 else ''}" if n else APP_NAME)
        if self.tray is not None:
            try:
                self.tray.icon = tray_image(n)
                self.tray.title = f"{APP_NAME} · {n} novo{'s' if n > 1 else ''}" if n else APP_NAME
            except Exception:
                pass

    # ------------------------------------------------------------ lista
    def history_entry(self, chave):
        e = self.history.get(chave)
        if e and e.get("path") and os.path.exists(e["path"]):
            return e
        return None

    def _update_empty(self):
        if self.cards or self.skeletons:
            if self.empty.winfo_ismapped():
                self.empty.pack_forget()
        elif not self.empty.winfo_ismapped():
            self.empty.pack(fill="x", pady=(10, 0))
        self.root.after_idle(self._sync_scrollbar)

    def add_card(self, url, title, source="addr"):
        """Só enfileira a análise; o card aparece quando já tiver imagem e nome."""
        chave = norm_url(url)
        if chave in self.cards_by_url:
            return False
        falhou = self.failed.get(chave)
        if falhou and time.monotonic() - falhou < 45:
            return False
        if source == "scan" and self.history_entry(chave):
            return False
        cid = self.next_cid
        self.next_cid += 1
        self.pending[cid] = (url, title, chave, source)
        self.cards_by_url[chave] = cid
        if source != "scan":
            self.skeletons[cid] = Skeleton(self, url)
            self._update_empty()
        self.meta_q.put((cid, url, dict(COOKIE_OPTIONS).get(self.var_cookie.get(), ""), title))
        return True

    def _meta_ready(self, cid, meta):
        url, title, chave, _source = self.pending.pop(cid)
        meta = meta or {}
        skeleton = self.skeletons.pop(cid, None)
        if not (meta.get("kind") and meta.get("thumb") is not None):
            # incompleto: não mostra card cinza; tenta de novo mais tarde
            self.cards_by_url.pop(chave, None)
            self.failed[chave] = time.monotonic()
            diag(f"  descartado (sem imagem/nome): {short(url, 100)}")
            if skeleton:
                skeleton.collapse(self._update_empty)
            return
        card = Card(self, cid, url, title, before=skeleton.frame if skeleton else None)
        if skeleton:
            skeleton.destroy()
        self.cards[cid] = card
        card.set_meta(meta)
        entrada = self.history_entry(chave)
        if entrada:
            card.set_history(entrada)
        self._update_empty()

        while len(self.cards) > MAX_CARDS:
            self.remove_card(min(self.cards))

        if self.hidden or self.root.focus_displayof() is None:
            self.unseen += 1
            self._update_unseen()

    def remove_card(self, cid):
        card = self.cards.pop(cid, None)
        if not card:
            return
        self.cards_by_url.pop(norm_url(card.url), None)
        if card.ctl is not None:
            card.ctl.cancelled = True
        card.job_token = -1
        card.dismiss(self._update_empty)

    # ------------------------------------------------------------ fila de downloads
    def download(self, card):
        kind = card.action_kind()
        if not kind or card._download_queued:
            return
        ctl = JobCtl()
        token = self.next_token
        self.next_token += 1
        card.start_job(ctl, token)
        self.job_q.put((card.cid, token, ctl, card.url, kind, self.out_dir(),
                        dict(COOKIE_OPTIONS).get(self.var_cookie.get(), ""), self.ffmpeg,
                        self.cfg.get("video_mode") == "audio"))

    def toggle_pause(self, card):
        if card.ctl is None:
            return
        if card.state == "paused":
            card.ctl.paused = False
            card.state = card._resume_state
        elif card.state in ("queued", "running"):
            card._resume_state = card.state
            card.ctl.paused = True
            card.state = "paused"
        card._redraw()
        card._ensure_fx()

    def cancel_download(self, card):
        if card.ctl is not None:
            card.ctl.cancelled = True
            card.ctl.paused = False
        card.job_token = -1          # ignora o que a tarefa antiga ainda reportar
        card.reset_idle("cancelado  ·  clique para baixar de novo")

    def _acquire_slot(self):
        with self._run_cv:
            while self._running >= int(self.cfg.get("parallel", 2)):
                self._run_cv.wait(0.5)
            self._running += 1

    def _release_slot(self):
        with self._run_cv:
            self._running -= 1
            self._run_cv.notify_all()

    def record_history(self, card, path):
        self.history[norm_url(card.url)] = {
            "title": card.title, "path": path, "kind": card.action_kind(), "when": time.time()}
        save_history(self.history)

    def _meta_worker(self):
        while True:
            cid, url, cookies, titulo = self.meta_q.get()
            try:
                meta = analyze_link(url, cookies, titulo)
            except Exception as exc:
                log_error(exc)
                diag(f"  análise quebrou: {short(str(exc), 160)}")
                meta = {"kind": None, "note": short(str(exc), 80)}
            self.events.put(("meta", cid, meta))

    def _worker(self):
        while True:
            cid, token, ctl, url, kind, out_dir, cookies, ffmpeg, audio = self.job_q.get()

            def emit(evt, text, _cid=cid, _t=token):
                self.events.put((evt, _cid, (_t, text)))

            try:
                ctl.checkpoint()                  # pausado/cancelado ainda na fila
            except DownloadCancelled:
                continue
            self._acquire_slot()
            try:
                if ctl.cancelled:
                    continue
                if kind in ("playlist", "board"):
                    salvos, falhas, pulados, total, pasta = do_collection_download(
                        url, kind, out_dir, cookies, ffmpeg, emit, ctl, audio)
                    if ctl.cancelled:
                        continue
                    texto = f"✓ {len(salvos) + pulados} de {total} em “{os.path.basename(pasta)}”"
                    if falhas:
                        texto += f"  ·  {falhas} falharam"
                    self.events.put(("done", cid, (token, (texto, pasta))))
                    continue
                salvos = do_download(url, kind, out_dir, cookies, ffmpeg, emit, ctl)
                if ctl.cancelled:                 # cancelou durante a conversão: descarta
                    for s in salvos:
                        try:
                            os.remove(s)
                        except OSError:
                            pass
                    continue
                if salvos:
                    pasta = os.path.basename(os.path.dirname(salvos[0]))
                    self.events.put(("done", cid, (token, (f"✓ salvo em {pasta}", salvos[0]))))
                else:
                    emit("fail", "nada foi salvo")
            except Exception as exc:
                if not ctl.cancelled:
                    log_error(exc)
                    emit("fail", friendly_error(exc))
            finally:
                self._release_slot()

    # ------------------------------------------------------------ varredura da página
    def _scan_worker(self):
        ultima = 0.0
        while True:
            time.sleep(1.0)
            try:
                if not (IS_WIN and self.cfg.get("scan_page") and self.var_monitor.get()
                        and self.last_browser_hwnd):
                    continue
                agora = time.monotonic()
                mudou = self.page_changed_at > ultima and agora - self.page_changed_at >= 2.5
                if not (agora - ultima >= 20 or (mudou and agora - ultima >= 3)):
                    continue
                ultima = agora
                self.scanning = True
                try:
                    urls, resumo = scan_page_links(self.last_browser_hwnd, self.scan_base)
                finally:
                    self.scanning = False
                diag(f"varredura da página: {resumo}")
                if urls:
                    self.events.put(("scan", 0, urls))
            except Exception as exc:
                self.scanning = False
                log_error(exc)

    def _pump(self):
        try:
            while True:
                evt, cid, payload = self.events.get_nowait()
                if evt == "ui":
                    payload()
                    continue
                if evt == "scan":
                    novos = 0
                    for u in payload:
                        if novos >= 6:
                            break
                        if self.add_card(u, "", source="scan"):
                            novos += 1
                    continue
                if evt == "meta" and cid in self.pending:
                    self._meta_ready(cid, payload)
                    continue
                card = self.cards.get(cid)
                if not card:
                    continue
                if evt == "meta":
                    card.set_meta(payload)
                    continue
                token, data = payload
                if token != card.job_token:
                    continue
                if evt in ("status", "log"):
                    card.set_status(data, MUTED)
                elif evt == "done":
                    card.finish(True, data[0], data[1])
                    self.record_history(card, data[1])
                elif evt == "fail":
                    card.finish(False, short(data, 160))
        except queue.Empty:
            pass
        self.root.after(150, self._pump)


def main():
    if not primeira_instancia():
        return
    definir_app_id()
    root = tk.Tk()
    App(root)
    root.mainloop()


if __name__ == "__main__":
    main()