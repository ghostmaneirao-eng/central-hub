r"""Testes do motor de legendas 9:16 (sem GPU, sem servidor).

Rodar: .venv\Scripts\python.exe -m unittest test_legendas
"""
import unittest

from legendas import PRESETS, gerar_legendas
from legendas import layout as L
from legendas.movimento import simular_mola, zeta


def frase(texto, passo=0.4, enfase=()):
    return {"words": [{"word": w, "start": i * passo, "end": i * passo + passo * 0.9, "emphasis": 0.8 if w in enfase else 0}
                      for i, w in enumerate(texto.split())]}


TEXTO = "olá pessoal hoje vou te mostrar uma coisa incrível que mudou tudo."


class Layout(unittest.TestCase):
    def test_todos_os_efeitos_dentro_da_area_segura(self):
        for e in PRESETS:
            r = gerar_legendas(frase(TEXTO), e)
            c = r["layout_check"]
            self.assertFalse(c["safe_area_violation"], e)
            self.assertFalse(c["face_overlap"], e)
            self.assertGreaterEqual(c["min_font_used"], L.FONTE_MIN, e)
            self.assertLessEqual(c["max_font_used"], L.FONTE_MAX, e)
            for w in r["words"]:
                self.assertGreaterEqual(w["y"] - w["font_size"] / 2, 750 - 1, (e, w["word"]))  # rosto padrao ate 700 + 50
                self.assertLessEqual(w["y"] + w["font_size"] / 2, 1570, (e, w["word"]))
                self.assertGreaterEqual(w["x"] - w["width"] / 2, L.MARGEM - 1, (e, w["word"]))
                self.assertLessEqual(w["x"] + w["width"] / 2, 1080 - L.MARGEM + 1, (e, w["word"]))

    def test_palavras_por_linha(self):
        for e, maximo in (("pop", 3), ("hormozi", 5)):
            r = gerar_legendas(frase(TEXTO), e)
            linhas = {}
            for w in r["words"]:
                linhas.setdefault((w["screen"], w["y"]), []).append(w)
            self.assertTrue(all(len(v) <= maximo for v in linhas.values()), e)

    def test_supersize_uma_palavra_por_tela_no_centro(self):
        r = gerar_legendas(frase(TEXTO), "supersize")
        self.assertEqual(len({w["screen"] for w in r["words"]}), len(r["words"]))
        centro = (750 + 1570) / 2
        for w in r["words"]:
            self.assertAlmostEqual(w["y"], centro, delta=2)

    def test_palavra_longa_reduz_a_fonte(self):
        r = gerar_legendas(frase("inconstitucionalissimamente"), "supersize")
        w = r["words"][0]
        self.assertLess(w["font_size"], 140)
        self.assertLessEqual(w["width"], 1080 - 2 * L.MARGEM - 2 * L.FOLGA_EFEITO + 1)

    def test_rosto_informado_empurra_a_legenda(self):
        r = gerar_legendas(frase("bom dia a todos"), "pop", rosto=(0, 1000))
        self.assertTrue(all(w["y"] - w["font_size"] / 2 >= 1050 - 1 for w in r["words"]))
        self.assertFalse(r["layout_check"]["face_overlap"])

    def test_pausa_longa_e_ponto_quebram_a_tela(self):
        t = {"words": [{"word": "oi.", "start": 0, "end": 0.2}, {"word": "tudo", "start": 0.3, "end": 0.5},
                       {"word": "bem", "start": 2.0, "end": 2.3}]}
        telas = [w["screen"] for w in gerar_legendas(t, "pop")["words"]]
        self.assertEqual(telas, [0, 1, 2])

    def test_destaque_pela_enfase(self):
        r = gerar_legendas(frase("isso muda tudo", enfase=("muda",)), "hormozi")
        self.assertEqual([w["emphasized"] for w in r["words"]], [False, True, False])

    def test_escala_para_outra_resolucao(self):
        a = gerar_legendas(frase("bom dia"), "pop")["words"][0]
        b = gerar_legendas(frase("bom dia"), "pop", largura_video=720, altura_video=1280)["words"][0]
        self.assertAlmostEqual(b["font_size"], a["font_size"] * 1280 / 1920, delta=1)
        self.assertAlmostEqual(b["y"], a["y"] * 1280 / 1920, delta=1)

    def test_horizontal_e_quadrado_nao_esticam_e_ficam_na_base(self):
        for lw, la in ((1920, 1080), (1080, 1080)):
            for e in PRESETS:
                r = gerar_legendas(frase(TEXTO), e, largura_video=lw, altura_video=la)
                self.assertFalse(r["layout_check"]["safe_area_violation"], (lw, la, e))
                por_tela = {}
                for w in r["words"]:
                    self.assertLessEqual(w["y"] + w["font_size"] / 2, la * (1 - L.BASE_FORA) + 1, (lw, la, e))
                    por_tela.setdefault((w["screen"], round(w["y"])), []).append(w)
                for linha in por_tela.values():  # palavras vizinhas sem vao: escala igual nos dois eixos
                    linha.sort(key=lambda w: w["x"])
                    for a, b in zip(linha, linha[1:]):
                        vao = (b["x"] - b["width"] / 2) - (a["x"] + a["width"] / 2)
                        self.assertLess(vao, a["font_size"] * 1.2, (lw, la, e, a["word"], b["word"]))
            if "pop" in PRESETS and not PRESETS["pop"]["layout"].get("centro"):
                r = gerar_legendas(frase(TEXTO), "pop", largura_video=lw, altura_video=la)
                self.assertGreater(min(w["y"] for w in r["words"]), la * 0.6, (lw, la))  # embaixo, longe do rosto
                self.assertGreater(r["words"][0]["font_size"] / la, 0.045, (lw, la))  # legivel no feed

    def test_vertical_continua_igual(self):
        a = gerar_legendas(frase(TEXTO), "pop")
        b = gerar_legendas(frase(TEXTO), "pop", largura_video=1080, altura_video=1920)
        self.assertEqual(a["words"], b["words"])

    def test_efeito_desconhecido(self):
        with self.assertRaises(ValueError):
            gerar_legendas(frase("oi"), "nada")


class Movimento(unittest.TestCase):
    def test_zeta(self):
        self.assertLess(zeta(120, 8, 1), 1)   # bouncy oscila
        self.assertAlmostEqual(zeta(320, 36, 1), 1.006, places=2)  # critical chega sem passar
        self.assertAlmostEqual(zeta(200, 16.97, 1), 0.6, places=2)  # bounce da especificacao

    def test_mola_oscila_ou_nao_conforme_zeta(self):
        bouncy, _ = simular_mola(120, 8, 1)
        critica, _ = simular_mola(320, 36, 1)
        self.assertGreater(max(bouncy), 1.05)
        self.assertLessEqual(max(critica), 1.001)
        self.assertEqual(bouncy[-1], 1.0)

    def test_spec_de_mola_tem_keyframes_por_quadro(self):
        w = gerar_legendas(frase("oi"), "bounce", fps=30)["words"][0]["animation"]
        self.assertEqual(w["type"], "spring")
        self.assertIn("stiffness", w["spring"])
        self.assertEqual(len(w["keyframes"]) - 1, round(w["duration_ms"] / 1000 * 30))

    def test_typewriter_por_letra(self):
        a = gerar_legendas(frase("palavra"), "typewriter")["words"][0]["animation"]
        self.assertTrue(a["per_letter"])
        self.assertEqual(a["stagger_ms"], 50)
        self.assertGreaterEqual(a["duration_ms"], 50 * len("palavra"))

    def test_karaoke_e_scale_up_duram_a_fala(self):
        for e in ("karaoke", "scale_up"):
            w = gerar_legendas({"words": [{"word": "longa", "start": 1.0, "end": 1.8}]}, e)["words"][0]
            self.assertEqual(w["animation"]["duration_ms"], 800, e)

    def test_saida(self):
        r = gerar_legendas(frase("um dois tres"), "supersize")["words"]
        self.assertEqual(r[0]["animation"]["exit"]["trigger"], "on_next_word")
        self.assertEqual(r[0]["animation"]["exit"]["at"], r[1]["start"])
        p = gerar_legendas(frase("um dois tres"), "pop")["words"]
        self.assertEqual(p[0]["animation"]["exit"]["trigger"], "after_ms")
        self.assertEqual(p[0]["animation"]["exit"]["at"], p[0]["screen_end"])

    def test_kinetic_alterna_rotacao(self):
        r = gerar_legendas(frase("um dois tres"), "kinetic")["words"]
        self.assertIn("rotate(3deg)", r[0]["animation"]["keyframes"][0]["transform"])
        self.assertIn("rotate(-3deg)", r[1]["animation"]["keyframes"][0]["transform"])

    def test_neon_tem_laco(self):
        a = gerar_legendas(frase("oi"), "neon")["words"][0]["animation"]
        self.assertEqual(a["loop"]["duration_ms"], 2000)


# Preset no formato que o "Exportar preset de legenda.jsx" grava (keyframes de escala/posicao/desfoque).
DO_AFTER = {
    "formato": "Preset de legenda v1", "nome": "Meu Pulo Ágil", "origem": "After Effects 25.0",
    "texto": {"fonte": "montserrat-800", "fonte_after": "Montserrat-ExtraBold", "tamanho": 90, "cor": "#FFFFFF", "destaque": None,
              "caixa_alta": True, "contorno": {"width": 6, "color": "#000000"}, "sombra": None},
    "layout": {"modo": "palavra", "linhas": 2},
    "entrada": {"tipo": "keyframes", "duracao_ms": 320, "ease": [0.33, 0, 0.0, 1.4], "origem": "50% 50%",
                "chaves": [{"t": 0, "escala": 0.4, "y": 60, "desfoque": 12, "opacidade": 0},
                           {"t": 0.6, "escala": 1.1, "y": -6, "desfoque": 0, "opacidade": 1},
                           {"t": 1, "escala": 1, "y": 0, "opacidade": 1}]},
    "saida": {"gatilho": "fim_da_tela", "duracao_ms": 150, "ease": [0.32, 0, 0.67, 0],
              "de": {"escala": 1, "y": 0, "opacidade": 1}, "para": {"escala": 0.9, "y": -10, "opacidade": 0}},
    "avisos": ["Varios canais animados"],
}


class PresetsDoUsuario(unittest.TestCase):
    def setUp(self):
        import tempfile
        from pathlib import Path
        from legendas import presets as P
        self.P = P
        self.antiga = P.PASTA_USUARIO
        P.PASTA_USUARIO = Path(tempfile.mkdtemp(prefix="presets_"))

    def tearDown(self):
        self.P.PASTA_USUARIO = self.antiga

    def test_preset_do_after_salva_e_gera_legenda(self):
        pid = self.P.salvar(DO_AFTER)
        self.assertEqual(pid, "u-meu-pulo-agil")
        self.assertIn(pid, self.P.todos())
        r = gerar_legendas(frase("bom dia pessoal"), pid)
        a = r["words"][0]["animation"]
        self.assertEqual(a["easing"], "cubic-bezier(0.33, 0, 0, 1.4)")
        self.assertEqual(a["keyframes"][0]["blur"], 12)
        self.assertIn("translateY(60px)", a["keyframes"][0]["transform"])
        self.assertEqual(r["words"][0]["word"], "BOM")
        self.assertFalse(r["layout_check"]["safe_area_violation"])

    def test_validacao(self):
        ruim = dict(DO_AFTER, texto=dict(DO_AFTER["texto"], fonte="Comic Sans"))
        self.assertTrue(any("fonte" in e for e in self.P.validar(ruim)))
        sem_chaves = dict(DO_AFTER, entrada=dict(DO_AFTER["entrada"], chaves=[{"t": 0}]))
        self.assertTrue(self.P.validar(sem_chaves))
        prop_estranha = dict(DO_AFTER, entrada=dict(DO_AFTER["entrada"], chaves=[{"t": 0, "cor": 1}, {"t": 1}]))
        self.assertTrue(self.P.validar(prop_estranha))
        with self.assertRaises(ValueError):
            self.P.salvar({"nome": "x"})

    def test_apagar_so_preset_do_usuario(self):
        pid = self.P.salvar(DO_AFTER)
        self.assertFalse(self.P.apagar("pop"))
        self.assertFalse(self.P.apagar("../../whisperAPI"))
        self.assertTrue(self.P.apagar(pid))
        self.assertNotIn(pid, self.P.todos())


if __name__ == "__main__":
    unittest.main()
