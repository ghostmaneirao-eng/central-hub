"""AeWhisper - servidor de transcricao.

Compativel com o painel AeWhisper.jsx 6.2 instalado no After Effects:
  POST /jobs, GET/DELETE /jobs/<id>, POST /jobs/<id>/delivered, POST /transcribe,
  POST /transcribe_batch, POST /realign, POST /realign_jobs, GET/POST/DELETE /learn,
  PUT /jobs/<id>/review (rascunho), POST /jobs/<id>/review (aprova),
  POST /queue/pause|resume, GET /health, GET /version, POST /shutdown, /bridge/*.
POST/PUT/DELETE exigem o header X-AEW-Client (barra paginas de navegador).
A porta abre na hora; o modelo carrega em segundo plano (/health -> model_loaded).
"""
import json
import os
import sys
from pathlib import Path

PORTA = 5000
AQUI = Path(__file__).resolve().parent
# Logs ficam ao lado do servidor; os testes trocam a pasta (AEW_LOGS) para nao sujar o server.log real.
LOGS = Path(os.environ.get("AEW_LOGS") or AQUI)
os.chdir(AQUI)

from instancia_unica import garantir  # noqa: E402

garantir(PORTA)  # antes de torch/whisperx: instancia duplicada sai em menos de 1 s

import faulthandler  # noqa: E402

_crash = open(LOGS / "crash.log", "a", encoding="utf-8")
faulthandler.enable(_crash)

import dataclasses  # noqa: E402
import difflib  # noqa: E402
import hashlib  # noqa: E402
import logging  # noqa: E402
import re  # noqa: E402
import shutil  # noqa: E402
import subprocess  # noqa: E402
import tempfile  # noqa: E402
import threading  # noqa: E402
import time  # noqa: E402
import unicodedata  # noqa: E402
import uuid  # noqa: E402
from collections import OrderedDict  # noqa: E402
from logging.handlers import RotatingFileHandler  # noqa: E402

from flask import Flask, jsonify, request, send_file  # noqa: E402

# Windows sem Modo de Desenvolvedor nao deixa criar symlink: o Hugging Face falha ao baixar o modelo
# ([WinError 1314]) mesmo quando o teste dele passa. Forca o modo de copia (ocupa um pouco mais de disco).
if os.name == "nt":
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    try:
        import huggingface_hub.file_download as _hf_download  # noqa: E402

        _hf_download.are_symlinks_supported = lambda *a, **k: False
    except Exception:  # sem o hub instalado: o erro aparece depois, no carregamento do modelo
        pass

VERSAO = "2.1.1"

# ── log ──────────────────────────────────────────────────────────────────────
log = logging.getLogger("aewhisper")
log.setLevel(logging.INFO)
_fh = RotatingFileHandler(LOGS / "server.log", maxBytes=2_000_000, backupCount=3, encoding="utf-8")
_fh.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
log.addHandler(_fh)
log.addHandler(logging.StreamHandler(sys.stdout))

# ── config ───────────────────────────────────────────────────────────────────
CONFIG_PADRAO = {
    "model_size": "large-v3",
    "auto_downgrade": True,
    "compute_type": "int8_float16",
    "batch_size": 6,
    "language": "pt",
    "preset": "maxima_precisao",
    "dual_pass": False,
    "learning_enabled": True,
    "learning_max_rules": 800,
    "learning_min_count": 2,
    "phonetic_threshold": 0.72,
    "review_required": False,  # True = jobs com review=1 esperam aprovacao em http://127.0.0.1:5000/
    "cache_max": 40,
}
ARQ_CONFIG = AQUI / "server_config.json"
ARQ_REGRAS = AQUI / "learned_corrections.json"


def ler_json(arq: Path, padrao):
    try:
        return json.loads(arq.read_text(encoding="utf-8"))
    except Exception:
        return padrao


def gravar_json(arq: Path, dados) -> None:
    tmp = arq.with_suffix(arq.suffix + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, arq)


CFG = {**CONFIG_PADRAO, **ler_json(ARQ_CONFIG, {})}
if not ARQ_CONFIG.exists():
    gravar_json(ARQ_CONFIG, CFG)

# ── modelo (carrega em segundo plano) ────────────────────────────────────────
ESTADO = {"model_loaded": False, "erro_modelo": None, "model_size": None, "auto_ajustado": False,
          "device": "cpu", "inicio": time.time(), "feitas": 0}
_whisperx = None
_torch = None
_modelo = None
_alinhadores: dict = {}
_gpu_lock = threading.Lock()
VRAM_POR_MODELO = [("large-v3", 3.8), ("medium", 2.2), ("small", 1.2), ("base", 0.6), ("tiny", 0.4)]


def vram_livre_gb():
    try:
        if _torch is not None and _torch.cuda.is_available():
            livre, _total = _torch.cuda.mem_get_info()
            return round(livre / 1024 ** 3, 2)
    except Exception:
        pass
    return None


TAMANHO_MODELO_GB = {"large-v3": 3.1, "medium": 1.5, "small": 0.5, "base": 0.15, "tiny": 0.08}


def vigiar_download(tamanho: str) -> None:
    """Primeiro uso: o modelo (GBs) baixa em silencio. Mede a pasta do cache para a Central mostrar o progresso."""
    pasta = Path(os.environ.get("HF_HUB_CACHE") or Path.home() / ".cache" / "huggingface" / "hub") / f"models--Systran--faster-whisper-{tamanho}"
    if any(pasta.glob("snapshots/*/model.bin")):
        return
    total = TAMANHO_MODELO_GB.get(tamanho, 1.0)

    def medir():
        while not ESTADO["model_loaded"] and not ESTADO["erro_modelo"]:
            try:
                feito = sum(p.stat().st_size for p in pasta.rglob("*") if p.is_file()) / 1024 ** 3
            except OSError:
                feito = 0
            ESTADO["baixando"] = {"modelo": tamanho, "feito_gb": round(feito, 2), "total_gb": total}
            time.sleep(1.5)
        ESTADO["baixando"] = None
    threading.Thread(target=medir, daemon=True).start()


def carregar_modelo() -> None:
    global _whisperx, _torch, _modelo
    try:
        import torch
        import whisperx
        _torch, _whisperx = torch, whisperx
        dev = "cuda" if torch.cuda.is_available() else "cpu"
        ESTADO["device"] = dev
        if dev == "cuda":
            try:
                ESTADO["gpu"] = torch.cuda.get_device_name(0)
                ESTADO["vram_total"] = round(torch.cuda.get_device_properties(0).total_memory / 1024 ** 3, 1)
            except Exception:  # noqa: BLE001
                pass
        tamanho = CFG["model_size"]
        if dev == "cuda" and CFG.get("auto_downgrade"):
            livre = vram_livre_gb() or 0
            nomes = [n for n, _ in VRAM_POR_MODELO]
            idx = nomes.index(tamanho) if tamanho in nomes else 0
            while idx < len(VRAM_POR_MODELO) - 1 and VRAM_POR_MODELO[idx][1] > livre:
                idx += 1
            if VRAM_POR_MODELO[idx][0] != tamanho:
                log.warning("VRAM livre %.2f GB: rebaixando %s -> %s", livre, tamanho, VRAM_POR_MODELO[idx][0])
                tamanho = VRAM_POR_MODELO[idx][0]
                ESTADO["auto_ajustado"] = True
        tipo = CFG["compute_type"] if dev == "cuda" else "int8"
        log.info("Carregando modelo %s em %s (%s)...", tamanho, dev, tipo)
        vigiar_download(tamanho)
        _modelo = whisperx.load_model(tamanho, dev, compute_type=tipo, language=CFG.get("language") or None,
                                      asr_options={"initial_prompt": None})
        ESTADO["model_size"] = tamanho
        ESTADO["model_loaded"] = True
        log.info("Modelo %s carregado.", tamanho)
        print("\n" + "=" * 62 + "\n SERVIDOR PRONTO -- pode gerar legenda no After Effects agora\n" + "=" * 62 + "\n", flush=True)
    except Exception as e:  # noqa: BLE001
        ESTADO["erro_modelo"] = str(e)
        log.exception("Falha ao carregar o modelo")


def alinhador(lingua: str):
    if lingua not in _alinhadores:
        _alinhadores[lingua] = _whisperx.load_align_model(language_code=lingua, device=ESTADO["device"])
    return _alinhadores[lingua]


def com_prompt(prompt: str | None):
    """Troca o initial_prompt do decoder para esta transcricao."""
    opts = _modelo.options
    if dataclasses.is_dataclass(opts):
        _modelo.options = dataclasses.replace(opts, initial_prompt=prompt)
    else:
        _modelo.options = opts._replace(initial_prompt=prompt)


# ── texto, glossario e aprendizado ───────────────────────────────────────────
def norm(t: str) -> str:
    t = unicodedata.normalize("NFD", str(t).lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^0-9a-z]+", "", t)


def bordas(palavra: str):
    m = re.match(r"^([^\wÀ-ÿ]*)(.*?)([^\wÀ-ÿ]*)$", palavra)
    return (m.group(1), m.group(2), m.group(3)) if m else ("", palavra, "")


_regras_lock = threading.Lock()
REGRAS = ler_json(ARQ_REGRAS, {"rules": []})


def regras_ativas():
    minc = CFG["learning_min_count"]
    return [r for r in REGRAS["rules"] if r.get("vezes", 0) >= minc]


def termos_glossario(glossario) -> list[str]:
    out = []
    for g in glossario or []:
        if isinstance(g, str):
            out.append(g)
        elif isinstance(g, dict):
            for k in ("term", "termo", "para", "correct", "text"):
                if g.get(k):
                    out.append(str(g[k]))
                    break
    return [t.strip() for t in out if t and t.strip()]


def montar_prompt(glossario_termos: list[str]) -> str | None:
    alvos = sorted(regras_ativas(), key=lambda r: -r.get("vezes", 0))[:30]
    termos = list(OrderedDict.fromkeys(glossario_termos + [r["para"] for r in alvos]))
    return ", ".join(termos)[:800] if termos else None


def corrigir_palavras(segmentos, glossario_termos):
    """Aplica regras aprendidas e correcao fonetica do glossario (limiar 0,72)."""
    ativas = {norm(r["de"]): r for r in regras_ativas()}
    unicos = [t for t in glossario_termos if " " not in t]
    chaves = {norm(t): t for t in unicos}
    lim = CFG["phonetic_threshold"]
    mudou_regras = False
    with _regras_lock:  # o /learn mexe nas mesmas regras em outra thread
        for seg in segmentos:
            for w in seg.get("words", []):
                pre, nucleo, pos = bordas(w.get("word", ""))
                k = norm(nucleo)
                if not k:
                    continue
                if CFG["learning_enabled"] and k in ativas:
                    r = ativas[k]
                    w["word"] = pre + r["para"] + pos
                    r["aplicada"] = r.get("aplicada", 0) + 1
                    mudou_regras = True
                    continue
                if chaves and k not in chaves and len(k) >= 4:
                    melhor = difflib.get_close_matches(k, list(chaves), n=1, cutoff=lim)
                    if melhor:
                        w["word"] = pre + chaves[melhor[0]] + pos
            seg["text"] = " ".join(w.get("word", "") for w in seg.get("words", [])).strip() or seg.get("text", "")
        if mudou_regras:
            gravar_json(ARQ_REGRAS, REGRAS)


# ── audio ────────────────────────────────────────────────────────────────────
def para_wav(origem: str) -> str:
    fd, destino = tempfile.mkstemp(suffix=".wav", prefix="aew_")
    os.close(fd)
    erro = None
    try:
        r = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", origem, "-ac", "1", "-ar", "16000", destino],
                           capture_output=True, timeout=1800)
        if r.returncode:
            linhas = r.stderr.decode("utf-8", "replace").strip().splitlines()
            erro = "ffmpeg: " + (" | ".join(linhas[-3:]) or f"codigo {r.returncode}")
    except subprocess.TimeoutExpired:
        erro = "ffmpeg passou de 30 minutos convertendo o audio."
    except OSError as e:
        erro = f"ffmpeg nao pode ser executado: {e}"
    if erro:
        try:
            os.remove(destino)
        except OSError:
            pass
        raise RuntimeError(erro)
    return destino


def transcrever_gpu(audio, lingua):
    """Falta de VRAM: tenta de novo com a metade do lote ate chegar em 1."""
    lote = max(1, int(CFG["batch_size"]))
    while True:
        try:
            return _modelo.transcribe(audio, batch_size=lote, language=lingua, task="transcribe")  # nunca traduzir; e o whisperx le a task errada ao trocar de idioma
        except RuntimeError as e:
            if "out of memory" not in str(e).lower():
                raise
            if lote <= 1:
                raise RuntimeError("Faltou memoria na placa de video. Feche programas que usam a GPU ou use um modelo menor.") from e
            lote //= 2
            log.warning("Sem VRAM: tentando de novo com lote %d", lote)
            if _torch is not None and _torch.cuda.is_available():
                _torch.cuda.empty_cache()


def preencher_tempos(seg):
    """Palavras sem tempo (numeros, simbolos) ganham tempo interpolado."""
    ws = seg.get("words", [])
    for i, w in enumerate(ws):
        if "start" not in w or "end" not in w:
            ant = next((ws[j]["end"] for j in range(i - 1, -1, -1) if "end" in ws[j]), seg.get("start", 0))
            prox = next((ws[j]["start"] for j in range(i + 1, len(ws)) if "start" in ws[j]), seg.get("end", ant + 0.3))
            w["start"], w["end"] = round(ant, 3), round(max(ant + 0.05, prox), 3)
            w["estimated"] = True


def enfase(audio, segmentos):
    """Prosodia simples: energia RMS por palavra -> 0..1 (so os picos ganham peso)."""
    import numpy as np
    sr = 16000
    vals, refs = [], []
    for seg in segmentos:
        for w in seg.get("words", []):
            a, b = int(w["start"] * sr), int(w["end"] * sr)
            trecho = audio[a:b] if b > a else audio[a:a + 1]
            vals.append(float(np.sqrt(np.mean(np.square(trecho)))) if len(trecho) else 0.0)
            refs.append(w)
    if not vals:
        return
    arr = np.array(vals)
    med, desv = float(np.median(arr)), float(arr.std()) or 1e-6
    for w, v in zip(refs, vals):
        z = (v - med) / desv
        w["emphasis"] = round(float(min(1.0, max(0.0, (z - 0.8) / 1.7))), 2)


def frases(segmentos):
    """Quebra os segmentos em frases pela pontuacao (saida 'sentence' do modo hibrido)."""
    out = []
    for seg in segmentos:
        atual = []
        for w in seg.get("words", []):
            atual.append(w)
            if re.search(r"[.!?…]$", w.get("word", "")):
                out.append(atual)
                atual = []
        if atual:
            out.append(atual)
        if not seg.get("words") and str(seg.get("text") or "").strip():
            out.append(seg)  # editado na revisao sem tempos por palavra: a frase nao pode sumir
    return [{"start": g.get("start", 0), "end": g.get("end", 0), "text": str(g["text"]).strip(), "words": []} if isinstance(g, dict)
            else {"start": g[0]["start"], "end": g[-1]["end"],
                  "text": " ".join(x["word"] for x in g), "words": [dict(x) for x in g]} for g in out if g]


# ── pipeline ─────────────────────────────────────────────────────────────────
_cache: OrderedDict = OrderedDict()
_cache_lock = threading.Lock()


def transcrever(caminho: str, nivel: str, lingua: str | None, glossario, etapa=lambda nome: None) -> dict:
    sha = hashlib.sha1()
    with open(caminho, "rb") as f:  # em blocos: o audio pode ter GBs
        for bloco in iter(lambda: f.read(1 << 20), b""):
            sha.update(bloco)
    h = sha.hexdigest()
    gterms = termos_glossario(glossario)
    chave = (h, nivel, lingua, tuple(gterms), len(regras_ativas()))
    with _cache_lock:
        guardado = _cache.get(chave)
    if guardado:
        log.info("Cache: %s", h[:10])
        return json.loads(guardado)
    etapa("convertendo")
    wav = para_wav(caminho)
    try:
        audio = _whisperx.load_audio(wav)
        with _gpu_lock:
            etapa("transcrevendo")
            com_prompt(montar_prompt(gterms))
            if lingua == "auto":  # Transcritor: o video pode estar em qualquer idioma; fixar "pt" faz o Whisper traduzir
                lingua = _modelo.detect_language(audio)
                log.info("Idioma detectado: %s", lingua)
            r = transcrever_gpu(audio, lingua or CFG.get("language") or None)
            lang = r.get("language") or lingua or "pt"
            etapa("alinhando")
            modelo_a, meta = alinhador(lang)
            al = _whisperx.align(r["segments"], modelo_a, meta, audio, ESTADO["device"], return_char_alignments=False)
        segs = [{"start": round(s["start"], 3), "end": round(s["end"], 3), "text": s.get("text", "").strip(),
                 "words": [{k: (round(v, 3) if isinstance(v, float) else v) for k, v in w.items()} for w in s.get("words", [])]}
                for s in al["segments"]]
        etapa("finalizando")
        for s in segs:
            preencher_tempos(s)
        corrigir_palavras(segs, gterms)
        enfase(audio, segs)
    finally:
        try:
            os.remove(wav)
        except OSError:
            pass
    res = {"language": lang, "segments": segs, "full_text": " ".join(s["text"] for s in segs).strip(),
           "transcription_level": nivel, "model": ESTADO["model_size"], "dual_pass": {"ran": False, "changed": 0},
           "disputed_words": []}
    if nivel in ("hybrid", "sentence"):
        res["sentence_segments"] = frases(segs)
        if nivel == "sentence":
            res["segments"] = res["sentence_segments"]
    with _cache_lock:
        _cache[chave] = json.dumps(res, ensure_ascii=False)
        while len(_cache) > CFG["cache_max"]:
            _cache.popitem(last=False)
    ESTADO["feitas"] += 1
    return res


def realinhar(caminho: str, segmentos, lingua: str | None) -> dict:
    wav = para_wav(caminho)
    try:
        audio = _whisperx.load_audio(wav)
        entrada = [{"start": float(s.get("start", 0)), "end": float(s.get("end", 0)),
                    "text": s.get("text") or " ".join((w.get("word") or w.get("text") or "") for w in s.get("words", []))}
                   for s in segmentos]
        with _gpu_lock:
            modelo_a, meta = alinhador(lingua or CFG.get("language") or "pt")
            al = _whisperx.align(entrada, modelo_a, meta, audio, ESTADO["device"], return_char_alignments=False)
        segs = [{"start": s["start"], "end": s["end"], "text": s.get("text", ""), "words": s.get("words", [])} for s in al["segments"]]
        for s in segs:
            preencher_tempos(s)
        enfase(audio, segs)
        return {"segments": segs}
    finally:
        try:
            os.remove(wav)
        except OSError:
            pass


# ── fila de jobs ─────────────────────────────────────────────────────────────
JOBS: "OrderedDict[str, dict]" = OrderedDict()
_fila: list[str] = []
_cv = threading.Condition()
PAUSADA = {"v": False}
TMP_JOBS = Path(tempfile.gettempdir()) / "AeWhisperServerJobs"
TMP_JOBS.mkdir(exist_ok=True)


def novo_job(tipo: str, dados: dict) -> str:
    jid = uuid.uuid4().hex[:12]
    with _cv:
        JOBS[jid] = {"id": jid, "tipo": tipo, "status": "queued", "criado": time.time(), "result": None,
                     "error": None, "review_status": None, "delivered": False, **dados}
        _fila.append(jid)
        if len(JOBS) > 200:  # so esquece o que ja terminou
            # legendas prontas sao do usuario (fila + edicao): so saem quando ele remove
            for antigo in [k for k, j in JOBS.items() if j["status"] in ("done", "error", "cancelled")
                           and not (j.get("tipo") == "legenda" and j["status"] != "cancelled")][: len(JOBS) - 200]:
                del JOBS[antigo]
        _cv.notify()
    return jid


def trabalhador():
    while True:
        with _cv:
            while not _fila or PAUSADA["v"] or not ESTADO["model_loaded"]:
                if _fila and ESTADO["erro_modelo"]:
                    break  # modelo falhou: os jobs saem com erro em vez de esperar para sempre
                _cv.wait(1.0)
            jid = _fila.pop(0)
            job = JOBS.get(jid)
            if job and job["status"] == "queued" and not ESTADO["erro_modelo"]:
                job["status"] = "running"  # dentro da trava: um cancelamento nao se perde
        if not job or job["status"] == "cancelled" or ESTADO["erro_modelo"]:
            if job and job["status"] != "cancelled":
                job["status"], job["error"] = "error", "Modelo nao carregou: " + str(ESTADO["erro_modelo"])
            if job:
                apagar_temporario(job)
            continue
        t0 = time.time()
        try:
            res = executar_job(job)
            job["result"] = res
            if job["tipo"] == "transcribe" and job.get("review") and CFG["review_required"]:
                job["status"], job["review_status"] = "review", "pending"
            else:
                job["status"] = "done"
            log.info("Job %s (%s) pronto em %.1fs", jid, job.get("comp_name") or job["tipo"], time.time() - t0)
            if job["tipo"] == "legenda":
                salvar_fila()
        except Exception as e:  # noqa: BLE001
            job["status"], job["error"] = "error", str(e)
            log.exception("Job %s falhou", jid)
            if job["tipo"] == "legenda":
                salvar_fila()
        finally:
            apagar_temporario(job)


def apagar_temporario(job: dict) -> None:
    """Apaga o arquivo enviado; um video indicado pelo caminho (manter_origem) e do usuario e fica."""
    if job.get("manter_origem"):
        return
    try:
        os.remove(job["audio"])
    except OSError:
        pass


def executar_job(job: dict) -> dict:
    etapa = lambda nome: job.__setitem__("etapa", nome)  # noqa: E731
    if job["tipo"] == "transcribe":
        return transcrever(job["audio"], job["nivel"], job["lingua"], job["glossario"], etapa)
    if job["tipo"] == "legenda":
        return legendar_video(job, etapa)
    return realinhar(job["audio"], job["segmentos"], job["lingua"])


# ── video -> legenda animada (fase 3 do Transcritor, 2026-12-08) ─────────────
EXT_VIDEO = (".mp4", ".mov", ".mkv", ".webm", ".m4v", ".avi")


def medir_video(caminho: str) -> dict:
    """Largura, altura (ja girada se o celular gravou de lado), fps e duracao pelo ffprobe."""
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=width,height,avg_frame_rate,r_frame_rate:stream_side_data=rotation:stream_tags=rotate:format=duration",
                            "-of", "json", caminho], capture_output=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise RuntimeError(f"ffprobe nao pode ler o video: {e}") from e
    if r.returncode:
        raise RuntimeError("ffprobe: " + r.stderr.decode("utf-8", "replace").strip()[-300:])
    d = json.loads(r.stdout or b"{}")
    st = (d.get("streams") or [{}])[0]
    if not st.get("width"):
        raise RuntimeError("O arquivo nao tem trilha de video.")
    w, h = int(st["width"]), int(st["height"])
    rot = 0
    for sd in st.get("side_data_list") or []:
        if "rotation" in sd:
            rot = int(float(sd["rotation"]))
    rot = rot or int(float((st.get("tags") or {}).get("rotate", 0) or 0))
    if abs(rot) % 180 == 90:
        w, h = h, w

    def taxa(t):
        try:
            a, b = str(t).split("/")
            return float(a) / float(b) if float(b) else 0
        except (ValueError, ZeroDivisionError):
            return 0
    fps = taxa(st.get("avg_frame_rate")) or taxa(st.get("r_frame_rate")) or 30
    return {"width": w, "height": h, "fps": round(fps, 3), "duration": round(float((d.get("format") or {}).get("duration") or 0), 3)}


def palavras_da_transcricao(res: dict) -> list:
    return [w for seg in res.get("segments", []) for w in seg.get("words", []) if "start" in w and "end" in w]


def legendar_video(job: dict, etapa) -> dict:
    from legendas import gerar_legendas
    etapa("medindo o video")
    meta = medir_video(job["audio"])
    cores = None
    try:
        from legendas.cores import cores_do_video
        etapa("lendo as cores")
        cores = cores_do_video(job["audio"], meta["duration"] or 1)
    except Exception:  # noqa: BLE001 - cor e um extra: sem ela a legenda sai com as cores do preset
        log.exception("Cores do video falharam")
    trans = transcrever(job["audio"], "hybrid", job.get("lingua"), job.get("glossario") or {}, etapa)
    etapa("montando legendas")
    fps = max(1, round(meta["fps"]))
    leg = gerar_legendas({"words": palavras_da_transcricao(trans)}, job["efeito"], fps=fps,
                         largura_video=meta["width"], altura_video=meta["height"], rosto=job.get("rosto"), cores=cores)
    return {"video": meta, "effect": job["efeito"], "transcription": trans, "legendas": leg, "colors": cores}


def job_publico(j: dict) -> dict:
    return {k: j[k] for k in ("id", "status", "result", "error", "review_status", "delivered", "comp_name", "tipo", "criado", "etapa") if k in j} | {"job_id": j["id"]}


# ── HTTP ─────────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4 * 1024 ** 3


HOSTS_LOCAIS = ("127.0.0.1", "localhost", "[::1]")


def origem_local(origem: str) -> bool:
    return bool(re.match(r"^(http://(127\.0\.0\.1|localhost|\[::1\])(:\d+)?|file://)$", origem))


@app.before_request
def exigir_cliente():
    # Host de fora = pagina usando DNS rebinding; Origin/Sec-Fetch de fora = pagina de outro site.
    host = re.sub(r":\d+$", "", request.host or "")
    origem = request.headers.get("Origin")
    if host not in HOSTS_LOCAIS or (origem and not origem_local(origem)) or (
            request.path != "/" and request.headers.get("Sec-Fetch-Site") in ("cross-site", "same-site")):
        return jsonify({"error": "Acesso permitido so a partir deste computador."}), 403
    if request.method in ("POST", "PUT", "DELETE") and not request.headers.get("X-AEW-Client"):
        return jsonify({"error": "Cliente nao autorizado (falta X-AEW-Client)."}), 403
    return None


def salvar_upload() -> str:
    f = request.files.get("audio")
    if not f:
        raise ValueError("Falta o campo 'audio'.")
    ext = Path(f.filename or "a.mp3").suffix[:6] or ".mp3"
    destino = TMP_JOBS / f"{uuid.uuid4().hex}{ext}"
    f.save(destino)
    return str(destino)


def ler_glossario():
    g = request.form.get("glossary")
    if not g:
        return []
    try:
        return json.loads(g)
    except Exception:
        return [t.strip() for t in g.split(",") if t.strip()]


def exigir_modelo():
    if not ESTADO["model_loaded"]:
        return jsonify({"error": "Modelo ainda carregando." if not ESTADO["erro_modelo"] else ESTADO["erro_modelo"],
                        "model_loaded": False}), 503
    return None


@app.get("/health")
def health():
    return jsonify({"status": "ok", "model_loaded": ESTADO["model_loaded"], "model_size": ESTADO["model_size"] or CFG["model_size"],
                    "model_size_auto_adjusted": ESTADO["auto_ajustado"], "device": ESTADO["device"],
                    "vram_free_gb": vram_livre_gb(), "queue": len(_fila), "paused": PAUSADA["v"],
                    "error": ESTADO["erro_modelo"], "version": VERSAO, "uptime_s": int(time.time() - ESTADO["inicio"]),
                    "done_count": ESTADO["feitas"], "model_download": ESTADO.get("baixando"),
                    "gpu_name": ESTADO.get("gpu"), "vram_total_gb": ESTADO.get("vram_total")})


@app.get("/version")
def version():
    return jsonify({"version": VERSAO})


@app.post("/jobs")
def criar_job():
    try:
        caminho = salvar_upload()
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    jid = novo_job("transcribe", {"audio": caminho, "nivel": request.form.get("transcription_level", "hybrid"),
                                  "lingua": request.form.get("language") or None, "glossario": ler_glossario(),
                                  "review": request.form.get("review") == "1",
                                  "comp_name": (request.form.get("comp_name") or "").strip()})
    return jsonify({"job_id": jid, "status": "queued"})


@app.get("/jobs")
def listar_jobs():
    with _cv:
        itens = list(JOBS.values())
    return jsonify({"jobs": [job_publico(j) | {"result": None} for j in reversed(itens)]})


@app.get("/jobs/<jid>")
@app.get("/realign_jobs/<jid>")
def ver_job(jid):
    j = JOBS.get(jid)
    if not j:
        return jsonify({"status": "error", "error": "Job nao encontrado (o servidor reiniciou?)."}), 404
    return jsonify(job_publico(j) | ({"rascunho": j["rascunho"]} if "rascunho" in j else {}))


@app.delete("/jobs/<jid>")
def cancelar_job(jid):
    with _cv:
        j = JOBS.get(jid)
        if j and j["status"] in ("queued", "review"):
            j["status"] = "cancelled"
    return jsonify({"ok": True})


@app.post("/jobs/<jid>/delivered")
def entregue(jid):
    j = JOBS.get(jid)
    if j:
        j["delivered"] = True
    return jsonify({"ok": bool(j)})


@app.put("/jobs/<jid>/review")
def rascunho(jid):
    """Guarda o texto de cada segmento sem liberar o job (vale ate o servidor reiniciar)."""
    textos = (request.get_json(silent=True) or {}).get("textos")
    with _cv:
        j = JOBS.get(jid)
        if not j or j["status"] != "review":
            return jsonify({"error": "Job nao esta em revisao."}), 400
        if not isinstance(textos, list) or len(textos) != len(j["result"]["segments"]) or not all(isinstance(t, str) for t in textos):
            return jsonify({"error": "Rascunho invalido."}), 400
        j["rascunho"] = textos
    return jsonify({"ok": True})


@app.post("/jobs/<jid>/review")
def aprovar(jid):
    """Revisao (antes feita pela Central): aceita segmentos editados e libera o job."""
    corpo = request.get_json(silent=True) or {}
    with _cv:
        j = JOBS.get(jid)
        if not j or j["status"] != "review":
            return jsonify({"error": "Job nao esta em revisao."}), 400
        if corpo.get("segments"):
            j["result"]["segments"] = corpo["segments"]
            j["result"]["sentence_segments"] = frases(corpo["segments"])
            j["result"]["full_text"] = " ".join(str(s.get("text") or "") for s in corpo["segments"]).strip()
        j["status"], j["review_status"] = "done", "approved"
    return jsonify({"ok": True})


@app.post("/transcribe")
def transcribe_sync():
    bloqueio = exigir_modelo()
    if bloqueio:
        return bloqueio
    try:
        caminho = salvar_upload()
        try:
            return jsonify(transcrever(caminho, request.form.get("transcription_level", "word"),
                                       request.form.get("language") or None, ler_glossario()))
        finally:
            os.remove(caminho)
    except Exception as e:  # noqa: BLE001
        log.exception("transcribe")
        return jsonify({"error": str(e)}), 500


@app.post("/transcribe_batch")
def transcribe_batch():
    bloqueio = exigir_modelo()
    if bloqueio:
        return bloqueio
    saida = []
    for f in request.files.getlist("audio"):
        destino = TMP_JOBS / f"{uuid.uuid4().hex}{Path(f.filename or 'a.mp3').suffix[:6]}"
        f.save(destino)
        try:
            saida.append(transcrever(str(destino), request.form.get("transcription_level", "word"),
                                     request.form.get("language") or None, ler_glossario()))
        except Exception as e:  # noqa: BLE001
            saida.append({"error": str(e)})
        finally:
            os.remove(destino)
    return jsonify({"results": saida})


def ler_segmentos():
    try:
        segs = json.loads(request.form.get("segments") or "[]")
        return segs.get("segments", segs) if isinstance(segs, dict) else segs
    except Exception:
        return []


@app.post("/realign")
def realign_sync():
    bloqueio = exigir_modelo()
    if bloqueio:
        return bloqueio
    try:
        caminho = salvar_upload()
        try:
            return jsonify(realinhar(caminho, ler_segmentos(), request.form.get("language") or None))
        finally:
            os.remove(caminho)
    except Exception as e:  # noqa: BLE001
        log.exception("realign")
        return jsonify({"error": str(e)}), 500


@app.post("/realign_jobs")
def realign_job():
    try:
        caminho = salvar_upload()
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    jid = novo_job("realign", {"audio": caminho, "segmentos": ler_segmentos(), "lingua": request.form.get("language") or None})
    return jsonify({"job_id": jid, "status": "queued"})


@app.post("/queue/pause")
def pausar():
    PAUSADA["v"] = True
    return jsonify({"paused": True})


@app.post("/queue/resume")
def retomar():
    with _cv:
        PAUSADA["v"] = False
        _cv.notify_all()
    return jsonify({"paused": False})


@app.get("/learn")
def learn_get():
    minc = CFG["learning_min_count"]
    regras = [r | {"ativa": r.get("vezes", 0) >= minc} for r in REGRAS["rules"]]
    return jsonify({"rules": regras, "min_count": minc, "enabled": CFG["learning_enabled"]})


@app.post("/learn")
def learn_post():
    if not CFG["learning_enabled"]:
        return jsonify({"error": "Aprendizado desligado no server_config.json."})
    pares = (request.get_json(silent=True) or {}).get("corrections") or []
    aprendidas = []
    with _regras_lock:
        idx = {(norm(r["de"]), r["para"]): r for r in REGRAS["rules"]}
        for p in pares:
            de, para = str(p.get("de", "")).strip(), str(p.get("para", "")).strip()
            if not de or not para or de == para:
                continue
            r = idx.get((norm(de), para))
            if r:
                r["vezes"] = r.get("vezes", 0) + 1
            else:
                r = {"de": de, "para": para, "vezes": 1, "aplicada": 0, "antes": p.get("antes", ""), "depois": p.get("depois", "")}
                REGRAS["rules"].append(r)
                idx[(norm(de), para)] = r
            aprendidas.append({"de": de, "para": para, "vezes": r["vezes"]})
        REGRAS["rules"] = sorted(REGRAS["rules"], key=lambda r: -r.get("vezes", 0))[: CFG["learning_max_rules"]]
        gravar_json(ARQ_REGRAS, REGRAS)
    return jsonify({"learned": aprendidas})


@app.delete("/learn")
def learn_delete():
    corpo = request.get_json(silent=True) or {}
    with _regras_lock:
        if corpo.get("all"):
            REGRAS["rules"] = []
        else:
            REGRAS["rules"] = [r for r in REGRAS["rules"] if not (r["de"] == corpo.get("de") and r["para"] == corpo.get("para"))]
        gravar_json(ARQ_REGRAS, REGRAS)
    return jsonify({"ok": True, "rules": len(REGRAS["rules"])})


# Ponte Central <-> After. A Central: POST /bridge/request {type, payload} -> {id}; depois
# GET /bridge/request/<id> ate {status: "done", result}. O painel do After: GET /bridge/pending ->
# {request}; executa; POST /bridge/response/<id> {result}.
_ponte: list[dict] = []
_respostas: "OrderedDict[str, object]" = OrderedDict()
_ponte_lock = threading.Lock()


@app.get("/bridge/pending")
def ponte_pendente():
    with _ponte_lock:
        return jsonify({"request": _ponte.pop(0)} if _ponte else {})


@app.post("/bridge/request")
def ponte_pedido():
    pid = uuid.uuid4().hex[:10]
    pedido = {"id": pid, **(request.get_json(silent=True) or {})}
    with _ponte_lock:
        _ponte.append(pedido)
        del _ponte[:-100]
    return jsonify({"id": pid})


@app.post("/bridge/response/<pid>")
def ponte_resposta(pid):
    corpo = request.get_json(silent=True) or {}
    with _ponte_lock:
        _respostas[pid] = corpo.get("result", corpo) if isinstance(corpo, dict) else corpo
        while len(_respostas) > 100:
            _respostas.popitem(last=False)
    return jsonify({"ok": True})


@app.get("/bridge/request/<pid>")
def ponte_estado(pid):
    """O que a Central consulta enquanto espera o After responder."""
    with _ponte_lock:
        if pid in _respostas:
            return jsonify({"status": "done", "result": _respostas.pop(pid)})
    return jsonify({"status": "pending"})


@app.get("/bridge/response/<pid>")
def ponte_ver(pid):
    return jsonify({"response": _respostas.get(pid)})


@app.post("/shutdown")
def desligar():
    log.info("Desligando a pedido do painel.")
    threading.Timer(0.5, lambda: os._exit(0)).start()
    return jsonify({"ok": True})


@app.get("/")
def pagina():
    return (AQUI / "painel.html").read_text(encoding="utf-8"), 200, {"Content-Type": "text/html; charset=utf-8"}


def limpar_temp_antigo():
    for p in list(TMP_JOBS.glob("*")) + list((TMP_JOBS / "thumbs").glob("*.jpg")):
        if p.name == "fila_legendas.json" or p.is_dir():
            continue  # a fila de legendas e do usuario: so sai quando ele remove
        try:
            if time.time() - p.stat().st_mtime > 86400:
                p.unlink()
        except OSError:
            pass


# ── legendas animadas 9:16 (fase 1 do Transcritor, 2026-12-08) ───────────────
@app.get("/legendas/efeitos")
def legendas_efeitos():
    from legendas.presets import PRESETS, todos
    return jsonify([{"id": k, "nome": v["nome"], "modo": v["layout"]["modo"], "fabrica": k in PRESETS} for k, v in todos().items()])


@app.post("/legendas/video")
def legendas_video():
    """Vídeo -> job de legenda animada. Multipart (campo "video") ou JSON {"path": arquivo local}.
    Campos: effect, language?, face? ("y0,y1" ou [y0, y1]). Acompanhar em GET /jobs/<id>."""
    from legendas.presets import todos
    dados = request.get_json(silent=True) if request.is_json else request.form.to_dict()
    dados = dados or {}
    efeito = str(dados.get("effect", ""))
    if efeito not in todos():
        return jsonify({"error": f"Efeito desconhecido: {efeito or '(vazio)'}."}), 400
    face = dados.get("face")
    if isinstance(face, str) and face:
        face = face.split(",")
    try:
        rosto = (float(face[0]), float(face[1])) if face else None
    except (ValueError, IndexError, TypeError):
        return jsonify({"error": "face deve ser y_inicio,y_fim em pixels."}), 400
    manter = False
    if request.files.get("video"):
        f = request.files["video"]
        ext = Path(f.filename or "v.mp4").suffix.lower()
        if ext not in EXT_VIDEO:
            return jsonify({"error": f"Formato não aceito ({ext}). Use {', '.join(EXT_VIDEO)}."}), 400
        caminho = str(TMP_JOBS / f"{uuid.uuid4().hex}{ext}")
        f.save(caminho)
    elif dados.get("path"):
        p = Path(str(dados["path"]))
        if not p.is_file() or p.suffix.lower() not in EXT_VIDEO:
            return jsonify({"error": "Caminho não é um vídeo que exista neste computador."}), 400
        caminho, manter = str(p), True
    else:
        return jsonify({"error": "Mande o vídeo (campo video) ou o caminho dele (path)."}), 400
    jid = novo_job("legenda", {"audio": caminho, "manter_origem": manter, "efeito": efeito, "rosto": rosto,
                               "lingua": dados.get("language") or "auto", "glossario": ler_glossario(),
                               "comp_name": Path(caminho).stem if manter else (request.files["video"].filename or "")})
    return jsonify({"job_id": jid, "status": "queued"})


@app.get("/legendas/video/<jid>/arquivo")
def legendas_video_arquivo(jid):
    """O video do job para o player da previa (com Range: o player pula para qualquer ponto)."""
    j = JOBS.get(jid)
    if not j or j.get("tipo") != "legenda" or not j.get("manter_origem") or not Path(j["audio"]).is_file():
        return jsonify({"error": "Vídeo não disponível para a prévia."}), 404
    return send_file(j["audio"], conditional=True)


# ── fila de legendas (etapas 2-4 e 8 do sistema de 20 etapas, 2026-12-09) ────
THUMBS = TMP_JOBS / "thumbs"
THUMBS.mkdir(exist_ok=True)
ARQ_FILA = TMP_JOBS / "fila_legendas.json"  # fora do repositorio: guarda caminhos de videos do usuario
_fila_lock = threading.Lock()
_thumb_lock = threading.Lock()


def item_da_fila(j: dict) -> dict:
    res = j.get("result") or {}
    return {"id": j["id"], "nome": j.get("comp_name") or Path(j["audio"]).stem, "status": j["status"],
            "etapa": j.get("etapa"), "efeito": (j.get("edicao") or {}).get("effect") or j.get("efeito"),
            "criado": j.get("criado"), "error": j.get("error"), "duracao": (res.get("video") or {}).get("duration"),
            "editado": bool(j.get("edicao"))}


def salvar_fila() -> None:
    """Guarda os jobs de legenda prontos (resultado + edicao) para sobreviverem a um reinicio do servidor."""
    with _cv:
        prontos = [enxugar(j) | ({"status": "queued", "etapa": None} if j["status"] in ("queued", "running") else {})
                   for j in JOBS.values() if j.get("tipo") == "legenda" and j["status"] in ("done", "error", "queued", "running")]
    with _fila_lock:
        try:
            # a pasta fica no %TEMP%: uma limpeza do Windows (ou da Central) pode apaga-la com o servidor rodando
            ARQ_FILA.parent.mkdir(parents=True, exist_ok=True)
            tmp = ARQ_FILA.with_suffix(".tmp")
            tmp.write_text(json.dumps(prontos, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp, ARQ_FILA)
        except OSError:
            # nao salvar a fila nao pode derrubar o trabalhador nem marcar como erro um video que ficou pronto
            log.exception("Nao consegui salvar a fila de legendas")


def enxugar(j: dict) -> dict:
    """O motion spec (keyframes de mola por palavra) e a maior parte do resultado e sai de novo da transcricao:
    no disco fica so o que nao da para refazer."""
    out = {k: v for k, v in j.items() if k != "glossario"}
    res = j.get("result")
    if isinstance(res, dict) and "legendas" in res:
        out["result"] = {k: v for k, v in res.items() if k != "legendas"}
    return out


def refazer_legendas(j: dict) -> None:
    """Depois de um reinicio: remonta o motion spec a partir da transcricao guardada."""
    from legendas import gerar_legendas
    res = j.get("result") or {}
    if res.get("legendas") or not res.get("video"):
        return
    v = res["video"]
    try:
        res["legendas"] = gerar_legendas({"words": palavras_da_transcricao(res.get("transcription") or {})}, j.get("efeito") or "pop",
                                         fps=max(1, round(v.get("fps") or 30)), largura_video=int(v["width"]),
                                         altura_video=int(v["height"]), rosto=j.get("rosto"), cores=res.get("colors"))
    except (ValueError, KeyError, TypeError):
        log.exception("Nao deu para refazer a legenda de %s", j.get("id"))


def carregar_fila() -> None:
    try:
        itens = json.loads(ARQ_FILA.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    if not isinstance(itens, list):
        return
    for j in itens:
        ok = (isinstance(j, dict) and isinstance(j.get("id"), str) and j.get("tipo") == "legenda"
              and isinstance(j.get("audio"), str) and j.get("status") in ("done", "error", "queued")
              and isinstance(j.get("result") or {}, dict))
        if not ok:
            continue
        j.setdefault("criado", 0)
        if j["status"] == "queued":  # estava esperando (ou no meio) quando o servidor fechou: entra de novo
            if Path(j["audio"]).is_file():
                _criar_job_legenda(j["audio"], j.get("efeito") or "pop", j.get("lingua"), j.get("rosto"))
            continue
        if j["status"] == "done":
            refazer_legendas(j)
        with _cv:
            JOBS.setdefault(j["id"], j)


def criar_job_legenda(caminho: str, efeito: str, lingua=None, rosto=None) -> str:
    jid = _criar_job_legenda(caminho, efeito, lingua, rosto)
    threading.Thread(target=salvar_fila, daemon=True).start()  # fora da trava de quem chamou
    return jid


def _criar_job_legenda(caminho: str, efeito: str, lingua=None, rosto=None) -> str:
    return novo_job("legenda", {"audio": caminho, "manter_origem": True, "efeito": efeito, "rosto": rosto,
                                "lingua": lingua or "auto", "glossario": ler_glossario(), "comp_name": Path(caminho).stem})


@app.get("/legendas/fila")
def legendas_fila():
    with _cv:
        itens = [item_da_fila(j) for j in JOBS.values() if j.get("tipo") == "legenda" and j["status"] != "cancelled"]
    itens.sort(key=lambda i: i["criado"] or 0)
    versao = hashlib.sha1(json.dumps(itens, sort_keys=True, default=str).encode()).hexdigest()[:16]
    if request.args.get("desde") == versao:
        return jsonify({"versao": versao, "igual": True})
    return jsonify({"versao": versao, "itens": itens})


@app.post("/legendas/fila")
def legendas_fila_adicionar():
    """{paths:[...], effect} -> um job por video (arrastar e soltar varios de uma vez)."""
    from legendas.presets import todos
    d = request.get_json(silent=True) or {}
    efeito = str(d.get("effect") or "pop")
    if efeito not in todos():
        return jsonify({"error": f"Efeito desconhecido: {efeito}."}), 400
    caminhos = d.get("paths")
    if not isinstance(caminhos, list) or not caminhos:
        return jsonify({"error": "Mande paths: a lista de vídeos."}), 400
    criados, recusados = [], []
    with _cv:  # RLock: novo_job pode entrar de novo; checar e criar juntos evita o mesmo video duas vezes
        ja = {os.path.normcase(j["audio"]) for j in JOBS.values()
              if j.get("tipo") == "legenda" and j["status"] in ("queued", "running")}
        for c in caminhos[:50]:
            p = Path(str(c))
            if not p.is_file() or p.suffix.lower() not in EXT_VIDEO:
                recusados.append({"path": str(c), "motivo": "não é um vídeo que exista"})
            elif os.path.normcase(str(p)) in ja:
                recusados.append({"path": str(c), "motivo": "já está na fila"})
            else:
                criados.append(criar_job_legenda(str(p), efeito))
                ja.add(os.path.normcase(str(p)))
    return jsonify({"criados": criados, "recusados": recusados})


@app.delete("/legendas/video/<jid>")
def legendas_remover(jid):
    """Tira da fila: cancela se ainda nao comecou, esquece se ja terminou. O video do usuario nunca e apagado."""
    with _cv:
        j = JOBS.get(jid)
        if not j or j.get("tipo") != "legenda":
            return jsonify({"error": "Não está na fila."}), 404
        if j["status"] == "running":
            return jsonify({"error": "Está sendo legendado agora; espere terminar para remover."}), 409
        if j["status"] == "queued":
            j["status"] = "cancelled"
        else:
            del JOBS[jid]
    try:
        (THUMBS / f"{jid}.jpg").unlink()
    except OSError:
        pass
    salvar_fila()
    return jsonify({"ok": True})


@app.post("/legendas/video/<jid>/repetir")
def legendas_repetir(jid):
    with _cv:  # checar e trocar juntos: clique duplo nao cria dois jobs
        j = JOBS.get(jid)
        if not j or j.get("tipo") != "legenda" or j["status"] != "error":
            return jsonify({"error": "Só dá para repetir um vídeo que falhou."}), 400
        if not j.get("manter_origem") or not Path(j["audio"]).is_file():
            return jsonify({"error": "O arquivo do vídeo não existe mais; solte o vídeo de novo."}), 400
        JOBS.pop(jid, None)
        novo = criar_job_legenda(j["audio"], j.get("efeito") or "pop", j.get("lingua"), j.get("rosto"))
    try:
        (THUMBS / f"{jid}.jpg").unlink()
    except OSError:
        pass
    salvar_fila()
    return jsonify({"job_id": novo})


@app.get("/legendas/video/<jid>/thumb")
def legendas_thumb(jid):
    j = JOBS.get(jid)
    if not j or j.get("tipo") != "legenda" or not Path(j["audio"]).is_file():
        return jsonify({"error": "Sem vídeo."}), 404
    destino = THUMBS / f"{jid}.jpg"
    with _thumb_lock:  # um ffmpeg por vez; quem chega depois ja acha o arquivo pronto
        if not (destino.is_file() and destino.stat().st_size):
            THUMBS.mkdir(parents=True, exist_ok=True)  # o %TEMP% pode ter sido limpo com o servidor rodando
            tmp = THUMBS / f"{jid}.{uuid.uuid4().hex[:6]}.jpg"
            for t in ("1", "0"):  # video com menos de 1 s: primeiro quadro
                r = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-ss", t, "-i", j["audio"], "-frames:v", "1",
                                    "-vf", "scale=-2:320", "-q:v", "5", str(tmp)], capture_output=True, timeout=60)
                if r.returncode == 0 and tmp.is_file() and tmp.stat().st_size:
                    os.replace(tmp, destino)
                    break
            else:
                try:
                    tmp.unlink()
                except OSError:
                    pass
                return jsonify({"error": "Não foi possível tirar a miniatura."}), 500
    return send_file(destino, mimetype="image/jpeg", max_age=3600)


@app.get("/legendas/video/<jid>/edicao")
def legendas_edicao_ler(jid):
    j = JOBS.get(jid)
    if not j or j.get("tipo") != "legenda":
        return jsonify({"error": "Não está na fila."}), 404
    return jsonify(j.get("edicao") or {})


@app.put("/legendas/video/<jid>/edicao")
def legendas_edicao_salvar(jid):
    """{effect?, colors?|null, words?} — o que o usuario mudou no editor; volta quando ele reabre o video."""
    from legendas.presets import todos
    j = JOBS.get(jid)
    if not j or j.get("tipo") != "legenda" or j["status"] != "done":
        return jsonify({"error": "Só dá para editar um vídeo já legendado."}), 400
    d = request.get_json(silent=True) or {}
    with _cv:
        erro = _aplicar_edicao(j, d, todos())
    if erro:
        return jsonify({"error": erro}), 400
    salvar_fila()
    return jsonify({"ok": True})


def _numero(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) < 1e7


def _aplicar_edicao(j: dict, d: dict, efeitos: dict) -> str | None:
    """Valida tudo antes de mexer: ou a edicao entra inteira, ou nada muda."""
    ed = dict(j.get("edicao") or {})
    if "effect" in d:
        if d["effect"] not in efeitos:
            return "Efeito desconhecido."
        ed["effect"] = d["effect"]
    if "colors" in d:
        if d["colors"] is not None and not isinstance(d["colors"], dict):
            return "colors deve ser um objeto ou null."
        ed["colors"] = d["colors"]
    if "words" in d:
        ws = d["words"]
        if not isinstance(ws, list) or not all(isinstance(w, dict) and isinstance(w.get("word"), str) and _numero(w.get("start"))
                                               and _numero(w.get("end")) and (w.get("emphasis") is None or _numero(w.get("emphasis")))
                                               for w in ws):
            return "words deve ser uma lista de {word, start, end, emphasis?} com números."
        ed["words"] = [{"word": w["word"], "start": float(w["start"]), "end": float(w["end"]),
                        "emphasis": float(w.get("emphasis") or 0)} for w in ws[:5000]]
    j["edicao"] = ed
    return None


@app.post("/presets")
def presets_salvar():
    """Preset de legenda v1 (do "Exportar preset de legenda.jsx" do After) -> salvo em legendas/presets_usuario."""
    from legendas.presets import salvar
    try:
        pid = salvar(request.get_json(silent=True))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    return jsonify({"id": pid})


@app.delete("/presets/<pid>")
def presets_apagar(pid):
    from legendas.presets import apagar
    return (jsonify({"ok": True}), 200) if apagar(pid) else (jsonify({"error": "Preset do usuário não encontrado."}), 404)


@app.post("/legendas")
def legendas_gerar():
    """{effect, words:[{word,start,end,emphasis?}] | job_id, video_fps?, width?, height?, face?:[y0,y1], colors?:{texto,destaque,contorno}} -> motion spec."""
    from legendas import gerar_legendas
    d = request.get_json(silent=True) or {}
    palavras = d.get("words")
    if palavras is None and d.get("job_id"):
        with _cv:
            j = JOBS.get(str(d["job_id"]))
        res = (j or {}).get("result") or {}
        palavras = palavras_da_transcricao(res.get("transcription") or res)
        if not d.get("width") and res.get("video"):
            d = {**d, "width": res["video"]["width"], "height": res["video"]["height"],
                 "video_fps": d.get("video_fps") or max(1, round(res["video"]["fps"]))}
    if not isinstance(palavras, list) or not palavras:
        return jsonify({"error": "Mande words (com start e end) ou o job_id de uma transcrição pronta."}), 400
    try:
        face = d.get("face")
        r = gerar_legendas({"words": palavras}, str(d.get("effect", "")), fps=int(d.get("video_fps") or 30),
                           largura_video=int(d.get("width") or 1080), altura_video=int(d.get("height") or 1920),
                           rosto=(float(face[0]), float(face[1])) if face else None,
                           cores=d.get("colors") if isinstance(d.get("colors"), dict) else None)
    except (ValueError, KeyError, TypeError) as e:
        return jsonify({"error": str(e)}), 400
    return jsonify(r)


# ── exportar o video legendado e a legenda em arquivo (2026-12-10) ──────────
import exportar as _exp  # noqa: E402

EXPORTACOES: dict = {}
_exp_lock = threading.Lock()
EXPORTADOS: set = set()  # so estes caminhos podem ser mostrados no Explorer
PASTA_RESERVA = Path(os.path.expanduser("~")) / "Videos" / "Transcritor"


def _job_legenda(jid):
    j = JOBS.get(jid)
    if not j or j.get("tipo") != "legenda" or j["status"] != "done":
        return None
    return j


@app.post("/legendas/video/<jid>/exportar")
def exportar_inicio(jid):
    """{formato} -> {id, largura, altura, fps, quadros}: a Central desenha os quadros nesse tamanho."""
    j = _job_legenda(jid)
    if not j:
        return jsonify({"error": "O vídeo ainda não está pronto."}), 404
    if not Path(j["audio"]).is_file():
        return jsonify({"error": "O arquivo do vídeo não existe mais."}), 410
    formato = str((request.get_json(silent=True) or {}).get("formato") or "original")
    meta = (j.get("result") or {}).get("video") or {}
    try:
        PASTA_RESERVA.mkdir(parents=True, exist_ok=True)
        e = _exp.Exportacao(jid, j["audio"], meta, formato, TMP_JOBS, PASTA_RESERVA)
    except (ValueError, KeyError) as ex:
        return jsonify({"error": str(ex)}), 400
    with _exp_lock:
        for velho in [k for k, v in EXPORTACOES.items() if v.status in ("pronto", "erro", "cancelado") and time.time() - v.criado > 3600]:
            EXPORTACOES.pop(velho, None)
        EXPORTACOES[e.id] = e
    return jsonify(e.publico())


@app.post("/legendas/exportar/<eid>/quadros")
def exportar_quadros(eid):
    e = EXPORTACOES.get(eid)
    if not e:
        return jsonify({"error": "Exportação não encontrada."}), 404
    lote = (request.get_json(silent=True) or {}).get("quadros")
    if not isinstance(lote, list):
        return jsonify({"error": "Mande quadros: [...]."}), 400
    try:
        e.receber(lote)
    except (ValueError, OSError) as ex:
        return jsonify({"error": str(ex)}), 400
    return jsonify({"recebidos": e.proximo})


@app.post("/legendas/exportar/<eid>/concluir")
def exportar_concluir(eid):
    e = EXPORTACOES.get(eid)
    if not e:
        return jsonify({"error": "Exportação não encontrada."}), 404

    def rodar():
        e.montar()
        if e.status == "pronto":
            EXPORTADOS.add(os.path.normcase(str(e.saida)))
            log.info("Exportado: %s", e.saida.name)
    threading.Thread(target=rodar, daemon=True).start()
    return jsonify(e.publico())


@app.get("/legendas/exportar/<eid>")
def exportar_status(eid):
    e = EXPORTACOES.get(eid)
    return jsonify(e.publico()) if e else (jsonify({"error": "Exportação não encontrada."}), 404)


@app.delete("/legendas/exportar/<eid>")
def exportar_cancelar(eid):
    e = EXPORTACOES.pop(eid, None)
    if e:
        e.cancelar()
    return jsonify({"ok": True})


@app.post("/legendas/video/<jid>/legenda-arquivo")
def legenda_arquivo(jid):
    """{formato: srt|vtt|ass, words, width, height} -> grava 'video.srt' ao lado do video."""
    j = _job_legenda(jid)
    if not j:
        return jsonify({"error": "O vídeo ainda não está pronto."}), 404
    d = request.get_json(silent=True) or {}
    formato = str(d.get("formato") or "srt")
    palavras = d.get("words")
    if not isinstance(palavras, list) or not palavras:
        return jsonify({"error": "Sem palavras para salvar."}), 400
    try:
        texto = _exp.legenda_em_texto(palavras, formato, int(d.get("width") or 1080), int(d.get("height") or 1920))
    except (ValueError, KeyError, TypeError) as ex:
        return jsonify({"error": str(ex)}), 400
    o = Path(j["audio"])
    pasta = o.parent if j.get("manter_origem") and os.access(o.parent, os.W_OK) else PASTA_RESERVA
    pasta.mkdir(parents=True, exist_ok=True)
    destino = pasta / f"{o.stem if j.get('manter_origem') else (j.get('comp_name') or 'legenda')}.{formato}"
    destino.write_text(texto, encoding="utf-8-sig" if formato == "srt" else "utf-8")
    EXPORTADOS.add(os.path.normcase(str(destino)))
    return jsonify({"arquivo": str(destino)})


@app.post("/legendas/revelar")
def legendas_revelar():
    """Mostra no Explorer um arquivo que o Transcritor exportou (e so esses)."""
    p = str((request.get_json(silent=True) or {}).get("path") or "")
    if os.path.normcase(p) not in EXPORTADOS or not Path(p).exists():
        return jsonify({"error": "Arquivo não encontrado."}), 404
    subprocess.Popen(["explorer", "/select,", p], creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    return jsonify({"ok": True})


@app.post("/legendas/video/<jid>/refazer")
def legendas_refazer(jid):
    """Transcreve de novo (ex.: outro idioma). O item antigo sai da fila e um novo entra no lugar."""
    d = request.get_json(silent=True) or {}
    lingua = str(d.get("language") or "auto")
    if lingua != "auto" and not re.fullmatch(r"[a-z]{2,3}", lingua):
        return jsonify({"error": "Idioma inválido."}), 400
    with _cv:
        j = JOBS.get(jid)
        if not j or j.get("tipo") != "legenda" or j["status"] in ("queued", "running"):
            return jsonify({"error": "Só dá para refazer um vídeo pronto ou que falhou."}), 400
        if not j.get("manter_origem") or not Path(j["audio"]).is_file():
            return jsonify({"error": "O arquivo do vídeo não existe mais; solte o vídeo de novo."}), 400
        efeito = ((j.get("edicao") or {}).get("effect")) or j.get("efeito") or "pop"
        JOBS.pop(jid, None)
        novo = criar_job_legenda(j["audio"], efeito, lingua, j.get("rosto"))
    salvar_fila()
    return jsonify({"job_id": novo})


if __name__ == "__main__":
    if not shutil.which("ffmpeg"):
        log.error("ffmpeg nao encontrado no PATH.")
    limpar_temp_antigo()
    carregar_fila()
    threading.Thread(target=carregar_modelo, daemon=True).start()
    threading.Thread(target=trabalhador, daemon=True).start()
    log.info("AeWhisper %s ouvindo em http://127.0.0.1:%d (modelo carregando...)", VERSAO, PORTA)
    from waitress import serve
    serve(app, host="127.0.0.1", port=PORTA, threads=8, max_request_body_size=4 * 1024 ** 3)

