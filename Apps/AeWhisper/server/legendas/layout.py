"""Layout das legendas 9:16 (regras do usuario, 2026-12-08). Medidas de referencia: 1080x1920.

- Area segura: topo 200 px e base 350 px livres -> legenda entre Y 200 e 1570.
- Rosto: sem informacao, rosto em Y 0..700 e legenda a partir de Y 750.
- Fonte 48..140 px; margem lateral 40 px (largura util 1000); linha larga demais -> fonte menor.
- Ate 3 palavras por linha (modo palavra) ou 5 (modo linha). Contorno/sombra: +8 px de folga.
- Supersize/Scale Up: no centro da area util livre.
Em outra resolucao 9:16 tudo escala por altura/1920. Fora do vertical (horizontal 16:9, quadrado 1:1 do
Instagram) a escala e a mesma nos dois eixos (nada de esticar) e a legenda vai para a base, como legenda de filme:
nao ha botoes de Reels/TikTok por cima e o rosto costuma ocupar o meio do quadro.
"""
import re
from pathlib import Path

from . import movimento
from .emoji import emoji_para
from .presets import todos

REF_L, REF_A = 1080, 1920
TOPO, BASE = 200, 350
MARGEM = 40
FONTE_MIN, FONTE_MAX = 48, 140
FOLGA_EFEITO = 8
POR_LINHA = {"palavra": 3, "linha": 5}
PAUSA_QUEBRA = 0.35  # silencio maior que isso comeca outra tela
ENTRELINHA = 1.15
ROSTO_PADRAO = (0, 700)
DISTANCIA_DO_ROSTO = 50
LIMITE_VERTICAL = 0.7  # largura/altura abaixo disso e vertical (9:16 = 0,56; 4:5 = 0,8 ja conta como "nao vertical")
AUMENTO_FORA_DO_VERTICAL = 1.35  # tela mais baixa: a fonte relativa a altura sobe para ler bem no feed
TOPO_FORA, BASE_FORA = 0.08, 0.10  # fracoes da altura livres em cima e embaixo fora do vertical

# Fontes para medir o texto: as do Buscador de Vagas (woff2) se o FreeType ler, senao as do Windows.
_PASTA_FONTES = Path(__file__).resolve().parents[3] / "Buscador de Vagas" / "public" / "fontes"
_ARQUIVOS = {
    "montserrat-800": ["montserrat-latin-800-normal.woff2", "seguibl.ttf", "arialbd.ttf"],
    "montserrat-700": ["montserrat-latin-700-normal.woff2", "segoeuib.ttf", "arialbd.ttf"],
    "montserrat-600": ["montserrat-latin-600-normal.woff2", "segoeuib.ttf", "arialbd.ttf"],
    "archivo-black": ["archivo-black-latin-400-normal.woff2", "impact.ttf", "seguibl.ttf", "arialbd.ttf"],
}
_cache_fontes: dict = {}


def _fonte(nome: str, tamanho: int):
    chave = (nome, tamanho)
    if chave in _cache_fontes:
        return _cache_fontes[chave]
    f = None
    try:
        from PIL import ImageFont
        for arq in _ARQUIVOS.get(nome, ["arialbd.ttf"]):
            for pasta in (_PASTA_FONTES, Path("C:/Windows/Fonts")):
                try:
                    f = ImageFont.truetype(str(pasta / arq), tamanho)
                    break
                except OSError:
                    continue
            if f:
                break
    except ImportError:
        pass
    _cache_fontes[chave] = f
    return f


def largura(texto: str, fonte: str, tamanho: int) -> float:
    """Largura em px de referencia. Sem fonte disponivel: estimativa de 0,62 x tamanho por letra."""
    f = _fonte(fonte, tamanho)
    if f is None:
        return len(texto) * tamanho * 0.62
    return float(f.getlength(texto))


def _telas(palavras: list, preset: dict) -> list[list[dict]]:
    """Agrupa palavras em telas: limite por tela, fim de frase ou pausa longa."""
    lay = preset["layout"]
    por_tela = lay.get("por_tela") or POR_LINHA[lay["modo"]] * lay["linhas"]
    telas, atual = [], []
    for i, w in enumerate(palavras):
        if atual and (len(atual) >= por_tela or w["start"] - atual[-1]["end"] > PAUSA_QUEBRA):
            telas.append(atual)
            atual = []
        atual.append(w)
        if re.search(r"[.!?…]$", w["word"]) and i + 1 < len(palavras):
            telas.append(atual)
            atual = []
    if atual:
        telas.append(atual)
    return telas


def _linhas(tela: list, modo: str) -> list[list[dict]]:
    n = POR_LINHA[modo]
    # divide em linhas equilibradas (5 palavras em 2 linhas = 3 + 2, nao 5 + 0)
    qtd = -(-len(tela) // n)
    tam = -(-len(tela) // qtd)
    return [tela[i:i + tam] for i in range(0, len(tela), tam)]


def _enfase(w: dict) -> bool:
    return float(w.get("emphasis", 0) or 0) >= 0.6


def _caixa(p: str, tx: dict) -> str:
    return p.upper() if tx.get("caixa_alta") else p.lower() if tx.get("minusculas") else p


def _tam_palavra(w: dict, tx: dict, tam: float) -> float:
    """Etapa 11: palavra-chave maior dentro da linha (sem passar do maximo)."""
    return min(FONTE_MAX, tam * tx.get("enfase_escala", 1)) if _enfase(w) else tam


def _espaco_letras(tx: dict, tam: float) -> float:
    return tx.get("espaco_letras", 0) * tam / max(1, tx["tamanho"])


def _larg_palavra(t: str, tx: dict, tam: float) -> float:
    return largura(t, tx["fonte"], tam) + _espaco_letras(tx, tam) * max(0, len(t) - 1)


def _folga_punch(w: dict, tx: dict, lw: float) -> float:
    """O pulso da enfase cresce a palavra no pico: reserva metade do crescimento de cada lado."""
    return lw * tx.get("punch", 0) / 2 if _enfase(w) else 0


def _larg_linha(lin: list, textos: list, tx: dict, tam: float) -> float:
    total = 0.0
    for w, t in zip(lin, textos):
        lw = _larg_palavra(t, tx, _tam_palavra(w, tx, tam))
        total += lw + 2 * _folga_punch(w, tx, lw)
    return total + largura(" ", tx["fonte"], tam) * (len(lin) - 1)


def aplicar_cores(tx: dict, cores: dict) -> dict:
    """Troca as cores do preset pelas do video sem estragar a leitura: so troca o contorno
    quando o texto fica escuro (contorno preto em texto escuro sumiria)."""
    cor_ok = lambda v: isinstance(v, str) and re.fullmatch(r"#[0-9A-Fa-f]{6}", v)  # noqa: E731
    tx = dict(tx)
    if cor_ok(cores.get("texto")):
        tx["cor"] = cores["texto"]
    if cor_ok(cores.get("destaque")) and tx.get("destaque"):
        tx["destaque"] = cores["destaque"]
    if tx.get("cores_linhas") and cor_ok(cores.get("texto")) and cor_ok(cores.get("destaque")):
        tx["cores_linhas"] = [cores["texto"], cores["destaque"]]
    if tx.get("contorno") and cor_ok(cores.get("contorno")) and tx["cor"].upper() != "#FFFFFF":
        tx["contorno"] = {**tx["contorno"], "color": cores["contorno"]}
    return tx


def gerar_legendas(transcricao: dict, efeito: str, fps: int = 30, largura_video: int = REF_L, altura_video: int = REF_A,
                   rosto: tuple[float, float] | None = None, cores: dict | None = None) -> dict:
    """Transcricao do Whisper ({words:[{word,start,end,emphasis?}]}) -> {words:[...], layout_check:{...}}.

    `rosto` = (y_inicio, y_fim) em px do video; None = suposicao do close-up (0..700 em 1920).
    `cores` = {texto?, destaque?, contorno?} (fase 6, cores do video) sobrepoe as do preset.
    """
    presets = todos()
    if efeito not in presets:
        raise ValueError(f"efeito desconhecido: {efeito}. Opções: {', '.join(presets)}")
    preset = presets[efeito]
    tx, lay = preset["texto"], preset["layout"]
    if cores:
        tx = aplicar_cores(tx, cores)
    vertical = largura_video / max(1, altura_video) < LIMITE_VERTICAL
    # escala unica: o layout e calculado num quadro de referencia com a MESMA proporcao do video
    esc = min(largura_video / REF_L, altura_video / REF_A) * (1 if vertical else AUMENTO_FORA_DO_VERTICAL)
    ref_l, ref_a = largura_video / esc, altura_video / esc
    ex = ey = esc
    palavras = [dict(w, word=str(w["word"]).strip()) for w in transcricao.get("words", []) if str(w.get("word", "")).strip()]
    palavras.sort(key=lambda w: w["start"])

    if vertical:
        topo_seguro, y_max = TOPO, ref_a - BASE
        rosto_ref = ROSTO_PADRAO if rosto is None else (rosto[0] / ey, rosto[1] / ey)
    else:
        topo_seguro, y_max = ref_a * TOPO_FORA, ref_a * (1 - BASE_FORA)
        rosto_ref = (0, 0) if rosto is None else (rosto[0] / ey, rosto[1] / ey)  # sem rosto informado: so a base
    y_min = max(topo_seguro, rosto_ref[1] + DISTANCIA_DO_ROSTO) if rosto_ref[1] > topo_seguro else topo_seguro
    folga = FOLGA_EFEITO if (tx.get("contorno") or tx.get("sombra")) else 0
    util = ref_l - 2 * MARGEM - 2 * folga
    avisos: list[str] = []
    if y_min >= y_max - FONTE_MIN:
        avisos.append("rosto ocupa quase toda a área útil: legenda encostada na base segura")
        y_min = y_max - FONTE_MIN * 2

    saida = []
    telas = _telas(palavras, preset)
    for n_tela, tela in enumerate(telas):
        fim_tela = tela[-1]["end"]
        prox_tela = telas[n_tela + 1][0]["start"] if n_tela + 1 < len(telas) else None
        if prox_tela is not None:
            fim_tela = min(max(fim_tela, tela[-1]["end"]), prox_tela)
        linhas = _linhas(tela, lay["modo"])
        # tamanho por linha: base do preset (ou alternado no Kinetic), reduzido ate caber
        medidas = []
        for n_lin, lin in enumerate(linhas):
            base = tx["alternar"][n_lin % len(tx["alternar"])] if tx.get("alternar") else tx["tamanho"]
            base = min(FONTE_MAX, max(FONTE_MIN, base))
            textos = [_caixa(w["word"], tx) for w in lin]
            tam = base
            while tam > FONTE_MIN and _larg_linha(lin, textos, tx, tam) > util:
                tam -= 2
            tam = max(FONTE_MIN, tam)
            larg = _larg_linha(lin, textos, tx, tam)
            if larg > util:
                avisos.append(f"\"{' '.join(textos)}\" não cabe nem com {FONTE_MIN}px")
            alt = max(_tam_palavra(w, tx, tam) for w in lin) * ENTRELINHA
            medidas.append((lin, textos, tam, larg, alt, n_lin))
        altura_bloco = sum(m[4] for m in medidas)
        if not vertical and not lay.get("centro"):
            centro = y_max - folga - altura_bloco / 2  # encostada na base (com a folga do contorno), como legenda de filme
        elif lay.get("centro"):
            centro = (y_min + y_max) / 2
        else:
            centro = y_min + (y_max - y_min) * 0.3  # terco superior da area livre, longe dos botoes
        topo = max(y_min, min(centro - altura_bloco / 2, y_max - altura_bloco - (0 if vertical else folga)))
        y = topo
        indice = 0
        for lin, textos, tam, larg, alt, n_lin in medidas:
            cy = y + alt / 2
            x = ref_l / 2 - larg / 2
            espaco = largura(" ", tx["fonte"], tam)
            cor_linha = tx["cores_linhas"][n_lin % len(tx["cores_linhas"])] if tx.get("cores_linhas") else tx["cor"]
            for w, t in zip(lin, textos):
                tw = _tam_palavra(w, tx, tam)
                lw = _larg_palavra(t, tx, tw)
                x += _folga_punch(w, tx, lw)
                destaque = tx.get("destaque") if (tx.get("destaque") and _enfase(w)) else None
                pos = palavras.index(w)
                prox = palavras[pos + 1]["start"] if pos + 1 < len(palavras) else None
                saida.append({
                    "word": t,
                    "start": round(w["start"], 3),
                    "end": round(w["end"], 3),
                    "screen": n_tela,
                    "screen_start": round(tela[0]["start"], 3),
                    "screen_end": round(fim_tela, 3),
                    # karaoke: a linha inteira aparece com a tela; os outros: cada palavra na sua fala
                    "appear": "screen" if preset["entrada"].get("aparece_com_a_tela") else "word",
                    "font_size": round(tw * ey),
                    "font_family": tx["fonte"],
                    "x": round((x + lw / 2) * ex, 1),
                    "y": round(cy * ey, 1),
                    "width": round(lw * ex, 1),
                    "color": cor_linha,
                    "highlight_color": tx.get("destaque"),
                    "emphasized": destaque is not None,
                    "active_box": tx.get("caixa_ativa"),
                    "animation_name": efeito,
                    "animation": movimento.animacao(preset, w, indice, fps=fps, escala_px=ey, fim_da_tela=fim_tela, proxima=prox),
                    "outline": tx.get("contorno"),
                    "shadow": tx.get("sombra"),
                    "rgb_split": tx.get("rgb_split"),
                    "cursor": bool(tx.get("cursor")),
                    # etapas 9, 11-13: atenuar fora da fala, espacamento, mascara, pilula, tremor, punch, emoji
                    "inactive_opacity": tx.get("atenuar"),
                    "letter_spacing": round(_espaco_letras(tx, tw) * ey, 2),
                    "mask": bool(tx.get("mascara")),
                    "pill": tx.get("pilula"),
                    "shake_px": round(tx.get("tremor", 0) * ey, 2) if _enfase(w) else 0,
                    "punch": tx.get("punch", 0) if _enfase(w) else 0,
                    "emoji": emoji_para(w["word"]) if tx.get("emoji") else None,
                    "z_index": 10 + indice,
                    # o emoji fica acima da palavra (render: y - 1,05 x tamanho, altura 0,85 x tamanho)
                    "_caixa": (x - folga, cy - tw / 2 - folga - (tw * 1.1 if tx.get("emoji") and emoji_para(w["word"]) else 0),
                               x + lw + folga, cy + tw / 2 + folga),
                })
                x += lw + _folga_punch(w, tx, lw) + espaco
                indice += 1
            y += alt

    sobre_rosto = any(c["_caixa"][1] < rosto_ref[1] and c["_caixa"][3] > rosto_ref[0] for c in saida)
    fora = any(c["_caixa"][0] < MARGEM - 0.5 or c["_caixa"][2] > ref_l - MARGEM + 0.5 or c["_caixa"][1] < topo_seguro - 0.5 or c["_caixa"][3] > y_max
               for c in saida)
    for c in saida:
        del c["_caixa"]
    tamanhos = [c["font_size"] for c in saida]
    return {
        "effect": efeito,
        "video": {"width": largura_video, "height": altura_video, "fps": fps},
        "words": saida,
        "layout_check": {
            "face_overlap": sobre_rosto,
            "safe_area_violation": fora,
            "max_font_used": max(tamanhos) if tamanhos else 0,
            "min_font_used": min(tamanhos) if tamanhos else 0,
            "warnings": sorted(set(avisos)),
        },
    }
