r"""Etapa 19: estilos novos (etapas 9-14). Rodar: .venv\Scripts\python.exe -m unittest test_estilos"""
import unittest

from legendas import gerar_legendas
from legendas.emoji import emoji_para
from legendas.layout import _larg_palavra
from legendas.presets import ESTILOS, PRESETS, validar

TEXTO = "hoje eu vou te mostrar como ganhar dinheiro rápido com uma ideia incrível"


def frase(enfase=("dinheiro", "incrível")):
    return {"words": [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35, "emphasis": 0.9 if w in enfase else 0}
                      for i, w in enumerate(TEXTO.split())]}


class Estilos(unittest.TestCase):
    def test_todos_dentro_da_area_segura_e_fora_do_rosto(self):
        for e in ESTILOS:
            for largura, altura in ((1080, 1920), (720, 1280)):
                c = gerar_legendas(frase(), e, largura_video=largura, altura_video=altura)["layout_check"]
                self.assertFalse(c["safe_area_violation"], (e, largura))
                self.assertFalse(c["face_overlap"], (e, largura))

    def test_estilos_de_fabrica_passam_na_validacao_de_preset(self):
        for e, p in ESTILOS.items():
            self.assertEqual(validar({**p, "id": e}), [], e)

    def test_enfase_maior_e_na_mesma_linha_centrada(self):
        ws = gerar_legendas(frase(), "punch")["words"]
        d = next(w for w in ws if w["word"] == "DINHEIRO")
        vizinhas = [w for w in ws if w["screen"] == d["screen"] and abs(w["y"] - d["y"]) < 1 and w is not d]
        self.assertTrue(vizinhas)
        self.assertGreater(d["font_size"], vizinhas[0]["font_size"] * 1.3)
        self.assertGreater(d["shake_px"], 0)
        self.assertGreater(d["punch"], 0)
        self.assertEqual(vizinhas[0]["punch"], 0)
        linha = sorted([d] + vizinhas, key=lambda w: w["x"])
        esq = linha[0]["x"] - linha[0]["width"] / 2
        dir_ = linha[-1]["x"] + linha[-1]["width"] / 2
        self.assertAlmostEqual((esq + dir_) / 2, 540, delta=30)  # linha centrada mesmo com palavra maior

    def test_espacamento_entra_na_largura(self):
        tx = {**PRESETS["cinema"]["texto"]}
        sem = _larg_palavra("TESTE", {**tx, "espaco_letras": 0}, 54)
        com = _larg_palavra("TESTE", tx, 54)
        self.assertAlmostEqual(com - sem, 9 * 4, delta=0.5)

    def test_campos_dos_efeitos(self):
        m = gerar_legendas(frase(), "minimal")["words"]
        self.assertTrue(all(w["word"] == w["word"].lower() and w["inactive_opacity"] == 0.42 for w in m))
        self.assertTrue(all(w["appear"] == "screen" for w in m))
        self.assertTrue(gerar_legendas(frase(), "mascara")["words"][0]["mask"])
        self.assertEqual(gerar_legendas(frase(), "pilula")["words"][0]["pill"], "#FFFFFF")
        cores = {w["color"] for w in gerar_legendas(frase(), "duas_cores")["words"]}
        self.assertEqual(cores, {"#FFFFFF", "#FFD60A"})
        emp = gerar_legendas(frase(), "empilhado")["words"]
        self.assertEqual(next(w for w in emp if w["word"] == "DINHEIRO")["emoji"], "💰")
        self.assertIsNone(gerar_legendas(frase(), "pop")["words"][0]["emoji"])

    def test_saida_desfoca_vira_blur(self):
        k = gerar_legendas(frase(), "blur")["words"][0]["animation"]["exit"]["keyframes"]
        self.assertEqual(k[-1]["blur"], 10)

    def test_emoji_sem_falso_positivo(self):
        for p in ("realmente", "casamento", "metade", "vendaval", "horario", "eu", "a"):
            self.assertIsNone(emoji_para(p), p)
        for p, e in (("Dinheiro!", "💰"), ("ideias", "💡"), ("rápido", "⚡")):
            self.assertEqual(emoji_para(p), e)


if __name__ == "__main__":
    unittest.main()
