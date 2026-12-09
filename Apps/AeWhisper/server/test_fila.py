r"""Etapas 2-4 e 8: fila de legendas. Rodar: .venv\Scripts\python.exe -m unittest test_fila"""
import os
import shutil
import subprocess
import tempfile
import unittest

os.environ.setdefault("AEW_LOGS", tempfile.mkdtemp(prefix="aew_teste_"))
import whisperAPI as w  # noqa: E402

TEM = bool(shutil.which("ffmpeg"))
H = {"Host": "127.0.0.1:5000", "X-AEW-Client": "teste"}


def video(pasta, nome):
    p = os.path.join(pasta, nome)
    subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=360x640:r=10:d=2",
                    "-pix_fmt", "yuv420p", p], check=True)
    return p


@unittest.skipUnless(TEM, "sem ffmpeg")
class Fila(unittest.TestCase):
    def setUp(self):
        self.c = w.app.test_client()
        self.pasta = tempfile.mkdtemp()
        self.arq = w.ARQ_FILA
        w.ARQ_FILA = w.Path(self.pasta) / "fila.json"

    def tearDown(self):
        w.ARQ_FILA = self.arq
        shutil.rmtree(self.pasta, ignore_errors=True)
        for jid in [k for k, j in w.JOBS.items() if j.get("tipo") == "legenda"]:
            try:
                (w.THUMBS / f"{jid}.jpg").unlink()
            except OSError:
                pass
        with w._cv:
            for jid in [k for k, j in w.JOBS.items() if j.get("tipo") == "legenda"]:
                w.JOBS.pop(jid)
                if jid in w._fila:
                    w._fila.remove(jid)

    def _adicionar(self, *nomes):
        caminhos = [video(self.pasta, n) for n in nomes]
        r = self.c.post("/legendas/fila", headers=H, json={"paths": caminhos + ["C:/nao/existe.mp4"], "effect": "pop"})
        self.assertEqual(r.status_code, 200)
        return caminhos, r.get_json()

    def test_varios_de_uma_vez_e_duplicado(self):
        caminhos, d = self._adicionar("a.mp4", "b.mp4")
        self.assertEqual(len(d["criados"]), 2)
        self.assertEqual(len(d["recusados"]), 1)
        d2 = self.c.post("/legendas/fila", headers=H, json={"paths": caminhos[:1]}).get_json()
        self.assertEqual(d2["recusados"][0]["motivo"], "já está na fila")
        itens = self.c.get("/legendas/fila", headers=H).get_json()["itens"]
        self.assertEqual([i["nome"] for i in itens], ["a", "b"])
        self.assertEqual(itens[0]["status"], "queued")

    def test_thumb(self):
        _, d = self._adicionar("t.mp4")
        r = self.c.get(f"/legendas/video/{d['criados'][0]}/thumb", headers=H)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.mimetype, "image/jpeg")
        self.assertGreater(len(r.data), 100)
        r.close()

    def test_edicao_salva_e_persiste(self):
        _, d = self._adicionar("e.mp4")
        jid = d["criados"][0]
        self.assertEqual(self.c.put(f"/legendas/video/{jid}/edicao", headers=H, json={"effect": "neon"}).status_code, 400)  # ainda na fila
        w.JOBS[jid]["status"] = "done"
        w.JOBS[jid]["result"] = {"video": {"duration": 2}}
        r = self.c.put(f"/legendas/video/{jid}/edicao", headers=H,
                       json={"effect": "neon", "colors": None, "words": [{"word": "oi", "start": 0, "end": 0.3}]})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.c.put(f"/legendas/video/{jid}/edicao", headers=H, json={"words": [{"word": 1}]}).status_code, 400)
        ed = self.c.get(f"/legendas/video/{jid}/edicao", headers=H).get_json()
        self.assertEqual((ed["effect"], ed["colors"], ed["words"][0]["word"]), ("neon", None, "oi"))
        # reinicio do servidor: volta do arquivo
        w.JOBS.pop(jid)
        w.carregar_fila()
        self.assertEqual(w.JOBS[jid]["edicao"]["effect"], "neon")
        self.assertTrue(self.c.get("/legendas/fila", headers=H).get_json()["itens"][0]["editado"])

    def test_remover_e_repetir(self):
        caminhos, d = self._adicionar("r.mp4")
        jid = d["criados"][0]
        self.assertEqual(self.c.post(f"/legendas/video/{jid}/repetir", headers=H).status_code, 400)
        w.JOBS[jid]["status"] = "error"
        novo = self.c.post(f"/legendas/video/{jid}/repetir", headers=H).get_json()["job_id"]
        self.assertNotIn(jid, w.JOBS)
        self.assertEqual(self.c.delete(f"/legendas/video/{novo}", headers=H).status_code, 200)
        self.assertEqual(w.JOBS[novo]["status"], "cancelled")
        self.assertTrue(os.path.isfile(caminhos[0]))  # o video do usuario fica
        self.assertEqual(self.c.delete("/legendas/video/xx", headers=H).status_code, 404)

    def test_regressoes_da_etapa_20(self):
        caminhos, d = self._adicionar("z.mp4")
        jid = d["criados"][0]
        w.JOBS[jid]["status"] = "error"
        # repetir duas vezes seguidas: so um job novo
        r1 = self.c.post(f"/legendas/video/{jid}/repetir", headers=H)
        r2 = self.c.post(f"/legendas/video/{jid}/repetir", headers=H)
        self.assertEqual((r1.status_code, r2.status_code), (200, 400))
        novo = r1.get_json()["job_id"]
        w.JOBS[novo]["status"] = "done"
        w.JOBS[novo]["result"] = {"video": {"duration": 2, "width": 360, "height": 640, "fps": 10},
                                  "transcription": {"segments": [{"words": [{"word": "oi", "start": 0, "end": 0.3}]}]},
                                  "legendas": {"grande": True}}
        # emphasis texto -> 400 (antes 500)
        r = self.c.put(f"/legendas/video/{novo}/edicao", headers=H, json={"words": [{"word": "a", "start": 0, "end": 1, "emphasis": "x"}]})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.c.put(f"/legendas/video/{novo}/edicao", headers=H, json={"effect": "pop"}).status_code, 200)
        # o disco nao guarda o motion spec e ele volta remontado depois do reinicio
        salvo = w.json.loads(w.ARQ_FILA.read_text(encoding="utf-8"))
        self.assertNotIn("legendas", salvo[0]["result"])
        w.JOBS.pop(novo)
        w.carregar_fila()
        self.assertEqual(w.JOBS[novo]["result"]["legendas"]["words"][0]["word"], "oi")
        # item malformado no arquivo nao derruba a fila
        w.ARQ_FILA.write_text('[{"id": 1}, {"id": "x", "tipo": "legenda"}, "lixo"]', encoding="utf-8")
        w.carregar_fila()
        self.assertEqual(self.c.get("/legendas/fila", headers=H).status_code, 200)

    def test_despejo_nao_apaga_legenda_pronta(self):
        _, d = self._adicionar("k.mp4")
        jid = d["criados"][0]
        w.JOBS[jid]["status"] = "done"
        with w._cv:
            for _ in range(205):
                x = w.novo_job("transcribe", {"audio": "nada"})
                w._fila.remove(x)
                w.JOBS[x]["status"] = "done"
            w.novo_job("transcribe", {"audio": "nada"})
        self.assertIn(jid, w.JOBS)
        with w._cv:
            for k in [k for k, j in w.JOBS.items() if j.get("tipo") == "transcribe"]:
                w.JOBS.pop(k)
                if k in w._fila:
                    w._fila.remove(k)


if __name__ == "__main__":
    unittest.main()
