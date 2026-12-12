"""Rodar: python -m unittest test_baixador (nao baixa nada)."""
import os
import subprocess
import sys
import tempfile
import unittest

os.environ["BAIXADOR_SEM_JANELA"] = "1"  # sem biblioteca, falha no terminal em vez de abrir janela

import baixador as b  # noqa: E402


class Baixador(unittest.TestCase):
    def test_limpa_so_pasta_de_processo_morto(self):
        morto = subprocess.Popen([sys.executable, "-c", "pass"])
        morto.wait()
        with tempfile.TemporaryDirectory() as d:
            orfa = os.path.join(d, f".trabalho_{morto.pid}_x")
            viva = os.path.join(d, f".trabalho_{os.getpid()}_x")
            antiga_sem_pid = os.path.join(d, ".trabalho_abc")
            for p in (orfa, viva, antiga_sem_pid):
                os.mkdir(p)
            b.limpar_trabalhos(d)
            self.assertFalse(os.path.exists(orfa))
            self.assertTrue(os.path.exists(viva))
            self.assertTrue(os.path.exists(antiga_sem_pid))  # recente: pode ser de uma versao antiga em uso

    def test_gravacao_atomica_e_copia_do_corrompido(self):
        with tempfile.TemporaryDirectory() as d:
            antes, b.CONFIG_PATH = b.CONFIG_PATH, os.path.join(d, "c.json")
            try:
                b.save_config({"parallel": 3})
                self.assertEqual(b.load_config()["parallel"], 3)
                self.assertEqual(os.listdir(d), ["c.json"])
                with open(b.CONFIG_PATH, "w", encoding="utf-8") as f:
                    f.write("{quebrado")
                b.load_config()
                with open(b.CONFIG_PATH + ".bak", encoding="utf-8") as f:
                    self.assertEqual(f.read(), "{quebrado")
            finally:
                b.CONFIG_PATH = antes



class Ponte(unittest.TestCase):
    def setUp(self):
        import central_bridge as cb
        self.cb = cb
        self.d = tempfile.mkdtemp()
        self.antes = b.HISTORY_PATH
        b.HISTORY_PATH = os.path.join(self.d, "h.json")

    def tearDown(self):
        b.HISTORY_PATH = self.antes

    def test_historico_com_varias_threads_nao_perde_registro(self):
        import threading
        ts = [threading.Thread(target=self.cb.registrar_historico, args=(f"u{i}", {"title": str(i), "path": "", "kind": "video", "when": i}))
              for i in range(12)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        self.assertEqual(len(b.load_history()), 12)
        self.assertFalse(os.path.exists(b.HISTORY_PATH + ".lock"))

    def test_historico_marca_arquivo_apagado(self):
        arq = os.path.join(self.d, "v.mp4")
        with open(arq, "wb") as f:
            f.write(b"x" * 5)
        self.cb.registrar_historico("a", {"title": "a", "path": arq, "kind": "video", "when": 2})
        self.cb.registrar_historico("b", {"title": "b", "path": arq + "x", "kind": "video", "when": 1})
        itens = {i["url"]: i for i in self.cb.resp_history()["items"]}
        self.assertEqual((itens["a"]["exists"], itens["a"]["size"]), (True, 5))
        self.assertEqual((itens["b"]["exists"], itens["b"]["size"]), (False, 0))

    def test_servidor_so_responde_com_cabecalho(self):
        import json
        import urllib.error
        import urllib.request
        porta = self.cb.servir({})
        with self.assertRaises(urllib.error.HTTPError):
            urllib.request.urlopen(f"http://127.0.0.1:{porta}/history", timeout=5)
        r = urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{porta}/history", headers={"X-AEW-Client": "t"}), timeout=5)
        self.assertEqual(json.loads(r.read())["ev"], "history")

if __name__ == "__main__":
    unittest.main()