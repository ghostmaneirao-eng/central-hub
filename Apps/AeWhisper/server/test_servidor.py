"""Testes sem GPU: so as partes do servidor que nao carregam o modelo.

Rodar: .venv\\Scripts\\python.exe -m unittest test_servidor
(o servidor precisa estar desligado: o modulo recusa uma segunda instancia).
"""
import unittest

import whisperAPI as w


class Servidor(unittest.TestCase):
    def setUp(self):
        self.c = w.app.test_client()

    def test_aceita_cliente_local(self):
        self.assertEqual(self.c.get("/health", headers={"Host": "127.0.0.1:5000"}).status_code, 200)
        self.assertEqual(self.c.get("/health", headers={"Host": "localhost:5000", "Origin": "http://localhost:5000"}).status_code, 200)

    def test_recusa_host_e_origem_de_fora(self):
        for h in ({"Host": "mal.example"}, {"Origin": "https://mal.example"}, {"Origin": "null"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.c.get("/bridge/pending", headers=h).status_code, 403, h)

    def test_frases_mantem_segmento_sem_palavras(self):
        segs = [{"start": 1, "end": 2, "text": "editado", "words": []}]
        self.assertEqual(w.frases(segs), [{"start": 1, "end": 2, "text": "editado", "words": []}])

    def test_lote_menor_quando_falta_vram(self):
        usados = []

        class Modelo:
            def transcribe(self, audio, batch_size, language):
                usados.append(batch_size)
                if batch_size > 1:
                    raise RuntimeError("CUDA failed with error out of memory")
                return {"segments": []}

        antes, w._modelo = w._modelo, Modelo()
        try:
            self.assertEqual(w.transcrever_gpu(None, "pt"), {"segments": []})
        finally:
            w._modelo = antes
        self.assertEqual(usados[-1], 1)
        self.assertEqual(usados, sorted(usados, reverse=True))

    def test_erro_do_ffmpeg_aparece(self):
        with self.assertRaisesRegex(RuntimeError, "ffmpeg"):
            w.para_wav("arquivo_que_nao_existe.mp3")

    def test_cancelar_job_na_fila(self):
        jid = w.novo_job("realign", {"audio": "x", "segmentos": [], "lingua": None})
        self.c.delete(f"/jobs/{jid}", headers={"X-AEW-Client": "teste"})
        self.assertEqual(w.JOBS[jid]["status"], "cancelled")


if __name__ == "__main__":
    unittest.main()
