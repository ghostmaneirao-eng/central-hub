"""Legendas animadas 9:16 (fase 1 do Transcritor, 2026-12-08).

- presets.py: os 10 efeitos de fabrica (layout + movimento).
- movimento.py: molas e keyframes -> motion spec por palavra/letra.
- layout.py: area segura, rosto, tamanho de fonte, posicao -> uma entrada por palavra + layout_check.

Tudo deterministico (sem IA): mesma entrada, mesma saida. Ver Tarefa_Legendador_de_Videos no cofre.
"""
from .layout import gerar_legendas  # noqa: F401
from .presets import PRESETS  # noqa: F401
