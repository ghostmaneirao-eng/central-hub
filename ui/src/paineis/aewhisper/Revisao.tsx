// Revisao de legendas de um job (`Ute`): Whisper x final, um segmento por linha. O envio usa o mesmo
// formato da pagina do servidor (`POST /jobs/<id>/review {segments}`) e o que o usuario troca vira aprendizado.
import { useEffect, useMemo, useState } from "react";
import { Botao } from "../../ui/Botao";
import { aplicarTexto, correcoes, palavras, Segmento, servidor, tempoCurto, textoDoSegmento } from "./servidor";

interface Job {
  status: string;
  comp_name?: string;
  result: { segments: Segmento[] };
  rascunho?: string[];
}

export function Revisao({ jobId, onClose, onSent }: { jobId: string; onClose: () => void; onSent: () => void }) {
  const [job, setJob] = useState<Job | null>(null);
  const [finais, setFinais] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<"" | "save" | "send">("");

  useEffect(() => {
    let vivo = true;
    servidor<Job>("GET", `/jobs/${jobId}`)
      .then((j) => {
        if (!vivo) return;
        if (j.status !== "review") return setErro("Este job não está mais em revisão.");
        setJob(j);
        setFinais(j.result.segments.map((s, i) => j.rascunho?.[i] ?? textoDoSegmento(s)));
      })
      .catch((e) => vivo && setErro(String(e.message ?? e)));
    return () => {
      vivo = false;
    };
  }, [jobId]);

  const originais = useMemo(() => (job?.result.segments ?? []).map(textoDoSegmento), [job]);
  const ajustadas = originais.filter((o, i) => finais[i].trim() && finais[i].trim() !== o).length;
  const trocar = (i: number, texto: string) => setFinais((x) => x.map((t, k) => (k === i ? texto : t)));

  const salvar = async () => {
    setOcupado("save");
    setErro("");
    try {
      await servidor("PUT", `/jobs/${jobId}/review`, { textos: finais });
    } catch (e) {
      setErro(String((e as Error).message));
    }
    setOcupado("");
  };
  const enviar = async () => {
    setOcupado("send");
    setErro("");
    try {
      await servidor("POST", `/jobs/${jobId}/review`, { segments: job!.result.segments.map((s, i) => aplicarTexto(s, finais[i])) });
    } catch (e) {
      setErro(String((e as Error).message));
      setOcupado("");
      return;
    }
    const trocas = originais.flatMap((o, i) => correcoes(o, finais[i]));
    // O job ja foi enviado: se o aprendizado falhar, nao ha o que refazer nesta tela.
    if (trocas.length) await servidor("POST", "/learn", { corrections: trocas }).catch(() => {});
    onSent();
    onClose();
  };

  if (!job)
    return (
      <div className="box">
        {erro ? <p className="err">{erro}</p> : <div className="sk block" />}
        <div className="row end">
          <Botao variant="ghost" onClick={onClose}>
            Voltar
          </Botao>
        </div>
      </div>
    );

  return (
    <div className="box rv">
      <div className="box-head">
        <h3>
          {job.comp_name || "Legenda"} <span className="chip">{originais.length} legendas</span>
        </h3>
      </div>
      <p className="muted rv-sum">
        Você ajustou <b>{ajustadas}</b>. Palavra trocada vira aprendizado.
      </p>
      {erro && <p className="err">{erro}</p>}
      <div className="rv-head">
        <span>Tempo</span>
        <span>Whisper (original)</span>
        <span>Final (o que vai pro After)</span>
      </div>
      <div className="rv-list">
        {job.result.segments.map((s, i) => {
          const f = finais[i];
          return (
            <div key={i} className="rv-row">
              <span className="rv-t">{tempoCurto(s.start)}</span>
              <span className="rv-o">{originais[i]}</span>
              <div className="rv-f">
                <textarea rows={2} value={f} aria-label={`Texto final da legenda em ${tempoCurto(s.start)}`} onChange={(e) => trocar(i, e.target.value)} />
                <div className="rv-act">
                  <button type="button" className="rv-mini" onClick={() => trocar(i, originais[i])}>
                    usar original
                  </button>
                  {!f.trim() ? (
                    <span className="chip warn">vazio: vai o original</span>
                  ) : (
                    palavras(f) !== palavras(originais[i]) && (
                      <span className="chip warn" title="O número de palavras mudou: o tempo é redistribuído dentro da mesma legenda">
                        {palavras(f)} palavras
                      </span>
                    )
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
        <Botao variant="secondary" loading={ocupado === "save"} disabled={!!ocupado} onClick={salvar}>
          Salvar rascunho
        </Botao>
        <Botao variant="primary" loading={ocupado === "send"} disabled={!!ocupado} onClick={enviar}>
          Enviar ao After
        </Botao>
      </div>
    </div>
  );
}
