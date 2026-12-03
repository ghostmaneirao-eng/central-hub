// Camadas no After (`kte`): le as frases de uma comp de legenda pelo painel do After, corrige texto e
// tempo e aplica de volta (com "ensinar as trocas ao servidor").
import { useCallback, useEffect, useMemo, useState } from "react";
import { Botao } from "../../ui/Botao";
import { lerTempo, pedirAoAfter, servidor, tempoLongo } from "./servidor";

interface Frase {
  id: string;
  text: string;
  start: number;
  end: number;
  estimated?: boolean;
}
interface RespostaAfter {
  erro?: string;
  comps?: string[];
  active?: string;
  phrases?: Frase[];
  aplicadas?: number;
  trocadas?: number;
  novas?: number;
  removidas?: number;
  tempoMexido?: number;
  largas?: number;
  conflitos?: unknown[];
  erros?: unknown[];
  conferencia?: unknown[];
}

export function Camadas() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [comps, setComps] = useState<string[] | null>(null);
  const [comp, setComp] = useState("");
  const [frases, setFrases] = useState<Frase[]>([]);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [tempos, setTempos] = useState<Record<string, [string, string]>>({});
  const [ensinar, setEnsinar] = useState(true);
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState<{ t: string; warn: boolean } | null>(null);

  // O After conecta sozinho; confere a cada 3 s.
  useEffect(() => {
    let vivo = true;
    const ver = async () => {
      try {
        const s = await servidor<{ after_online: boolean }>("GET", "/bridge/status");
        if (vivo) setOnline(s.after_online);
      } catch {
        if (vivo) setOnline(false);
      }
    };
    ver();
    const t = setInterval(() => !document.hidden && ver(), 3000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  const rodar = useCallback(async (qual: string, f: () => Promise<void>) => {
    setOcupado(qual);
    setAviso(null);
    try {
      await f();
    } catch (e) {
      setAviso({ t: String((e as Error).message), warn: true });
    }
    setOcupado("");
  }, []);

  const buscarComps = () =>
    rodar("comps", async () => {
      const r = await pedirAoAfter<RespostaAfter>("comps");
      if (r.erro) throw new Error(r.erro);
      setComps(r.comps ?? []);
      if (!comp && r.comps?.length) setComp(r.active && r.comps.includes(r.active) ? r.active : r.comps[0]);
    });
  const carregar = () =>
    rodar("list", async () => {
      const r = await pedirAoAfter<RespostaAfter>("list", { comp });
      if (r.erro) throw new Error(r.erro);
      setFrases(r.phrases ?? []);
      setTextos({});
      setTempos({});
    });
  const editadas = useMemo(() => frases.filter((f) => textos[f.id] !== undefined && textos[f.id].trim() !== f.text.trim()), [frases, textos]);
  const aplicar = () =>
    rodar("apply", async () => {
      const r = await pedirAoAfter<RespostaAfter>("apply", { comp, teach: ensinar, edits: editadas.map((f) => ({ id: f.id, text: textos[f.id], expected: f.text })) });
      if (r.erro) throw new Error(r.erro);
      const falhas = (r.conflitos?.length ?? 0) + (r.erros?.length ?? 0) + (r.conferencia?.length ?? 0);
      const msg = [
        `${r.aplicadas ?? 0} frase(s) corrigida(s)` +
          (r.trocadas ? ` · ${r.trocadas} palavra(s) trocada(s) no lugar` : "") +
          (r.novas ? ` · ${r.novas} nova(s) com tempo estimado` : "") +
          (r.removidas ? ` · ${r.removidas} removida(s)` : ""),
        r.tempoMexido ? `Atenção: ${r.tempoMexido} camada(s) de outras frases mudaram de tempo. Use Ctrl+Z no After.` : "Tempos das outras frases conferidos: intactos.",
      ];
      if (falhas) msg.push(`${falhas} frase(s) não aplicada(s). Recarregue a lista e tente de novo.`);
      setAviso({ t: msg.join(" "), warn: !!(r.tempoMexido || falhas || r.largas) });
      if (r.phrases) {
        setFrases(r.phrases);
        setTextos({});
      }
    });
  const retemporizar = (f: Frase) =>
    rodar("retime", async () => {
      const [a, b] = tempos[f.id] ?? [tempoLongo(f.start), tempoLongo(f.end)];
      const ini = lerTempo(a);
      const fim = lerTempo(b);
      if (!(ini >= 0) || !(fim > ini)) throw new Error("Tempo inválido (use 0:01.50, com o fim depois do início).");
      const r = await pedirAoAfter<RespostaAfter>("retime", { comp, id: f.id, start: ini, end: fim, expected: f.text });
      if (r.erro) throw new Error(r.erro);
      if (r.phrases) setFrases(r.phrases);
      setTempos((t) => {
        const n = { ...t };
        delete n[f.id];
        return n;
      });
      setAviso({ t: `Tempo atualizado (${tempoLongo(ini)} → ${tempoLongo(fim)}). Ctrl+Z no After desfaz.`, warn: false });
    });

  return (
    <div className="box lay">
      <div className="box-head">
        <h3>
          Camadas no After <span className={`chip${online ? "" : " warn"}`}>{online === null ? "…" : online ? "After conectado" : "After não conectado"}</span>
        </h3>
        <Botao variant="secondary" size="sm" loading={ocupado === "comps"} disabled={!online} onClick={buscarComps}>
          Buscar comps
        </Botao>
      </div>
      {online === false && <p className="muted">Abra o After Effects com o painel AeWhisper (Janela › Extensões). Ele conecta sozinho em alguns segundos.</p>}
      {aviso && <p className={aviso.warn ? "err" : "muted"}>{aviso.t}</p>}
      {comps && (
        <div className="row lay-pick">
          <select aria-label="Comp da legenda" value={comp} onChange={(e) => setComp(e.target.value)}>
            {comps.length === 0 && <option value="">Nenhuma comp de legenda no projeto</option>}
            {comps.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Botao variant="primary" size="sm" disabled={!comp} loading={ocupado === "list"} onClick={carregar}>
            Carregar frases
          </Botao>
        </div>
      )}
      {frases.length > 0 && (
        <>
          <div className="lay-list">
            {frases.map((f) => {
              const t = tempos[f.id] ?? [tempoLongo(f.start), tempoLongo(f.end)];
              const on = editadas.some((e) => e.id === f.id);
              return (
                <div key={f.id} className={`lay-row${on ? " on" : ""}`}>
                  <div className="lay-t">
                    <input aria-label="Início" value={t[0]} onChange={(e) => setTempos((x) => ({ ...x, [f.id]: [e.target.value, t[1]] }))} />
                    <span>→</span>
                    <input aria-label="Fim" value={t[1]} onChange={(e) => setTempos((x) => ({ ...x, [f.id]: [t[0], e.target.value] }))} />
                    {tempos[f.id] && (
                      <button type="button" className="rv-mini" onClick={() => retemporizar(f)}>
                        aplicar tempo
                      </button>
                    )}
                  </div>
                  <textarea rows={2} aria-label={`Texto da frase em ${tempoLongo(f.start)}`} value={textos[f.id] ?? f.text} onChange={(e) => setTextos((x) => ({ ...x, [f.id]: e.target.value }))} />
                  {!!f.estimated && (
                    <span className="chip warn" title="Algumas palavras desta frase têm tempo estimado">
                      tempo estimado
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="row end">
            <label className="rv-only">
              <input type="checkbox" checked={ensinar} onChange={(e) => setEnsinar(e.target.checked)} /> ensinar as trocas ao servidor
            </label>
            <span className="grow" />
            <Botao variant="ghost" disabled={!editadas.length} onClick={() => setTextos({})}>
              Descartar
            </Botao>
            <Botao variant="primary" loading={ocupado === "apply"} disabled={!editadas.length} onClick={aplicar}>
              Aplicar {editadas.length || ""} correção(ões)
            </Botao>
          </div>
        </>
      )}
    </div>
  );
}
