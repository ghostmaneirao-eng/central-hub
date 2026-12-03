// Processos iniciados pela Central e seus logs (`Fj`). Escuta proc-log e proc-exit.
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamar } from "../api";
import type { Acao, Projeto } from "./projetos";

export interface Linha {
  line: string;
  err: boolean;
}

export function useProcessos() {
  const [logs, setLogs] = useState<Record<string, Linha[]>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const vivo = useRef<Record<string, boolean>>({});
  const ultimas = useRef<Record<string, string[]>>({});

  const anotar = (id: string, l: Linha) => {
    ultimas.current[id] = [...(ultimas.current[id] ?? []).slice(-7), l.line];
    setLogs((b) => ({ ...b, [id]: [...(b[id] ?? []).slice(-399), l] }));
  };

  useEffect(() => {
    const fora = [
      listen<{ id: string; line: string; err: boolean }>("proc-log", (e) => anotar(e.payload.id, { line: e.payload.line, err: e.payload.err })),
      listen<{ id: string; code: number | null }>("proc-exit", (e) => {
        vivo.current[e.payload.id] = false;
        setRunning((b) => ({ ...b, [e.payload.id]: false }));
        anotar(e.payload.id, {
          line: e.payload.code == null ? "— parado" : `— encerrado (código ${e.payload.code})`,
          err: false,
        });
      }),
    ];
    return () => fora.forEach((p) => p.then((f) => f()));
  }, []);

  const start = useCallback(async (p: Projeto, a: Acao) => {
    ultimas.current[p.id] = [];
    setLogs((b) => ({ ...b, [p.id]: [{ line: `> ${a.command}`, err: false }] }));
    vivo.current[p.id] = true;
    try {
      await chamar("start_process", { id: p.id, path: p.path, command: a.command });
    } catch (e) {
      vivo.current[p.id] = false;
      throw e;
    }
    setRunning((b) => ({ ...b, [p.id]: vivo.current[p.id] }));
  }, []);

  const stop = useCallback(async (id: string, o?: { port?: number; parar?: string }) => {
    await chamar("stop_process", { id, port: o?.port ?? null, parar: o?.parar ?? null });
  }, []);

  const isLive = useCallback((id: string) => !!vivo.current[id], []);
  const tail = useCallback(
    (id: string) =>
      (ultimas.current[id] ?? [])
        .filter((x) => x && !x.startsWith("—"))
        .slice(-3)
        .join(" · "),
    [],
  );

  return { logs, running, start, stop, isLive, tail };
}
