"""AeWhisper - servidor de transcricao.

Compativel com o painel AeWhisper.jsx 6.2 instalado no After Effects:
  POST /jobs, GET/DELETE /jobs/<id>, POST /jobs/<id>/delivered, POST /transcribe,
  POST /transcribe_batch, POST /realign, POST /realign_jobs, GET/POST/DELETE /learn,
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
os.chdir(AQUI)

from instancia_unica import garantir  # noqa: E402

garantir(PORTA)  # antes de torch/whisperx: instancia duplicada sai em menos de 1 s

import faulthandler  # noqa: E402

_crash = open(AQUI / "crash.log", "a", encoding="utf-8")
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

from flask import Flask, jsonify, request  # noqa: E402

VERSAO = "2.1.0"

# ── log ──────────────────────────────────────────────────────────────────────
log = logging.getLogger("aewhisper")
log.setLevel(logging.INFO)
_fh = RotatingFileHandler(AQUI / "server.log", maxBytes=2_000_000, backupCount=3, encoding="utf-8")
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


def carregar_modelo() -> None:
    global _whisperx, _torch, _modelo
    try:
        import torch
        import whisperx
        _torch, _whisperx = torch, whisperx
        dev = "cuda" if torch.cuda.is_available() else "cpu"
        ESTADO["device"] = dev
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
            return _modelo.transcribe(audio, batch_size=lote, language=lingua)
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
            for antigo in [k for k, j in JOBS.items() if j["status"] in ("done", "error", "cancelled")][: len(JOBS) - 200]:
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
                try:
                    os.remove(job["audio"])
                except OSError:
                    pass
            continue
        t0 = time.time()
        try:
            if job["tipo"] == "transcribe":
                res = transcrever(job["audio"], job["nivel"], job["lingua"], job["glossario"], lambda nome: job.__setitem__("etapa", nome))
            else:
                res = realinhar(job["audio"], job["segmentos"], job["lingua"])
            job["result"] = res
            if job["tipo"] == "transcribe" and job.get("review") and CFG["review_required"]:
                job["status"], job["review_status"] = "review", "pending"
            else:
                job["status"] = "done"
            log.info("Job %s (%s) pronto em %.1fs", jid, job.get("comp_name") or job["tipo"], time.time() - t0)
        except Exception as e:  # noqa: BLE001
            job["status"], job["error"] = "error", str(e)
            log.exception("Job %s falhou", jid)
        finally:
            try:
                os.remove(job["audio"])
            except OSError:
                pass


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
                    "done_count": ESTADO["feitas"]})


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
    return jsonify(job_publico(j))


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
    for p in TMP_JOBS.glob("*"):
        try:
            if time.time() - p.stat().st_mtime > 86400:
                p.unlink()
        except OSError:
            pass


if __name__ == "__main__":
    if not shutil.which("ffmpeg"):
        log.error("ffmpeg nao encontrado no PATH.")
    limpar_temp_antigo()
    threading.Thread(target=carregar_modelo, daemon=True).start()
    threading.Thread(target=trabalhador, daemon=True).start()
    log.info("AeWhisper %s ouvindo em http://127.0.0.1:%d (modelo carregando...)", VERSAO, PORTA)
    from waitress import serve
    serve(app, host="127.0.0.1", port=PORTA, threads=8, max_request_body_size=4 * 1024 ** 3)

