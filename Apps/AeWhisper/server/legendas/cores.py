"""Cores automaticas (fase 6 do Transcritor, 2026-12-09).

Le alguns quadros do video na faixa onde a legenda fica, acha as cores dominantes e escolhe:
- cor do texto: branco ou quase preto, o que tiver mais contraste com o fundo medio (WCAG);
- destaque: uma cor viva que se separe das cores do video (matiz distante) e ainda tenha contraste.
"""
from __future__ import annotations

import colorsys
import subprocess

from PIL import Image

# destaques candidatos: vivos e legiveis com contorno
VIVAS = ["#FFD60A", "#32D74B", "#64D2FF", "#FF375F", "#FF9F0A", "#BF5AF2", "#00F5D4"]
FAIXA = (0.39, 0.82)  # parte do quadro (altura) onde as legendas ficam: do fim do rosto ao inicio da area segura
L, A = 54, 96  # quadro reduzido


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def rgb_hex(c) -> str:
    return "#{:02X}{:02X}{:02X}".format(*[max(0, min(255, int(v))) for v in c[:3]])


def luminancia(c) -> float:
    def canal(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (canal(float(x)) for x in c[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contraste(a, b) -> float:
    la, lb = sorted((luminancia(a), luminancia(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def quadros(caminho: str, duracao: float, n: int = 6) -> list[Image.Image]:
    """n quadros espalhados pelo video, reduzidos para L x A, so a faixa da legenda."""
    out = []
    for i in range(n):
        t = max(0.0, duracao * (i + 0.5) / n)
        r = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", caminho, "-frames:v", "1",
                            "-vf", f"scale={L}:{A}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, timeout=60)
        if r.returncode or len(r.stdout) < L * A * 3:
            continue
        img = Image.frombytes("RGB", (L, A), r.stdout[: L * A * 3])
        out.append(img.crop((0, int(A * FAIXA[0]), L, int(A * FAIXA[1]))))
    return out


def paleta(imagens: list[Image.Image], k: int = 5) -> tuple[list[tuple], tuple]:
    """Cores dominantes (mais frequente primeiro) e a cor media das imagens."""
    if not imagens:
        return [], (0, 0, 0)
    w, h = imagens[0].size
    tela = Image.new("RGB", (w * len(imagens), h))
    for i, im in enumerate(imagens):
        tela.paste(im.resize((w, h)), (i * w, 0))
    q = tela.quantize(colors=k, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[: k * 3]
    contagem = sorted(q.getcolors() or [], reverse=True)
    dominantes = [tuple(pal[i * 3: i * 3 + 3]) for _, i in contagem]
    media = tela.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))
    return dominantes, tuple(media)


def _matiz(c) -> tuple[float, float]:
    h, _, s = colorsys.rgb_to_hls(*(v / 255 for v in c[:3]))
    return h, s


def escolher(dominantes: list[tuple], media: tuple) -> dict:
    texto = "#FFFFFF" if contraste((255, 255, 255), media) >= contraste((17, 17, 17), media) else "#111111"
    contorno = "#000000" if texto == "#FFFFFF" else "#FFFFFF"
    # matizes do video que pesam (cores com saturacao)
    matizes = [_matiz(c)[0] for c in dominantes if _matiz(c)[1] > 0.25]

    def distancia(h):
        if not matizes:
            return 0.5
        return min(min(abs(h - m), 1 - abs(h - m)) for m in matizes)

    melhores = []
    for v in VIVAS:
        c = hex_rgb(v)
        nota = distancia(_matiz(c)[0]) + min(contraste(c, media), 7) / 14
        melhores.append((nota, v))
    melhores.sort(reverse=True)
    return {"texto": texto, "destaque": melhores[0][1], "contorno": contorno,
            "alternativas": [v for _, v in melhores[1:4]], "fundo": rgb_hex(media),
            "paleta": [rgb_hex(c) for c in dominantes]}


def cores_do_video(caminho: str, duracao: float) -> dict:
    return escolher(*paleta(quadros(caminho, duracao)))
