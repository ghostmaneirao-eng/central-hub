"""Exportar o video legendado (Transcritor, 2026-12-10).

A Central desenha cada quadro da legenda com o MESMO codigo da previa (render.ts) e manda os PNGs
para ca; quadros repetidos ou vazios viram so mais duracao numa lista do concat do ffmpeg. No fim o
ffmpeg recorta o video no formato escolhido, poe a legenda por cima e grava um MP4 ao lado do original.
Aqui ficam as partes sem Flask (testaveis); as rotas estao no whisperAPI.py.
"""
from __future__ import annotations

import base64
import os
import re
import subprocess
import threading
import time
import uuid
from pathlib import Path

FORMATOS = {"original": None, "9:16": (9, 16), "1:1": (1, 1), "16:9": (16, 9), "4:5": (4, 5)}
SUFIXO = {"original": "", "9:16": " 9x16", "1:1": " 1x1", "16:9": " 16x9", "4:5": " 4x5"}
MAX_QUADRO = 12 * 1024 * 1024  # um PNG de 4K com muito texto fica bem abaixo disto
PNG_VAZIO = base64.b64decode(  # 1x1 transparente: o ffmpeg escala para o tamanho do video
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")


def par(n: float) -> int:
    """libx264 com yuv420p exige largura e altura pares."""
    return max(2, int(n) // 2 * 2)


def recorte(largura: int, altura: int, formato: str) -> dict:
    """Maior retangulo do formato que cabe no video, centralizado (o rosto costuma estar no meio)."""
    if formato not in FORMATOS:
        raise ValueError(f"Formato desconhecido: {formato}.")
    alvo = FORMATOS[formato]
    if not alvo:
        w, h = par(largura), par(altura)
    else:
        a, b = alvo
        if largura / altura > a / b:  # video mais largo que o alvo: corta dos lados
            h = par(altura)
            w = par(h * a / b)
        else:
            w = par(largura)
            h = par(w * b / a)
    return {"w": w, "h": h, "x": max(0, int((largura - w) / 2)) // 2 * 2, "y": max(0, int((altura - h) / 2)) // 2 * 2}


def destino_livre(origem: str, formato: str, pasta_reserva: Path) -> Path:
    """'video - legendado 1x1.mp4' ao lado do original; se ja existe, (2), (3)..."""
    o = Path(origem)
    pasta = o.parent if o.parent.is_dir() and os.access(o.parent, os.W_OK) else pasta_reserva
    base = f"{o.stem} - legendado{SUFIXO.get(formato, '')}"
    p = pasta / f"{base}.mp4"
    n = 2
    while p.exists():
        p = pasta / f"{base} ({n}).mp4"
        n += 1
    return p


class Exportacao:
    """Estado de uma exportacao: recebe quadros em ordem, monta a lista do concat e roda o ffmpeg."""

    def __init__(self, jid: str, video: str, meta: dict, formato: str, pasta_tmp: Path, pasta_reserva: Path):
        self.id = uuid.uuid4().hex[:12]
        self.jid, self.video, self.formato = jid, video, formato
        self.fps = float(meta.get("fps") or 30)
        self.duracao = float(meta.get("duration") or 0)
        self.recorte = recorte(int(meta["width"]), int(meta["height"]), formato)
        self.quadros = max(1, int(self.duracao * self.fps + 0.999))
        self.pasta = pasta_tmp / f"exp-{self.id}"
        self.pasta.mkdir(parents=True, exist_ok=True)
        (self.pasta / "vazio.png").write_bytes(PNG_VAZIO)
        self.saida = destino_livre(video, formato, pasta_reserva)
        self.trechos: list[list] = []  # [arquivo, quadros]
        self.proximo = 0
        self.status = "recebendo"
        self.progresso = 0.0
        self.erro = ""
        self.criado = time.time()
        self.proc: subprocess.Popen | None = None
        self.lock = threading.Lock()

    def publico(self) -> dict:
        return {"id": self.id, "status": self.status, "progresso": round(self.progresso, 3), "erro": self.erro,
                "arquivo": str(self.saida) if self.status == "pronto" else None, "quadros": self.quadros,
                "recebidos": self.proximo, "largura": self.recorte["w"], "altura": self.recorte["h"], "fps": self.fps,
                "formato": self.formato}

    def receber(self, lote: list) -> None:
        """lote = [{i, png?:base64, igual?:true, vazio?:true}] em ordem. Repete/vazio so estica o trecho anterior."""
        with self.lock:
            if self.status != "recebendo":
                raise ValueError("Esta exportação não está mais recebendo quadros.")
            for q in lote:
                i = int(q.get("i", -1))
                if i != self.proximo:
                    raise ValueError(f"Quadro fora de ordem: esperava {self.proximo}, veio {i}.")
                if q.get("png"):
                    dados = base64.b64decode(str(q["png"]).split(",")[-1], validate=True)
                    if len(dados) > MAX_QUADRO or not dados.startswith(b"\x89PNG"):
                        raise ValueError("Quadro inválido.")
                    nome = f"q{i:06d}.png"
                    (self.pasta / nome).write_bytes(dados)
                    self.trechos.append([nome, 1])
                elif q.get("igual") and self.trechos:
                    self.trechos[-1][1] += 1
                elif self.trechos and self.trechos[-1][0] == "vazio.png":
                    self.trechos[-1][1] += 1
                else:
                    self.trechos.append(["vazio.png", 1])
                self.proximo += 1
            self.progresso = 0.7 * self.proximo / self.quadros

    def lista_concat(self) -> str:
        linhas = ["ffconcat version 1.0"]
        for nome, n in self.trechos:
            linhas += [f"file '{nome}'", f"duration {n / self.fps:.6f}"]
        if self.trechos:  # o concat ignora a duracao do ultimo item sem repetir o arquivo
            linhas.append(f"file '{self.trechos[-1][0]}'")
        return "\n".join(linhas) + "\n"

    def comando(self) -> list[str]:
        r = self.recorte
        filtro = (f"[0:v]crop={r['w']}:{r['h']}:{r['x']}:{r['y']},setsar=1[base];"
                  f"[1:v]scale={r['w']}:{r['h']}:flags=lanczos,format=rgba[leg];"
                  f"[base][leg]overlay=0:0:eof_action=pass:format=auto,format=yuv420p[v]")
        return ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-progress", "pipe:1",
                "-i", self.video, "-f", "concat", "-safe", "0", "-i", str(self.pasta / "lista.txt"),
                "-filter_complex", filtro, "-map", "[v]", "-map", "0:a?", "-r", f"{self.fps:.6f}",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "aac", "-b:a", "192k",
                "-movflags", "+faststart", "-shortest", str(self.saida)]

    def montar(self) -> None:
        """Roda o ffmpeg (chamar numa thread). progresso 0,7..1 pelo out_time do -progress."""
        with self.lock:
            if self.proximo < self.quadros:
                self.status, self.erro = "erro", f"Chegaram {self.proximo} de {self.quadros} quadros."
                return
            self.status = "montando"
            (self.pasta / "lista.txt").write_text(self.lista_concat(), encoding="utf-8")
        try:
            self.proc = subprocess.Popen(self.comando(), stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd=self.pasta,
                                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            for linha in self.proc.stdout:  # type: ignore[union-attr]
                m = re.match(rb"out_time_us=(\d+)", linha)
                if m and self.duracao:
                    self.progresso = min(0.999, 0.7 + 0.3 * int(m.group(1)) / 1e6 / self.duracao)
            erro = self.proc.stderr.read().decode("utf-8", "replace")  # type: ignore[union-attr]
            if self.proc.wait() != 0:
                if self.status == "cancelado":
                    return
                raise RuntimeError(erro.strip()[-400:] or "o ffmpeg falhou")
            self.status, self.progresso = "pronto", 1.0
        except Exception as e:  # noqa: BLE001
            if self.status != "cancelado":
                self.status, self.erro = "erro", str(e)
            try:
                self.saida.unlink()
            except OSError:
                pass
        finally:
            self.limpar()

    def cancelar(self) -> None:
        self.status = "cancelado"
        if self.proc and self.proc.poll() is None:
            self.proc.kill()
        self.limpar()

    def limpar(self) -> None:
        for p in self.pasta.glob("*"):
            try:
                p.unlink()
            except OSError:
                pass
        try:
            self.pasta.rmdir()
        except OSError:
            pass


# ── legenda em arquivo (.srt, .vtt, .ass) ───────────────────────────────────
def _t(s: float, sep: str = ",") -> str:
    ms = max(0, round(s * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    seg, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{seg:02d}{sep}{ms:03d}"


def _t_ass(s: float) -> str:
    cs = max(0, round(s * 100))
    h, cs = divmod(cs, 360_000)
    m, cs = divmod(cs, 6000)
    seg, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{seg:02d}.{cs:02d}"


def telas(palavras: list) -> list[dict]:
    """Palavras da legenda gerada ({word,start,end,screen,screen_start,screen_end}) -> uma fala por tela."""
    por: dict = {}
    for w in palavras:
        n = int(w.get("screen", 0))
        t = por.setdefault(n, {"inicio": float(w.get("screen_start", w["start"])), "fim": float(w.get("screen_end", w["end"])), "linhas": {}})
        t["linhas"].setdefault(round(float(w.get("y", 0))), []).append((float(w.get("x", 0)), str(w["word"]).strip()))
    out = []
    for n in sorted(por):
        t = por[n]
        linhas = [" ".join(p for _, p in sorted(ws)) for _, ws in sorted(t["linhas"].items())]
        out.append({"inicio": t["inicio"], "fim": max(t["fim"], t["inicio"] + 0.05), "texto": "\n".join(l for l in linhas if l)})
    return out


def legenda_em_texto(palavras: list, formato: str, largura: int = 1080, altura: int = 1920) -> str:
    falas = telas(palavras)
    if formato == "srt":
        return "\n".join(f"{i}\n{_t(f['inicio'])} --> {_t(f['fim'])}\n{f['texto']}\n" for i, f in enumerate(falas, 1))
    if formato == "vtt":
        return "WEBVTT\n\n" + "\n".join(f"{_t(f['inicio'], '.')} --> {_t(f['fim'], '.')}\n{f['texto']}\n" for f in falas)
    if formato == "ass":
        fonte = max(24, round(altura * 0.045))
        cab = ("[Script Info]\nScriptType: v4.00+\nWrapStyle: 0\nScaledBorderAndShadow: yes\n"
               f"PlayResX: {largura}\nPlayResY: {altura}\n\n[V4+ Styles]\n"
               "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
               "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
               f"Style: Default,Montserrat,{fonte},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,"
               f"{max(2, fonte // 12)},1,2,40,40,{round(altura * 0.12)},1\n\n[Events]\n"
               "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
        return cab + "".join(f"Dialogue: 0,{_t_ass(f['inicio'])},{_t_ass(f['fim'])},Default,,0,0,0,,{f['texto'].replace(chr(10), chr(92) + 'N')}\n"
                             for f in falas)
    raise ValueError(f"Formato de legenda desconhecido: {formato}.")
