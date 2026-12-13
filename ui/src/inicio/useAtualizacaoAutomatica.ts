// Atualizacao automatica (pedido 2026-12-08: "qualquer alteracao nos arquivos ele atualiza"), saida do App.tsx.
// - Central nova (Central.novo.exe): aplica sozinha assim que nenhum app aberto pela Central estiver rodando.
// - Codigo de um app rodando mudou: reinicia so aquele app (espera 1,5 s sem mudanca).
// - `atualizarAgora` atende o botao do pop-up.
import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef, useState } from "react";
import { aplicarAtualizacao, atualizacaoPendente, esperar, type Projeto } from "../lib/projetos";
import type { useProcessos } from "../lib/useProcessos";

export type EstadoAtualizacao = { central: boolean; apps: string[]; ocupado: boolean; erro: string };
export const SEM_ATUALIZACAO: EstadoAtualizacao = { central: false, apps: [], ocupado: false, erro: "" };

export function useAtualizacaoAutomatica(procs: ReturnType<typeof useProcessos>, projetos: Projeto[] | null | undefined, avisar: (t: string) => void) {
  const atualizacaoFalhou = useRef(false);
  const [atualizacao, setAtualizacao] = useState<EstadoAtualizacao>(SEM_ATUALIZACAO);
  const [centralPendente, setCentralPendente] = useState(false);
  useEffect(() => {
    let vivo = true;
    const verificar = async () => {
      if (!vivo || atualizacaoFalhou.current || !(await atualizacaoPendente().catch(() => false))) return;
      setCentralPendente(true);
      setAtualizacao((a) => ({ ...a, central: true }));
    };
    verificar();
    const fora = listen("update-ready", verificar);
    return () => {
      vivo = false;
      fora.then((f) => f());
    };
  }, []);
  // so os apps que a Central abriu fecham com ela; os ligados por fora nao seguram a atualizacao
  const qtdDaCentral = Object.values(procs.running).filter(Boolean).length;
  useEffect(() => {
    if (!centralPendente || qtdDaCentral > 0 || atualizacaoFalhou.current) return;
    avisar("Atualizando a Central…");
    const t = setTimeout(
      () =>
        aplicarAtualizacao().catch((e) => {
          atualizacaoFalhou.current = true;
          setCentralPendente(false);
          avisar(String(e));
        }),
      900,
    );
    return () => clearTimeout(t);
  }, [centralPendente, qtdDaCentral, avisar]);

  const projetosRef = useRef(projetos);
  projetosRef.current = projetos;
  const rodandoRef = useRef(procs.running);
  rodandoRef.current = procs.running;
  const reiniciando = useRef(new Set<string>());
  useEffect(() => {
    // varias gravacoes seguidas (salvar no editor) viram um reinicio so: espera 1,5 s sem mudanca
    const espera = new Map<string, number>();
    const fora = listen<{ path: string }>("app-changed", ({ payload }) => {
      const p = projetosRef.current?.find((x) => x.path.toLowerCase() === payload.path.toLowerCase());
      if (!p || !rodandoRef.current[p.id]) return;
      clearTimeout(espera.get(p.id));
      espera.set(
        p.id,
        window.setTimeout(async () => {
          const acao = p.actions.find((a) => a.command && !a.window && !a.panel);
          if (!acao || reiniciando.current.has(p.id) || !rodandoRef.current[p.id]) return;
          reiniciando.current.add(p.id);
          try {
            await procs.stop(p.id, p).catch(() => {});
            for (let i = 0; i < 40 && procs.isLive(p.id); i++) await esperar(200);
            await procs.start(p, acao);
            avisar(`${p.name} atualizado`);
          } catch (e) {
            avisar(`Não consegui reiniciar ${p.name}: ${String(e)}`);
          } finally {
            reiniciando.current.delete(p.id);
          }
        }, 1500),
      );
    });
    return () => {
      espera.forEach((t) => clearTimeout(t));
      fora.then((f) => f());
    };
    // procs e estavel o bastante (mesmo uso do bloco antigo); avisar e memorizado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avisar]);

  async function atualizarAgora() {
    setAtualizacao((a) => ({ ...a, ocupado: true, erro: "" }));
    const lista = projetosRef.current ?? [];
    try {
      if (atualizacao.central) {
        // fecha todos os apps abertos pela Central e troca o .exe (o Rust reabre a Central nova)
        await Promise.all(lista.filter((p) => procs.running[p.id]).map((p) => procs.stop(p.id, p).catch(() => {})));
        await aplicarAtualizacao();
        return;
      }
      for (const id of atualizacao.apps) {
        const p = lista.find((x) => x.id === id);
        const acao = p?.actions.find((a) => a.command && !a.window && !a.panel);
        if (!p || !acao) continue;
        await procs.stop(p.id, p).catch(() => {});
        for (let i = 0; i < 40 && procs.isLive(p.id); i++) await esperar(200);
        await procs.start(p, acao);
      }
      avisar(atualizacao.apps.length > 1 ? "Apps reabertos com a versão nova." : "App reaberto com a versão nova.");
      setAtualizacao({ central: false, apps: [], ocupado: false, erro: "" });
    } catch (e) {
      setAtualizacao((a) => ({ ...a, ocupado: false, erro: String(e) }));
    }
  }

  return { atualizacao, setAtualizacao, atualizarAgora };
}
