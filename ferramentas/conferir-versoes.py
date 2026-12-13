# -*- coding: utf-8 -*-
"""Avisa quando um programa mudou e o pacote.versao dele nao subiu (sem versao maior, quem ja instalou nao recebe).

  python ferramentas/conferir-versoes.py             compara o que esta preparado para commit (git add) com o ultimo commit
  python ferramentas/conferir-versoes.py <ref>       compara o ultimo commit com <ref> (ex.: v1.13.4 ou HEAD~5)
  python ferramentas/conferir-versoes.py --todos     compara tudo que mudou (preparado ou nao) com o ultimo commit

A Central (ui/, src-tauri/) tambem e conferida: mudou e a versao do tauri.conf.json nao subiu -> aviso.
Sai com 1 se achar algum, para poder ser usado como gancho de pre-commit (nao e instalado sozinho).
"""
import json
import os
import subprocess
import sys

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(*a):
    return subprocess.run(["git", "-C", PROJ] + list(a), capture_output=True, text=True, encoding="utf-8").stdout


def versao_de(texto, chave):
    try:
        d = json.loads(texto.lstrip("﻿"))
    except ValueError:
        return None
    return (d.get("pacote") or {}).get("versao") if chave == "pacote" else d.get("version")


def numero(v):
    try:
        return tuple(int(x) for x in str(v).split("."))
    except ValueError:
        return ()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        base, mudados = args[0], git("diff", "--name-only", args[0], "HEAD").splitlines()
        depois = lambda p: git("show", "HEAD:" + p)
    elif "--todos" in sys.argv:
        base, mudados = "HEAD", git("diff", "--name-only", "HEAD").splitlines()
        depois = lambda p: open(os.path.join(PROJ, p), encoding="utf-8-sig").read() if os.path.exists(os.path.join(PROJ, p)) else ""
    else:
        base, mudados = "HEAD", git("diff", "--cached", "--name-only").splitlines()
        depois = lambda p: git("show", ":" + p)
    antes = lambda p: git("show", "%s:%s" % (base, p))

    alvos = {}
    for p in mudados:
        partes = p.split("/")
        if partes[0] == "Apps" and len(partes) > 2:
            alvos.setdefault(("Apps/%s/central.json" % partes[1], "pacote"), []).append(p)
        elif partes[0] in ("ui", "src-tauri"):
            alvos.setdefault(("src-tauri/tauri.conf.json", "version"), []).append(p)

    problemas = 0
    for (arq, chave), arquivos in sorted(alvos.items()):
        v0, v1 = versao_de(antes(arq), chave), versao_de(depois(arq), chave)
        if v1 is None:
            continue
        if not (numero(v1) > numero(v0)):
            problemas += 1
            print("VERSAO NAO SUBIU: %s (%s -> %s); mudaram %d arquivo(s), ex.: %s" % (arq, v0, v1, len(arquivos), arquivos[0]))
        else:
            print("ok: %s %s -> %s" % (arq, v0, v1))
    if not alvos:
        print("nenhum programa nem a Central mudou")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
