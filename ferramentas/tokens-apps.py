# -*- coding: utf-8 -*-
"""Uma fonte de tokens: o bloco "Design system v2" do padrao-apps.css de cada programa sai de ui/src/styles/tokens.css.

  python ferramentas/tokens-apps.py            confere (nao muda nada): diz quais copias estao diferentes do tokens.css
  python ferramentas/tokens-apps.py --gravar   regrava o bloco em todas as copias de padrao-apps.css

Gravar muda arquivos dos programas: depois suba o pacote.versao de cada um que mudou (senao ninguem recebe).
So o bloco entre "/* Design system v2" e o "}" do :root dele e tocado; o resto do arquivo fica igual.
"""
import glob
import io
import os
import re
import sys

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKENS = os.path.join(PROJ, "ui", "src", "styles", "tokens.css")
MARCA = "/* Design system v2 da Central"
# tokens.css -> nome usado nos apps (os apps chamam o azul de texto de --azul e o do botao de --azul-escuro)
CORES = [("--azul", "--azul-400"), ("--azul-escuro", "--azul-500"), ("--azul-fundo", "--azul-600")]
GRUPOS = ["--esp-", "--raio-", "--tipo-"]


def ler(p):
    return io.open(p, encoding="utf-8").read()


def valores_do_tokens():
    t = ler(TOKENS)
    primeiro = t[t.index(":root"):]
    primeiro = primeiro[:primeiro.index("}")]          # so o primeiro :root (escalas e cores base)
    v = dict(re.findall(r"(--[a-z0-9-]+):\s*([^;]+);", primeiro))
    return v


def bloco(v):
    linhas = [MARCA + " (gerado por ferramentas/tokens-apps.py a partir de ui/src/styles/tokens.css) */", ":root {"]
    linhas += ["  %s: %s;" % (app, v[orig].lower()) for app, orig in CORES]
    for g in GRUPOS:
        itens = [(k, x) for k, x in v.items() if k.startswith(g) and not x.startswith("var(")]
        if itens:
            linhas.append("  " + " ".join("%s: %s;" % (k, x) for k, x in itens))
    linhas.append("}")
    return "\n".join(linhas)


def trocar(texto, novo):
    i = texto.find(MARCA)
    if i < 0:
        return None
    fim = texto.index("}", texto.index(":root", i)) + 1
    return texto[:i] + novo + texto[fim:]


def main():
    gravar = "--gravar" in sys.argv
    novo = bloco(valores_do_tokens())
    copias = sorted(glob.glob(os.path.join(PROJ, "Apps", "*", "*", "padrao-apps.css")))
    diferentes = 0
    for p in copias:
        t = ler(p)
        r = trocar(t, novo)
        nome = os.path.relpath(p, PROJ)
        if r is None:
            print("SEM BLOCO v2:", nome)
            diferentes += 1
        elif r != t:
            diferentes += 1
            if gravar:
                io.open(p, "w", encoding="utf-8", newline="\n").write(r)
                print("regravado:", nome)
            else:
                print("diferente do tokens.css:", nome)
        else:
            print("em dia:", nome)
    if not gravar and diferentes:
        print("\n%d copia(s) fora do tokens.css. Para alinhar: python ferramentas/tokens-apps.py --gravar (e suba o pacote.versao)." % diferentes)
    return 1 if diferentes and not gravar else 0


if __name__ == "__main__":
    sys.exit(main())
