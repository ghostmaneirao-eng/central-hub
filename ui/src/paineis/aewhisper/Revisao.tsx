// Revisao de legendas de um job (`Ute`): Whisper x Claude x final; o que o usuario muda vira aprendizado.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Botao } from "../../ui/Botao";
import { palavras, servidor, tempoCurto } from "./servidor";

interface Legenda {
  id: string;
  start: number;
  original: string;
  claude: string;
  final: string;
}
interface DadosRevisao {
  comp_name?: string;
  total: number;
  claude?: { ok: boolean; error?: string };
  claude_changed: number;
  captions: Legenda[];
}

/** Marca as palavras que o Claude trocou (`Ite`), quando o numero de palavras e igual. */
function Diferenca({ a, b }: { a: string; b: string }) {
  const pa = a.split(/\s+/);
  const pb = b.split(/\s+/);
  if (pa.length !== pb.length) return <>{b}</>;
  return (
    <>
      {pb.map((p, i) => (
        <span key={i} className={p !== pa[i] ? "rv-chg" : undefined}>
          {p}
          {i < pb.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

export function Revisao({ jobId, onClose, onSent }: { jobId: string; onClose: () => void; onSent: () => void }) {
  const [dados, setDados] = useState<DadosRevisao | null>(null);
  const [finais, setFinais] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<"" | "save" | "send">("");
  const [soMudou, setSoMudou] = useState(false);

  useEffect(() => {
    let vivo = true;
    servidor<DadosRevisao>("GET", `/jobs/${jobId}/review`)
      .then((d) => {
        if (!vivo) return;
        setDados(d);
        setFinais(Object.fromEntries(d.captions.map((c) => [c.id, c.final])));
      })
      .catch((e) => vivo && setErro(String(e.message ?? e)));
    return () => {
      vivo = false;
    };
  }, [jobId]);

  const legendas = useCallback(() => (dados?.captions ?? []).map((c) => ({ id: c.id, final: finais[c.id] ?? c.final })), [dados, finais]);
  const ajustadas = useMemo(() => (dados?.captions ?? []).filter((c) => (finais[c.id] ?? c.final) !== c.claude).length, [dados, finais]);
  const visiveis = useMemo(() => (dados?.captions ?? []).filter((c) => !soMudou || c.claude !== c.original || (finais[c.id] ?? c.final) !== c.claude), [dados, finais, soMudou]);

  const salvar = async () => {
    setOcupado("save");
    setErro("");
    try {
      await servidor("PUT", `/jobs/${jobId}/review`, { captions: legendas() });
    } catch (e) {
      setErro(String((e as Error).message));
    }
    setOcupado("");
  };
  const enviar = async () => {
    setOcupado("send");
    setErro("");
    try {
      await servidor("POST", `/jobs/${jobId}/approve`, { captions: legendas() });
      onSent();
      onClose();
    } catch (e) {
      setErro(String((e as Error).message));
      setOcupado("");
    }
  };

  if (!dados) return <div className="box">{erro ? <p className="err">{erro}</p> : <div className="sk block" />}</div>;

  return (
    <div className="box rv">
      <div className="box-head">
        <h3>
          {dados.comp_name || "Legenda"} <span className="chip">{dados.total} legendas</span>
        </h3>
        <label className="rv-only">
          <input type="checkbox" checked={soMudou} onChange={(e) => setSoMudou(e.target.checked)} /> só o que mudou
        </label>
      </div>
      <p className="muted rv-sum">
        {dados.claude?.ok ? (
          <>
            Claude mudou <b>{dados.claude_changed}</b> legenda(s).
          </>
        ) : (
          <>Claude não revisou{dados.claude?.error ? ` (${dados.claude.error})` : ""}; o texto é o do Whisper.</>
        )}{" "}
        Você ajustou <b>{ajustadas}</b>. O que você mudar vira aprendizado.
      </p>
      {erro && <p className="err">{erro}</p>}
      <div className="rv-head">
        <span>Tempo</span>
        <span>Whisper (original)</span>
        <span>Claude</span>
        <span>Final (o que vai pro After)</span>
      </div>
      <div className="rv-list">
        {visiveis.length === 0 && <p className="muted center pad">Nada mudou entre Whisper e Claude.</p>}
        {visiveis.map((c) => {
          const f = finais[c.id] ?? c.final;
          const mudouContagem = palavras(f) !== palavras(c.original);
          return (
            <div key={c.id} className="rv-row">
              <span className="rv-t">{tempoCurto(c.start)}</span>
              <span className="rv-o">{c.original}</span>
              <span className="rv-c">
                <Diferenca a={c.original} b={c.claude} />
              </span>
              <div className="rv-f">
                <textarea rows={2} value={f} aria-label={`Texto final da legenda em ${tempoCurto(c.start)}`} onChange={(e) => setFinais((x) => ({ ...x, [c.id]: e.target.value }))} />
                <div className="rv-act">
                  <button type="button" className="rv-mini" onClick={() => setFinais((x) => ({ ...x, [c.id]: c.original }))}>
                    usar original
                  </button>
                  <button type="button" className="rv-mini" onClick={() => setFinais((x) => ({ ...x, [c.id]: c.claude }))}>
                    usar Claude
                  </button>
                  {mudouContagem && (
                    <span className="chip warn" title="O número de palavras mudou: o tempo é redistribuído dentro da mesma legenda">
                      {palavras(f)} palavras
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="row end">
        <Botao variant="ghost" onClick={onClose}>
          Voltar
        </Botao>
        <Botao variant="secondary" loading={ocupado === "save"} onClick={salvar}>
          Salvar rascunho
        </Botao>
        <Botao variant="primary" loading={ocupado === "send"} onClick={enviar}>
          Enviar ao After
        </Botao>
      </div>
    </div>
  );
}
