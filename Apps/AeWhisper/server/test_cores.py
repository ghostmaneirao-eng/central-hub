r"""Fase 6: cores automaticas. Rodar: .venv\Scripts\python.exe -m unittest test_cores"""
import os
import shutil
import subprocess
import tempfile
import unittest

from PIL import Image

from legendas import gerar_legendas
from legendas.cores import contraste, cores_do_video, escolher, hex_rgb, paleta
from legendas.layout import aplicar_cores

TEM_FFMPEG = bool(shutil.which("ffmpeg"))


def lisa(cor):
    return [Image.new("RGB", (20, 40), cor)]


class Escolha(unittest.TestCase):
    def test_fundo_claro_texto_escuro(self):
        r = escolher(*paleta(lisa((240, 240, 235))))
        self.assertEqual((r["texto"], r["contorno"]), ("#111111", "#FFFFFF"))

    def test_fundo_escuro_texto_branco(self):
        self.assertEqual(escolher(*paleta(lisa((20, 25, 30))))["texto"], "#FFFFFF")

    def test_destaque_foge_da_cor_do_video(self):
        r = escolher(*paleta(lisa((250, 210, 0))))  # video amarelo: destaque nao pode ser amarelo
        self.assertNotEqual(r["destaque"], "#FFD60A")
        r = escolher(*paleta(lisa((30, 160, 60))))  # video verde
        self.assertNotEqual(r["destaque"], "#32D74B")

    def test_contraste_wcag(self):
        self.assertAlmostEqual(contraste((255, 255, 255), (0, 0, 0)), 21, places=0)


class Aplicar(unittest.TestCase):
    def test_sobrepoe_e_protege_contorno(self):
        tx = {"cor": "#FFFFFF", "destaque": "#FFD700", "contorno": {"width": 4, "color": "#000000"}}
        claro = aplicar_cores(tx, {"texto": "#FFFFFF", "destaque": "#64D2FF", "contorno": "#000000"})
        self.assertEqual(claro["destaque"], "#64D2FF")
        escuro = aplicar_cores(tx, {"texto": "#111111", "contorno": "#FFFFFF"})
        self.assertEqual(escuro["contorno"]["color"], "#FFFFFF")
        self.assertEqual(tx["cor"], "#FFFFFF")  # o preset original nao muda
        self.assertEqual(aplicar_cores(tx, {"texto": "vermelho"})["cor"], "#FFFFFF")  # cor invalida ignorada

    def test_gerar_legendas_com_cores(self):
        t = {"words": [{"word": "oi", "start": 0, "end": 0.3, "emphasis": 1}]}
        w = gerar_legendas(t, "hormozi", cores={"texto": "#111111", "destaque": "#64D2FF", "contorno": "#FFFFFF"})["words"][0]
        self.assertEqual((w["color"], w["highlight_color"], w["outline"]["color"]), ("#111111", "#64D2FF", "#FFFFFF"))


@unittest.skipUnless(TEM_FFMPEG, "sem ffmpeg")
class DoVideo(unittest.TestCase):
    def test_video_claro(self):
        tmp_dir = tempfile.mkdtemp()
        try:
            v = os.path.join(tmp_dir, "c.mp4")
            subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=0xF0F0EB:s=360x640:r=10:d=2",
                            "-pix_fmt", "yuv420p", v], check=True)
            r = cores_do_video(v, 2)
            self.assertEqual(r["texto"], "#111111")
            self.assertGreater(contraste(hex_rgb(r["fundo"]), (17, 17, 17)), 10)
        finally:
            shutil.rmtree(tmp_dir)


if __name__ == "__main__":
    unittest.main()
