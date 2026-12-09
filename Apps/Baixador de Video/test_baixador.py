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


if __name__ == "__main__":
    unittest.main()