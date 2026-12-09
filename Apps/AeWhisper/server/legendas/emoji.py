"""Emoji por palavra-chave (etapa 12 do sistema de 20 etapas, 2026-12-09).

Só palavras de sentido claro; na dúvida, nenhum emoji (emoji errado atrapalha mais que ajuda).
Compara sem acento e sem pontuação, pelo radical (dinheir -> dinheiro, dinheiros).
"""
from __future__ import annotations

import re
import unicodedata

RADICAIS = {
    "dinheir": "💰", "grana": "💰", "lucr": "📈", "vend": "💸", "real": None, "reais": "💵",
    "fogo": "🔥", "incrive": "🤯", "absurd": "🤯", "segred": "🤫", "dica": "💡", "ideia": "💡",
    "amor": "❤️", "coraca": "❤️", "risada": "😂", "engracad": "😂", "medo": "😱", "assust": "😱",
    "tempo": "⏳", "hora": "⏰", "rapid": "⚡", "rapidament": "⚡", "energia": "⚡",
    "trabalh": "💼", "empresa": "🏢", "client": "🤝", "parceri": "🤝", "ganh": "🏆", "venc": "🏆", "campea": "🏆",
    "erro": "❌", "errad": "❌", "cert": "✅", "funcion": "✅", "problema": "⚠️", "cuidado": "⚠️", "atenca": "⚠️",
    "celular": "📱", "video": "🎬", "filme": "🎬", "musica": "🎵", "foto": "📸", "camera": "📸",
    "comida": "🍔", "cafe": "☕", "agua": "💧", "viage": "✈️", "mundo": "🌎", "casa": "🏠",
    "olho": "👀", "olha": "👀", "vej": "👀", "pens": "🤔", "cerebr": "🧠", "inteligent": "🧠", "estud": "📚", "livro": "📚", "livros": "📚",
    "crescim": "📈", "cresc": "📈", "subi": "📈", "caiu": "📉", "queda": "📉", "foguet": "🚀", "lancament": "🚀",
    "festa": "🎉", "parabens": "🎉", "objetiv": "🎯", "meta": "🎯", "foco": "🎯",
}
CURTAS = {"real", "meta", "casa", "livro", "livros", "hora", "foco", "olho", "olha"}  # so como palavra inteira (ou plural com s)  # radicais que só valem como palavra inteira (evita "realmente" -> 💵)


def _normal(p: str) -> str:
    p = unicodedata.normalize("NFD", p.lower())
    p = "".join(c for c in p if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", p)


def emoji_para(palavra: str) -> str | None:
    n = _normal(palavra)
    if len(n) < 3:
        return None
    melhor = None
    for raiz, e in RADICAIS.items():
        if e is None:
            continue
        # o radical cobre so as terminacoes (dinheir-o, vend-as); "casamento" nao vira "casa"
        if (n in (raiz, raiz + "s")) if raiz in CURTAS else (n.startswith(raiz) and len(n) - len(raiz) <= 3):
            if melhor is None or len(raiz) > len(melhor[0]):
                melhor = (raiz, e)
    return melhor[1] if melhor else None
