"""Motion spec por palavra (formato da especificacao do usuario, 2026-12-08).

Saida de `animacao(...)`:
  {type: "spring"|"keyframes"|"loop", duration_ms, delay_ms, stagger_ms, easing, spring?,
   keyframes: [{t, transform, opacity, ...extras}], transform_origin, exit{trigger, delay_ms, duration_ms, easing, keyframes}}

Molas viram tambem keyframes amostrados a cada quadro (fps do video): quem nao sabe simular mola
(ffmpeg, .ass, After) usa os keyframes; quem sabe (web) usa o bloco `spring`.
"""
import math

from .presets import EASE, MOLAS

ASSENTOU = 0.001  # |x - 1| e |v| abaixo disso = parado


def zeta(stiffness: float, damping: float, mass: float) -> float:
    """zeta = damping / (2 * sqrt(stiffness * mass)). <1 oscila, =1 critico, >1 lento sem passar."""
    return damping / (2 * math.sqrt(stiffness * mass))


def simular_mola(stiffness: float, damping: float, mass: float = 1, velocidade: float = 0, fps: int = 30, limite_s: float = 3.0):
    """Progresso 0 -> 1 de uma mola (x = posicao normalizada), amostrado por quadro.

    Integra x'' = (-k (x - 1) - c x') / m com passos pequenos (semi-implicito, estavel) e devolve
    (amostras, duracao_s). Para quando assenta ou no limite.
    """
    passo = 1 / 1000
    x, v = 0.0, velocidade
    amostras, t, prox = [0.0], 0.0, 1 / fps
    while t < limite_s:
        a = (-stiffness * (x - 1) - damping * v) / mass
        v += a * passo
        x += v * passo
        t += passo
        if t >= prox - 1e-9:
            amostras.append(x)
            prox += 1 / fps
            if abs(x - 1) < ASSENTOU and abs(v) < ASSENTOU * 10:
                break
    amostras[-1] = 1.0
    return amostras, (len(amostras) - 1) / fps


def curva(ease) -> tuple:
    """Nome de curva (presets de fabrica) ou [x1, y1, x2, y2] (presets do After)."""
    return tuple(ease) if isinstance(ease, (list, tuple)) else EASE[ease]


def bezier(curva) -> str:
    curva = tuple(curva)
    if curva == (0, 0, 1, 1):
        return "linear"
    return "cubic-bezier(%g, %g, %g, %g)" % tuple(curva)


def _css(p: dict) -> str:
    """Propriedades numericas -> transform CSS (escala, x/y em px, rotacao em graus)."""
    partes = []
    if "escala" in p:
        partes.append("scale(%g)" % round(p["escala"], 4))
    if p.get("x"):
        partes.append("translateX(%gpx)" % round(p["x"], 2))
    if "y" in p:
        partes.append("translateY(%gpx)" % round(p["y"], 2))
    if p.get("rotacao"):
        partes.append("rotate(%gdeg)" % round(p["rotacao"], 2))
    return " ".join(partes) or "none"


EXTRAS = ("preenchimento", "brilho", "split", "desfoque")
NOMES_EXTRAS = {"preenchimento": "fill", "brilho": "glow", "split": "rgb_split", "desfoque": "blur"}


def _chave(t: float, p: dict, escala_px: float) -> dict:
    q = {k: (v * escala_px if k in ("x", "y", "desfoque") else v) for k, v in p.items()}
    out = {"t": round(t, 4), "transform": _css(q), "opacity": round(q.get("opacidade", 1), 4),
           # mesmos valores em numero, para quem desenha sem CSS (canvas da previa, exportacao quadro a quadro)
           "props": {k: round(q[k], 4) for k in ("escala", "x", "y", "rotacao") if k in q}}
    for k in EXTRAS:
        if k in q:
            out[NOMES_EXTRAS[k]] = round(q[k], 4)
    return out


def _misturar(de: dict, para: dict, f: float) -> dict:
    chaves = set(de) | set(para)
    return {k: de.get(k, para.get(k, 0)) + (para.get(k, de.get(k, 0)) - de.get(k, para.get(k, 0))) * f for k in chaves}


def animacao(preset: dict, palavra: dict, indice: int, fps: int = 30, escala_px: float = 1.0,
             fim_da_tela: float | None = None, proxima: float | None = None) -> dict:
    """Motion spec de uma palavra. `indice` = posicao na tela (alterna rotacao/tamanho no Kinetic)."""
    e = preset["entrada"]
    dur_palavra_ms = max(1, round((palavra["end"] - palavra["start"]) * 1000))
    delay_ms = 0  # a entrada comeca no `start` da palavra (karaoke: a linha ja esta na tela, so o preenchimento espera)
    letras = len(palavra["word"])

    if e["tipo"] == "spring":
        m = MOLAS[e["mola"]]
        amostras, dur_s = simular_mola(m["stiffness"], m["damping"], m["mass"], fps=fps)
        n = len(amostras) - 1
        chaves = [_chave(i / n, _misturar(e["de"], e["para"], x), escala_px) for i, x in enumerate(amostras)]
        anim = {"type": "spring", "duration_ms": round(dur_s * 1000), "delay_ms": delay_ms, "stagger_ms": 0,
                "easing": "spring", "spring": {**m, "initial_velocity": 0, "zeta": round(zeta(m["stiffness"], m["damping"], m["mass"]), 3)},
                "keyframes": chaves}
    else:
        dur = dur_palavra_ms if e["duracao_ms"] == "palavra" else e["duracao_ms"]
        r = e.get("girar_alternado", 0) * (1 if indice % 2 == 0 else -1)
        chaves = []
        for c in e["chaves"]:
            p = {k: (r if v == "r" else v) for k, v in c.items() if k != "t"}
            chaves.append(_chave(c["t"], p, escala_px))
        stagger = e.get("escalonar_ms", 0) if e.get("por_letra") else 0
        if stagger:
            dur = max(dur, stagger * letras)
        anim = {"type": "keyframes", "duration_ms": dur, "delay_ms": delay_ms, "stagger_ms": stagger,
                "per_letter": bool(e.get("por_letra")), "easing": bezier(curva(e["ease"])), "keyframes": chaves}
        if "laco" in preset:
            anim["loop"] = {"type": "loop", "duration_ms": preset["laco"]["duracao_ms"], "easing": bezier(EASE["suave"]),
                            "keyframes": [_chave(c["t"], {k: v for k, v in c.items() if k != "t"}, escala_px) for c in preset["laco"]["chaves"]]}
    anim["transform_origin"] = e["origem"]

    s = preset["saida"]
    if s["gatilho"] == "proxima_palavra":
        trigger, quando = "on_next_word", proxima if proxima is not None else palavra["end"]
    else:
        trigger, quando = "after_ms", fim_da_tela if fim_da_tela is not None else palavra["end"]
    anim["exit"] = {
        "trigger": trigger,
        "at": round(quando, 3),
        "delay_ms": max(0, round((quando - palavra["start"]) * 1000)) if trigger == "after_ms" else 0,
        "duration_ms": s["duracao_ms"],
        "easing": bezier(curva(s["ease"])),
        "keyframes": [_chave(0, s["de"], escala_px), _chave(1, s["para"], escala_px)],
    }
    return anim
