r"""Fase 3 do Transcritor: video -> legenda (sem GPU; a transcricao e simulada).

Rodar: .venv\Scripts\python.exe -m unittest test_video
Precisa de ffmpeg/ffprobe no PATH (gera videos curtinhos de teste).
"""
import os
import shutil
import subprocess
import tempfile
import unittest

os.environ.setdefault("AEW_LOGS", tempfile.mkdtemp(prefix="aew_teste_"))

import whisperAPI as w  # noqa: E402

TEM_FFMPEG = bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))
PASTA = tempfile.mkdtemp(prefix="aew_video_")


def video(nome, largura, altura, fps=30, girar=None):
    caminho = os.path.join(PASTA, nome)
    cmd = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s={largura}x{altura}:r={fps}:d=1",
           "-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"]
    if girar is not None:
        cmd += ["-metadata:s:v:0", f"rotate={girar}"]
    subprocess.run(cmd + [caminho], check=True, capture_output=True)
    if girar is not None and w.medir_video(caminho)["width"] == largura:
        # ffmpeg novo grava rotacao como display matrix; marca pelo -display_rotation
        cmd2 = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-display_rotation", str(girar), "-i", caminho, "-c", "copy",
                caminho + ".mp4"]
        subprocess.run(cmd2, check=True, capture_output=True)
        os.replace(caminho + ".mp4", caminho)
    return caminho


TRANSCRICAO = {"segments": [{"start": 0, "end": 2, "text": "olá pessoal tudo bem",
                             "words": [{"word": "olá", "start": 0.0, "end": 0.3, "emphasis": 0},
                                       {"word": "pessoal", "start": 0.35, "end": 0.8, "emphasis": 0.9},
                                       {"word": "tudo", "start": 0.9, "end": 1.1},
                                       {"word": "bem", "start": 1.15, "end": 1.4},
                                       {"word": "sem-tempo"}]}]}


@unittest.skipUnless(TEM_FFMPEG, "sem ffmpeg")
class Video(unittest.TestCase):
    def setUp(self):
        self.original = w.transcrever
        w.transcrever = lambda caminho, nivel, lingua, glossario, etapa=None: TRANSCRICAO

    def tearDown(self):
        w.transcrever = self.original

    def test_medir_video_vertical(self):
        m = w.medir_video(video("v.mp4", 1080, 1920, fps=30))
        self.assertEqual((m["width"], m["height"], round(m["fps"])), (1080, 1920, 30))
        self.assertAlmostEqual(m["duration"], 1, delta=0.2)

    def test_celular_gravado_de_lado_vira_vertical(self):
        m = w.medir_video(video("g.mp4", 1920, 1080, girar=90))
        self.assertEqual((m["width"], m["height"]), (1080, 1920))

    def test_legendar_video(self):
        job = {"audio": video("l.mp4", 720, 1280, fps=25), "efeito": "pop", "rosto": None}
        r = w.legendar_video(job, lambda nome: None)
        self.assertEqual(r["video"]["height"], 1280)
        palavras = r["legendas"]["words"]
        self.assertEqual([p["word"] for p in palavras], ["olá", "pessoal", "tudo", "bem"])  # sem tempo fica fora
        self.assertTrue(palavras[1]["emphasized"])
        self.assertLess(palavras[0]["font_size"], 80)  # 720x1280 escala as medidas
        self.assertEqual(r["legendas"]["video"]["fps"], 25)
        self.assertFalse(r["legendas"]["layout_check"]["safe_area_violation"])

    def test_video_horizontal_avisa(self):
        r = w.legendar_video({"audio": video("h.mp4", 1280, 720), "efeito": "pop", "rosto": None}, lambda nome: None)
        self.assertTrue(any("vertical" in a for a in r["legendas"]["layout_check"]["warnings"]))

    def test_video_do_usuario_nao_e_apagado(self):
        v = video("u.mp4", 1080, 1920)
        w.apagar_temporario({"audio": v, "manter_origem": True})
        self.assertTrue(os.path.isfile(v))
        w.apagar_temporario({"audio": v})
        self.assertFalse(os.path.isfile(v))


class Rota(unittest.TestCase):
    def setUp(self):
        self.c = w.app.test_client()
        self.h = {"Host": "127.0.0.1:5000", "X-AEW-Client": "teste"}

    def test_recusas(self):
        r = self.c.post("/legendas/video", headers=self.h, json={"effect": "nada", "path": "x.mp4"})
        self.assertEqual(r.status_code, 400)
        r = self.c.post("/legendas/video", headers=self.h, json={"effect": "pop", "path": os.path.abspath(__file__)})
        self.assertEqual(r.status_code, 400)  # nao e video
        r = self.c.post("/legendas/video", headers=self.h, json={"effect": "pop", "path": "C:/nao/existe.mp4"})
        self.assertEqual(r.status_code, 400)
        r = self.c.post("/legendas/video", headers=self.h, json={"effect": "pop", "face": "a,b", "path": "x.mp4"})
        self.assertEqual(r.status_code, 400)

    @unittest.skipUnless(TEM_FFMPEG, "sem ffmpeg")
    def test_aceita_caminho_e_cria_job(self):
        v = video("r.mp4", 1080, 1920)
        r = self.c.post("/legendas/video", headers=self.h, json={"effect": "karaoke", "path": v, "face": [0, 600]})
        self.assertEqual(r.status_code, 200)
        jid = r.get_json()["job_id"]
        with w._cv:
            job = w.JOBS[jid]
            w._fila.remove(jid)  # o trabalhador real nao pega (sem modelo neste teste)
        self.assertEqual((job["tipo"], job["efeito"], job["rosto"], job["manter_origem"]), ("legenda", "karaoke", (0.0, 600.0), True))
        r = self.c.get(f"/legendas/video/{jid}/arquivo", headers={**self.h, "Range": "bytes=0-99"})
        self.assertEqual(r.status_code, 206)
        self.assertEqual(len(r.data), 100)
        r.close()
        self.assertEqual(self.c.get("/legendas/video/naoexiste/arquivo", headers=self.h).status_code, 404)


if __name__ == "__main__":
    unittest.main()
