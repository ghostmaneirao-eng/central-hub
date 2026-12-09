"""Testes sem GPU: so as partes do servidor que nao carregam o modelo.

Rodar: .venv\\Scripts\\python.exe -m unittest test_servidor
(o servidor precisa estar desligado: o modulo recusa uma segunda instancia).
"""
import os
import tempfile
import unittest

os.environ["AEW_LOGS"] = tempfile.mkdtemp(prefix="aew_teste_")  # antes do import: nao grava no server.log real

import whisperAPI as w  # noqa: E402


class Servidor(unittest.TestCase):
    def setUp(self):
        self.c = w.app.test_client()

    def test_aceita_cliente_local(self):
        self.assertEqual(self.c.get("/health", headers={"Host": "127.0.0.1:5000"}).status_code, 200)
        self.assertEqual(self.c.get("/health", headers={"Host": "localhost:5000", "Origin": "http://localhost:5000"}).status_code, 200)

    def test_recusa_host_e_origem_de_fora(self):
        for h in ({"Host": "mal.example"}, {"Origin": "https://mal.example"}, {"Origin": "null"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.c.get("/bridge/pending", headers=h).status_code, 403, h)

    def test_rota_de_legendas(self):
        h = {"Host": "127.0.0.1:5000", "X-AEW-Client": "teste"}
        self.assertEqual(len(self.c.get("/legendas/efeitos", headers=h).get_json()), 18)
        r = self.c.post("/legendas", headers=h, json={"effect": "pop", "words": [{"word": "oi", "start": 0, "end": 0.3}]})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["words"][0]["word"], "oi")
        self.assertEqual(self.c.post("/legendas", headers=h, json={"effect": "nada", "words": [{"word": "oi", "start": 0, "end": 1}]}).status_code, 400)
        self.assertEqual(self.c.post("/legendas", headers=h, json={"effect": "pop"}).status_code, 400)
        self.assertEqual(self.c.post("/presets", headers=h, json={"nome": "incompleto"}).status_code, 400)
        self.assertEqual(self.c.delete("/presets/pop", headers=h).status_code, 404)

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

    def em_revisao(self):
        jid = w.novo_job("transcribe", {"audio": "x"})
        w._fila.remove(jid)
        seg = {"start": 0, "end": 1, "text": "o cloud", "words": [{"word": "o", "start": 0, "end": 0.4}, {"word": "cloud", "start": 0.4, "end": 1}]}
        w.JOBS[jid].update(status="review", review_status="pending", result={"segments": [seg], "full_text": "o cloud"})
        return jid, seg

    def test_rascunho_da_revisao_nao_libera_o_job(self):
        jid, seg = self.em_revisao()
        h = {"X-AEW-Client": "teste"}
        self.assertEqual(self.c.put(f"/jobs/{jid}/review", json={"textos": ["o Claude"]}, headers=h).status_code, 200)
        self.assertEqual(self.c.put(f"/jobs/{jid}/review", json={"textos": []}, headers=h).status_code, 400)
        j = self.c.get(f"/jobs/{jid}").get_json()
        self.assertEqual((j["status"], j["rascunho"], j["result"]["segments"]), ("review", ["o Claude"], [seg]))
        self.assertNotIn("rascunho", self.c.get("/jobs").get_json()["jobs"][0])

    def test_aprovar_revisao_troca_o_texto(self):
        jid, seg = self.em_revisao()
        h = {"X-AEW-Client": "teste"}
        novo = seg | {"text": "o Claude", "words": [seg["words"][0], seg["words"][1] | {"word": "Claude"}]}
        self.assertEqual(self.c.post(f"/jobs/{jid}/review", json={"segments": [novo]}, headers=h).status_code, 200)
        j = self.c.get(f"/jobs/{jid}").get_json()
        self.assertEqual((j["status"], j["review_status"]), ("done", "approved"))
        self.assertEqual(j["result"]["full_text"], "o Claude")
        self.assertEqual(j["result"]["sentence_segments"][0]["text"], "o Claude")
        self.assertEqual(self.c.post(f"/jobs/{jid}/review", json={}, headers=h).status_code, 400)


if __name__ == "__main__":
    unittest.main()
