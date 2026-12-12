r"""Exportar: recorte por formato, lista do concat e legenda em arquivo (sem ffmpeg).

Rodar: .venv\Scripts\python.exe -m unittest test_exportar
"""
import base64
import tempfile
import unittest
from pathlib import Path

import exportar as X

PNG = base64.b64encode(X.PNG_VAZIO).decode()


class Recorte(unittest.TestCase):
    def test_formatos(self):
        self.assertEqual(X.recorte(1920, 1080, "1:1"), {"w": 1080, "h": 1080, "x": 420, "y": 0})
        self.assertEqual(X.recorte(1920, 1080, "9:16"), {"w": 606, "h": 1080, "x": 656, "y": 0})
        self.assertEqual(X.recorte(1080, 1920, "16:9"), {"w": 1080, "h": 606, "x": 0, "y": 656})
        self.assertEqual(X.recorte(1081, 1921, "original"), {"w": 1080, "h": 1920, "x": 0, "y": 0})
        with self.assertRaises(ValueError):
            X.recorte(10, 10, "2:1")


class Quadros(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        video = self.tmp / "v.mp4"
        video.write_bytes(b"x")
        self.e = X.Exportacao("j", str(video), {"width": 1080, "height": 1920, "fps": 10, "duration": 0.5}, "original", self.tmp, self.tmp)

    def test_iguais_e_vazios_viram_duracao(self):
        self.e.receber([{"i": 0, "vazio": True}, {"i": 1, "vazio": True}, {"i": 2, "png": PNG}, {"i": 3, "igual": True}, {"i": 4, "vazio": True}])
        self.assertEqual(self.e.trechos, [["vazio.png", 2], ["q000002.png", 2], ["vazio.png", 1]])
        lista = self.e.lista_concat()
        self.assertIn("duration 0.200000", lista)
        self.assertTrue(lista.rstrip().endswith("file 'vazio.png'"))
        self.assertEqual(self.e.quadros, 5)

    def test_fora_de_ordem_e_png_invalido(self):
        with self.assertRaises(ValueError):
            self.e.receber([{"i": 1, "vazio": True}])
        with self.assertRaises(ValueError):
            self.e.receber([{"i": 0, "png": base64.b64encode(b"nao e png").decode()}])

    def test_saida_ao_lado_sem_sobrescrever(self):
        self.assertEqual(self.e.saida.name, "v - legendado.mp4")
        self.e.saida.write_bytes(b"")
        self.assertEqual(X.destino_livre(self.e.video, "1:1", self.tmp).name, "v - legendado 1x1.mp4")
        self.assertEqual(X.destino_livre(self.e.video, "original", self.tmp).name, "v - legendado (2).mp4")


class Texto(unittest.TestCase):
    W = [
        {"word": "olá", "start": 0.0, "end": 0.4, "screen": 0, "screen_start": 0.0, "screen_end": 1.0, "x": 300, "y": 900},
        {"word": "mundo", "start": 0.4, "end": 0.9, "screen": 0, "screen_start": 0.0, "screen_end": 1.0, "x": 700, "y": 900},
        {"word": "tudo", "start": 1.0, "end": 1.5, "screen": 1, "screen_start": 1.0, "screen_end": 3661.25, "x": 540, "y": 1000},
    ]

    def test_srt(self):
        srt = X.legenda_em_texto(self.W, "srt")
        self.assertIn("1\n00:00:00,000 --> 00:00:01,000\nolá mundo\n", srt)
        self.assertIn("01:01:01,250", srt)

    def test_vtt_e_ass(self):
        self.assertTrue(X.legenda_em_texto(self.W, "vtt").startswith("WEBVTT"))
        ass = X.legenda_em_texto(self.W, "ass", 1080, 1080)
        self.assertIn("PlayResY: 1080", ass)
        self.assertIn("Dialogue: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,olá mundo", ass)
        with self.assertRaises(ValueError):
            X.legenda_em_texto(self.W, "doc")


if __name__ == "__main__":
    unittest.main()
