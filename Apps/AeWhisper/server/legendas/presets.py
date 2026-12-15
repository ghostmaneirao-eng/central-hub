"""Os 10 efeitos de fabrica. Medidas em px de um quadro 1080x1920 (o layout escala para outras resolucoes).

Cada preset tem:
- texto: fonte (arquivo procurado em FONTES), tamanhos, cores, contorno, sombra, caixa alta.
- layout: modo ("palavra" = ate 3 por linha, "linha" = ate 5), linhas por tela, palavras por tela.
- entrada / saida: o movimento (ver movimento.py).
"""

# Curvas cubic-bezier usadas pelos presets.
EASE = {
    "overshoot": (0.34, 1.56, 0.64, 1),
    "out_expo": (0.16, 1, 0.3, 1),
    "out_quint": (0.22, 1, 0.36, 1),
    "in_cubic": (0.32, 0, 0.67, 0),
    "suave": (0.25, 0.1, 0.25, 1),
    "linear": (0, 0, 1, 1),
}

# Molas (tabela do usuario, 2026-12-08). zeta = damping / (2 * sqrt(stiffness * mass)).
MOLAS = {
    "bouncy": {"stiffness": 120, "damping": 8, "mass": 1},
    "jelly": {"stiffness": 200, "damping": 6, "mass": 1},
    "snappy": {"stiffness": 300, "damping": 20, "mass": 0.8},
    "smooth": {"stiffness": 170, "damping": 26, "mass": 1},
    "heavy": {"stiffness": 100, "damping": 15, "mass": 2},
    "critical": {"stiffness": 320, "damping": 36, "mass": 1},
    # Bounce da especificacao: amortecimento 0,6 (zeta). d = 0,6 * 2 * sqrt(200) ~ 16,97
    "bounce06": {"stiffness": 200, "damping": 16.97, "mass": 1},
}

SAIDA_PADRAO = {"gatilho": "fim_da_tela", "duracao_ms": 150, "ease": "in_cubic",
                "de": {"escala": 1, "y": 0, "opacidade": 1}, "para": {"escala": 0.9, "y": -10, "opacidade": 0}}

PRESETS = {
    "hormozi": {
        "nome": "Hormozi",
        "texto": {"fonte": "montserrat-800", "tamanho": 72, "cor": "#FFFFFF", "destaque": "#FFD700", "caixa_alta": True,
                  "contorno": {"width": 4, "color": "#000000"}, "sombra": None, "caixa_ativa": "#000000"},
        "layout": {"modo": "linha", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 200, "ease": "suave", "origem": "50% 50%",
                    "chaves": [{"t": 0, "escala": 1.0, "opacidade": 0}, {"t": 1, "escala": 1.05, "opacidade": 1}]},
        "ativa": {"escala": 1.05},
        "saida": SAIDA_PADRAO,
    },
    "supersize": {
        "nome": "Supersize",
        "texto": {"fonte": "archivo-black", "tamanho": 140, "min": 120, "cor": "#FFFFFF", "destaque": "#FFD700", "caixa_alta": True,
                  "contorno": {"width": 6, "color": "#000000"}, "sombra": None},
        "layout": {"modo": "palavra", "linhas": 1, "por_tela": 1, "centro": True},
        "entrada": {"tipo": "spring", "mola": "bouncy", "origem": "50% 50%",
                    "de": {"escala": 0.5, "opacidade": 0}, "para": {"escala": 1, "opacidade": 1}},
        "saida": {**SAIDA_PADRAO, "gatilho": "proxima_palavra", "duracao_ms": 100},
    },
    "pop": {
        "nome": "Pop",
        "texto": {"fonte": "montserrat-800", "tamanho": 80, "cor": "#FFFFFF", "destaque": "#FFD700", "caixa_alta": False,
                  "contorno": {"width": 5, "color": "#FFFFFF"}, "sombra": {"x": 3, "y": 3, "blur": 6, "color": "rgba(0,0,0,0.5)"},
                  "cor_texto_contorno": "#111111"},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 400, "ease": "overshoot", "origem": "50% 100%",
                    "chaves": [{"t": 0, "escala": 0.3, "y": 20, "opacidade": 0},
                               {"t": 0.35, "escala": 1.2, "y": -4, "opacidade": 1},
                               {"t": 0.55, "escala": 0.97, "y": 1, "opacidade": 1},
                               {"t": 1, "escala": 1, "y": 0, "opacidade": 1}]},
        "saida": SAIDA_PADRAO,
    },
    "bounce": {
        "nome": "Bounce",
        "texto": {"fonte": "montserrat-800", "tamanho": 72, "cor": "#FFFFFF", "destaque": None, "caixa_alta": False,
                  "contorno": {"width": 4, "color": "#000000"}, "sombra": None},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "spring", "mola": "bounce06", "origem": "50% 100%",
                    "de": {"y": 40, "opacidade": 0}, "para": {"y": 0, "opacidade": 1}},
        "saida": SAIDA_PADRAO,
    },
    "scale_up": {
        "nome": "Scale Up",
        "texto": {"fonte": "archivo-black", "tamanho": 140, "min": 48, "cor": "#FFFFFF", "destaque": None, "caixa_alta": True,
                  "contorno": {"width": 5, "color": "#000000"}, "sombra": None},
        "layout": {"modo": "palavra", "linhas": 1, "por_tela": 1, "centro": True},
        # cresce de 48 para 140 durante a palavra inteira (duracao = fala da palavra)
        "entrada": {"tipo": "keyframes", "duracao_ms": "palavra", "ease": "linear", "origem": "50% 50%",
                    "chaves": [{"t": 0, "escala": 48 / 140, "opacidade": 1}, {"t": 1, "escala": 1, "opacidade": 1}]},
        "saida": {**SAIDA_PADRAO, "gatilho": "proxima_palavra", "duracao_ms": 120, "para": {"escala": 1.1, "y": 0, "opacidade": 0}},
    },
    "kinetic": {
        "nome": "Kinetic",
        "texto": {"fonte": "montserrat-800", "tamanho": 96, "min": 64, "alternar": [96, 64], "cor": "#FFFFFF", "destaque": "#FFD700",
                  "caixa_alta": True, "contorno": {"width": 4, "color": "#000000"}, "sombra": None},
        "layout": {"modo": "palavra", "linhas": 3},
        "entrada": {"tipo": "keyframes", "duracao_ms": 350, "ease": "out_quint", "origem": "50% 50%", "girar_alternado": 3,
                    "chaves": [{"t": 0, "x": -60, "escala": 0.8, "rotacao": "r", "opacidade": 0},
                               {"t": 1, "x": 0, "escala": 1, "rotacao": 0, "opacidade": 1}]},
        "saida": SAIDA_PADRAO,
    },
    "neon": {
        "nome": "Neon",
        "texto": {"fonte": "montserrat-700", "tamanho": 80, "cor": "#39FF14", "destaque": "#FF2BD6", "caixa_alta": False,
                  "contorno": None, "sombra": {"x": 0, "y": 0, "blur": 24, "color": "#39FF14"}},
        "layout": {"modo": "linha", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 300, "ease": "suave", "origem": "50% 50%",
                    "chaves": [{"t": 0, "opacidade": 0, "brilho": 0}, {"t": 1, "opacidade": 1, "brilho": 1}]},
        "laco": {"duracao_ms": 2000, "chaves": [{"t": 0, "brilho": 1}, {"t": 0.5, "brilho": 0.55}, {"t": 1, "brilho": 1}]},
        "saida": SAIDA_PADRAO,
    },
    "glitch": {
        "nome": "Glitch",
        "texto": {"fonte": "archivo-black", "tamanho": 72, "cor": "#FFFFFF", "destaque": "#00F0FF", "caixa_alta": True,
                  "contorno": None, "sombra": None, "rgb_split": {"px": 6, "cores": ["#FF0040", "#00F0FF"]}},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 100, "ease": "linear", "origem": "50% 50%",
                    "chaves": [{"t": 0, "x": -8, "opacidade": 1, "split": 1}, {"t": 0.25, "x": 6, "split": 1},
                               {"t": 0.5, "x": -4, "split": 0.6}, {"t": 0.75, "x": 3, "split": 0.3},
                               {"t": 1, "x": 0, "opacidade": 1, "split": 0}]},
        "saida": SAIDA_PADRAO,
    },
    "typewriter": {
        "nome": "Typewriter",
        "texto": {"fonte": "montserrat-600", "tamanho": 64, "cor": "#FFFFFF", "destaque": None, "caixa_alta": False,
                  "contorno": {"width": 3, "color": "#000000"}, "sombra": None, "cursor": True},
        "layout": {"modo": "linha", "linhas": 2},
        "entrada": {"tipo": "keyframes", "por_letra": True, "escalonar_ms": 50, "duracao_ms": 1, "ease": "linear", "origem": "0% 50%",
                    "chaves": [{"t": 0, "opacidade": 0}, {"t": 1, "opacidade": 1}]},
        "saida": SAIDA_PADRAO,
    },
    "karaoke": {
        "nome": "Karaoke",
        "texto": {"fonte": "montserrat-800", "tamanho": 72, "cor": "#FFFFFF", "destaque": "#FFD700", "caixa_alta": False,
                  "contorno": {"width": 4, "color": "#000000"}, "sombra": None},
        "layout": {"modo": "linha", "linhas": 2},
        # preenchimento da esquerda para a direita durante a fala da palavra
        "entrada": {"tipo": "keyframes", "duracao_ms": "palavra", "ease": "linear", "origem": "0% 50%", "aparece_com_a_tela": True,
                    "chaves": [{"t": 0, "preenchimento": 0, "opacidade": 1}, {"t": 1, "preenchimento": 1, "opacidade": 1}]},
        "saida": SAIDA_PADRAO,
    },
}


# ── presets do usuario (vindos do After pelo "Exportar preset de legenda.jsx") ──
import json  # noqa: E402
import re  # noqa: E402
from pathlib import Path  # noqa: E402

PASTA_USUARIO = Path(__file__).resolve().parent / "presets_usuario"

# ── estilos de producoes maiores (etapa 10 do sistema de 20 etapas, 2026-12-09) ──
# Campos novos em "texto" (etapas 9, 11-14): atenuar (opacidade das palavras fora da fala), enfase_escala
# (palavra-chave maior), espaco_letras (px), mascara (sobe por tras da linha), pilula (fundo que segue a palavra),
# tremor (px na enfase), punch (pulso de escala na enfase), emoji (icone por palavra-chave), cores_linhas (alterna por linha).
SAIDA_DESLIZA = {"gatilho": "fim_da_tela", "duracao_ms": 220, "ease": "in_cubic",
                 "de": {"y": 0, "opacidade": 1}, "para": {"y": -36, "opacidade": 0}}
SAIDA_DESFOCA = {"gatilho": "fim_da_tela", "duracao_ms": 240, "ease": "in_cubic",
                 "de": {"desfoque": 0, "opacidade": 1, "escala": 1}, "para": {"desfoque": 10, "opacidade": 0, "escala": 1.06}}
SAIDA_ENCOLHE = {"gatilho": "fim_da_tela", "duracao_ms": 180, "ease": "in_cubic",
                 "de": {"escala": 1, "opacidade": 1}, "para": {"escala": 0.6, "opacidade": 0}}

ESTILOS = {
    "minimal": {
        "nome": "Minimal",
        "texto": {"fonte": "montserrat-600", "tamanho": 64, "cor": "#FFFFFF", "destaque": None, "caixa_alta": False,
                  "contorno": None, "sombra": {"x": 0, "y": 2, "blur": 12, "color": "rgba(0,0,0,0.55)"}, "atenuar": 0.42,
                  "minusculas": True},
        "layout": {"modo": "linha", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 360, "ease": "out_expo", "origem": "50% 50%", "aparece_com_a_tela": True,
                    "chaves": [{"t": 0, "opacidade": 0, "y": 10, "desfoque": 4}, {"t": 1, "opacidade": 1, "y": 0, "desfoque": 0}]},
        "saida": SAIDA_DESFOCA,
    },
    "mascara": {
        "nome": "Máscara",
        "texto": {"fonte": "montserrat-800", "tamanho": 84, "cor": "#FFFFFF", "destaque": "#FFD60A", "caixa_alta": True,
                  "contorno": None, "sombra": {"x": 0, "y": 4, "blur": 14, "color": "rgba(0,0,0,0.5)"}, "mascara": True},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 420, "ease": "out_quint", "origem": "50% 100%",
                    "chaves": [{"t": 0, "y": 110, "opacidade": 1}, {"t": 1, "y": 0, "opacidade": 1}]},
        "saida": SAIDA_DESLIZA,
    },
    "cinema": {
        "nome": "Cinema",
        "texto": {"fonte": "montserrat-600", "tamanho": 54, "cor": "#F5F1E8", "destaque": None, "caixa_alta": True,
                  "contorno": None, "sombra": {"x": 0, "y": 2, "blur": 18, "color": "rgba(0,0,0,0.7)"}, "espaco_letras": 9},
        "layout": {"modo": "palavra", "linhas": 2},  # 3 por linha: com espacamento largo, 5 nao cabem
        "entrada": {"tipo": "keyframes", "duracao_ms": 700, "ease": "out_expo", "origem": "50% 50%", "aparece_com_a_tela": True,
                    "chaves": [{"t": 0, "opacidade": 0, "escala": 1.04, "desfoque": 6}, {"t": 1, "opacidade": 1, "escala": 1, "desfoque": 0}]},
        "saida": SAIDA_DESFOCA,
    },
    "punch": {
        "nome": "Punch",
        "texto": {"fonte": "archivo-black", "tamanho": 78, "cor": "#FFFFFF", "destaque": "#FF375F", "caixa_alta": True,
                  "contorno": {"width": 5, "color": "#000000"}, "sombra": None, "enfase_escala": 1.45, "punch": 0.12, "tremor": 3},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "spring", "mola": "snappy", "origem": "50% 60%",
                    "de": {"escala": 0.4, "opacidade": 0, "rotacao": -6}, "para": {"escala": 1, "opacidade": 1, "rotacao": 0}},
        "saida": SAIDA_ENCOLHE,
    },
    "pilula": {
        "nome": "Pílula",
        "texto": {"fonte": "montserrat-800", "tamanho": 70, "cor": "#FFFFFF", "destaque": "#111111", "caixa_alta": False,
                  "contorno": None, "sombra": {"x": 0, "y": 3, "blur": 10, "color": "rgba(0,0,0,0.45)"}, "pilula": "#FFFFFF"},
        "layout": {"modo": "linha", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 260, "ease": "out_quint", "origem": "50% 50%", "aparece_com_a_tela": True,
                    "chaves": [{"t": 0, "opacidade": 0, "y": 14}, {"t": 1, "opacidade": 1, "y": 0}]},
        "saida": SAIDA_DESLIZA,
    },
    "blur": {
        "nome": "Blur",
        "texto": {"fonte": "montserrat-700", "tamanho": 76, "cor": "#FFFFFF", "destaque": "#64D2FF", "caixa_alta": False,
                  "contorno": None, "sombra": {"x": 0, "y": 3, "blur": 12, "color": "rgba(0,0,0,0.6)"}, "enfase_escala": 1.15},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 380, "ease": "out_expo", "origem": "50% 50%",
                    "chaves": [{"t": 0, "opacidade": 0, "escala": 1.25, "desfoque": 14}, {"t": 1, "opacidade": 1, "escala": 1, "desfoque": 0}]},
        "saida": SAIDA_DESFOCA,
    },
    "empilhado": {
        "nome": "Empilhado",
        "texto": {"fonte": "archivo-black", "tamanho": 96, "cor": "#FFFFFF", "destaque": "#FFD60A", "caixa_alta": True,
                  "contorno": {"width": 5, "color": "#000000"}, "sombra": None, "enfase_escala": 1.35, "emoji": True},
        "layout": {"modo": "palavra", "linhas": 3, "centro": True},
        "entrada": {"tipo": "spring", "mola": "bouncy", "origem": "50% 100%",
                    "de": {"y": 60, "opacidade": 0, "escala": 0.8}, "para": {"y": 0, "opacidade": 1, "escala": 1}},
        "saida": SAIDA_ENCOLHE,
    },
    "duas_cores": {
        "nome": "Duas cores",
        "texto": {"fonte": "montserrat-800", "tamanho": 80, "cor": "#FFFFFF", "destaque": "#32D74B", "caixa_alta": True,
                  "contorno": {"width": 4, "color": "#000000"}, "sombra": None, "cores_linhas": ["#FFFFFF", "#FFD60A"]},
        "layout": {"modo": "palavra", "linhas": 2},
        "entrada": {"tipo": "keyframes", "duracao_ms": 300, "ease": "overshoot", "origem": "50% 100%",
                    "chaves": [{"t": 0, "opacidade": 0, "x": -30}, {"t": 1, "opacidade": 1, "x": 0}]},
        "saida": SAIDA_DESLIZA,
    },
}
PRESETS.update(ESTILOS)

FONTES_CONHECIDAS = ("montserrat-800", "montserrat-700", "montserrat-600", "archivo-black")
PROPS = ("opacidade", "escala", "x", "y", "rotacao", "desfoque", "preenchimento", "brilho", "split")


def validar(p: dict) -> list[str]:
    """Erros que impedem usar o preset (lista vazia = ok). Avisos do After nao contam."""
    erros = []
    if not isinstance(p, dict):
        return ["o preset precisa ser um objeto JSON"]
    if not str(p.get("nome", "")).strip():
        erros.append("falta nome")
    tx, lay, en = p.get("texto"), p.get("layout"), p.get("entrada")
    if not isinstance(tx, dict) or not isinstance(tx.get("tamanho"), (int, float)):
        erros.append("texto.tamanho ausente")
    elif tx.get("fonte") not in FONTES_CONHECIDAS:
        erros.append(f"texto.fonte deve ser uma de {', '.join(FONTES_CONHECIDAS)}")
    if not isinstance(lay, dict) or lay.get("modo") not in ("palavra", "linha"):
        erros.append("layout.modo deve ser palavra ou linha")
    if not isinstance(en, dict) or en.get("tipo") not in ("keyframes", "spring"):
        erros.append("entrada.tipo deve ser keyframes ou spring")
    elif en["tipo"] == "keyframes":
        ch = en.get("chaves")
        if not isinstance(ch, list) or len(ch) < 2:
            erros.append("entrada.chaves precisa de pelo menos 2 keyframes")
        elif any(not isinstance(c, dict) or not isinstance(c.get("t"), (int, float)) or not 0 <= c["t"] <= 1 for c in ch):
            erros.append("cada keyframe precisa de t entre 0 e 1")
        elif any(k not in PROPS + ("t",) for c in ch for k in c):
            erros.append(f"propriedades aceitas nos keyframes: {', '.join(PROPS)}")
        ease = en.get("ease")
        if not ((isinstance(ease, str) and ease in EASE) or (isinstance(ease, list) and len(ease) == 4 and all(isinstance(x, (int, float)) for x in ease))):
            erros.append("entrada.ease deve ser o nome de uma curva ou [x1, y1, x2, y2]")
        if not (en.get("duracao_ms") == "palavra" or (isinstance(en.get("duracao_ms"), (int, float)) and 0 < en["duracao_ms"] <= 10000)):
            erros.append("entrada.duracao_ms entre 1 e 10000 (ou \"palavra\")")
    elif en.get("mola") not in MOLAS:
        erros.append(f"entrada.mola deve ser uma de {', '.join(MOLAS)}")
    sa = p.get("saida")
    if sa is not None:  # ausente = saida padrao (completar); presente precisa estar inteira
        if (not isinstance(sa, dict) or sa.get("gatilho") not in ("fim_da_tela", "proxima_palavra")
                or not isinstance(sa.get("duracao_ms"), (int, float)) or not 0 < sa["duracao_ms"] <= 5000
                or not ((isinstance(sa.get("ease"), str) and sa["ease"] in EASE)
                        or (isinstance(sa.get("ease"), list) and len(sa["ease"]) == 4 and all(isinstance(x, (int, float)) for x in sa["ease"])))
                or not isinstance(sa.get("de"), dict) or not isinstance(sa.get("para"), dict)
                or any(k not in PROPS for k in {**sa["de"], **sa["para"]})):
            erros.append("saida precisa de gatilho (fim_da_tela/proxima_palavra), duracao_ms, ease, de e para")
    return erros


def id_do_nome(nome: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode().lower()
    return "u-" + (re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:40] or "preset")


def completar(p: dict) -> dict:
    """Preenche o que o preset do After pode nao trazer (saida, origem, cores)."""
    p = json.loads(json.dumps(p))
    p["texto"].setdefault("cor", "#FFFFFF")
    p["texto"].setdefault("destaque", None)
    p["layout"].setdefault("linhas", 2)
    p["entrada"].setdefault("origem", "50% 50%")
    p.setdefault("saida", SAIDA_PADRAO)
    return p


def usuario() -> dict:
    out = {}
    for arq in sorted(PASTA_USUARIO.glob("*.json")):
        try:
            p = json.loads(arq.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            continue
        if not validar(p):
            out[arq.stem] = completar(p)
    return out


def todos() -> dict:
    return {**PRESETS, **usuario()}


def salvar(p: dict) -> str:
    erros = validar(p)
    if erros:
        raise ValueError("; ".join(erros))
    pid = id_do_nome(p["nome"])
    PASTA_USUARIO.mkdir(exist_ok=True)
    tmp = PASTA_USUARIO / f"{pid}.json.tmp"
    tmp.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(PASTA_USUARIO / f"{pid}.json")
    return pid


def apagar(pid: str) -> bool:
    if not re.fullmatch(r"u-[a-z0-9-]{1,40}", pid):
        return False
    arq = PASTA_USUARIO / f"{pid}.json"
    if arq.is_file():
        arq.unlink()
        return True
    return False
