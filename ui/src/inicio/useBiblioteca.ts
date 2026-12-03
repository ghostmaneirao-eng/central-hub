// Estado da biblioteca de apps (parte de dados do `Yne`): registro, tamanhos, quem esta ativo,
// e a sincronizacao com o disco (Apps\ e raiz com central.json) a cada `central-changed` ou foco na janela.
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamar } from "../api";
import {
  acharRegistrado,
  carregarProjetos,
  mesclarManifesto,
  pastaDosApps,
  raizDaCentral,
  salvarProjetos,
  semRepetidos,
  statusAgora,
  tamanhoDoProjeto,
  varrerApps,
  varrerEntrada,
  type Projeto,
} from "../lib/projetos";

const CHAVE_TAMANHOS = "central.sizes.v1";
const tamanhosSalvos = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_TAMANHOS) ?? "{}");
  } catch {
    return {};
  }
};

interface Opcoes {
  avisar: (t: string) => void;
  /** Pede para abrir a instalacao de pacotes (Entrada, `.mrl` aberto com duplo clique). */
  instalar: (arquivos: string[], daEntrada?: boolean) => void;
  /** Ha alguma folha aberta? Enquanto houver, a Entrada nao interrompe. */
  folhaAberta: () => boolean;
}

export function useBiblioteca({ avisar, instalar, folhaAberta }: Opcoes) {
  const [projetos, setProjetos] = useState<Projeto[] | null>(null);
  const [tamanhos, setTamanhos] = useState<Record<string, number>>(tamanhosSalvos);
  const [ativosFora, setAtivosFora] = useState<Record<string, boolean>>({});
  const textoSalvo = useRef("");
  const atual = useRef<Projeto[] | null>(null);
  atual.current = projetos;

  const medir = useCallback(async (p: Projeto) => {
    const t = await tamanhoDoProjeto(p.path).catch(() => null);
    if (t == null) return;
    setTamanhos((s) => {
      const n = { ...s, [p.id]: t };
      try {
        localStorage.setItem(CHAVE_TAMANHOS, JSON.stringify(n));
      } catch {}
      return n;
    });
  }, []);

  /** Grava o registro (e atualiza a tela na hora). */
  const salvar = useCallback(
    (lista: Projeto[]) => {
      textoSalvo.current = JSON.stringify(lista, null, 2);
      atual.current = lista;
      setProjetos(lista);
      salvarProjetos(lista).catch((e) => avisar(String(e)));
    },
    [avisar],
  );

  // primeira carga
  useEffect(() => {
    carregarProjetos()
      .then((l) => {
        textoSalvo.current = JSON.stringify(l, null, 2);
        setProjetos(l);
        l.forEach(medir);
      })
      .catch((e) => avisar(String(e)));
  }, [medir, avisar]);

  // apps rodando fora da Central (porta aberta)
  const carregou = !!projetos;
  useEffect(() => {
    if (!carregou) return;
    let vivo = true;
    statusAgora()
      .then((s) => vivo && setAtivosFora(s))
      .catch(() => {});
    const fora = listen<Record<string, boolean>>("central-status", (e) => vivo && setAtivosFora(e.payload));
    return () => {
      vivo = false;
      fora.then((f) => f());
    };
  }, [carregou]);

  // sincronizacao com o disco
  useEffect(() => {
    if (!carregou) return;
    let vivo = true;
    let rodando = false;
    const sincronizar = async () => {
      if (rodando || document.hidden || !vivo) return;
      rodando = true;
      try {
        let lista = atual.current ?? [];
        let mudouFora = false;
        const t = await chamar<string | null>("load_projects").catch(() => null);
        if (t && t !== textoSalvo.current) {
          lista = JSON.parse(t);
          textoSalvo.current = t;
          mudouFora = true;
          setProjetos(lista);
        }
        if (!folhaAberta()) {
          const entrada = await varrerEntrada().catch(() => []);
          if (entrada.length) instalar(entrada, true);
        }
        const achados = [
          ...(await varrerApps(await pastaDosApps()).catch(() => [])),
          ...(await varrerApps(await raizDaCentral()).catch(() => [])).filter((a) => a.manifest),
        ];
        let nova = semRepetidos(lista);
        const novos: string[] = [];
        const caminhos = achados.map((a) => a.path);
        for (const a of achados) {
          if (a.manifest) {
            let m: Partial<Projeto>;
            try {
              m = JSON.parse(a.manifest);
            } catch {
              continue;
            }
            const ja = acharRegistrado(nova, a.path, m.id, caminhos);
            const junto = mesclarManifesto(ja, a.path, m);
            if (!ja) {
              nova = [...nova, junto];
              novos.push(junto.name);
            } else if (JSON.stringify(junto) !== JSON.stringify(ja)) nova = nova.map((p) => (p === ja ? junto : p));
          }
          // pasta sem central.json nao entra mais sozinha: so pacote .mrl vincula app novo
        }
        if (nova !== lista) {
          salvar(nova);
          nova.filter((p) => !lista.includes(p)).forEach(medir);
          if (novos.length) avisar(`Novo na Central: ${novos.join(", ")}`);
        } else if (mudouFora) lista.forEach(medir);
      } finally {
        rodando = false;
      }
    };
    const mudou = listen("central-changed", () => sincronizar());
    const foco = () => sincronizar();
    window.addEventListener("focus", foco);
    const capp = listen<string[]>("open-capp", (e) => {
      if (e.payload?.length) instalar(e.payload);
    });
    chamar<string[]>("take_pending_open")
      .then((a) => {
        if (a?.length) instalar(a);
      })
      .catch(() => {});
    sincronizar();
    return () => {
      vivo = false;
      window.removeEventListener("focus", foco);
      mudou.then((f) => f());
      capp.then((f) => f());
    };
  }, [carregou, salvar, medir, avisar, instalar, folhaAberta]);

  return { projetos, tamanhos, ativosFora, salvar, medir, atual };
}
