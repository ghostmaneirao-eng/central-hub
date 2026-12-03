// Folha Instalar ou atualizar (`Ane`): para cada pacote, confere o plano (`install -SoPlano`); se ja esta
// igual/mais novo/diferente, so informa (com "Reinstalar"/"Atualizar mesmo assim"); senao instala (com
// `-Sim` se faltar algo). Pacotes da Entrada sao movidos para instalados/com-erro no fim.
// original; nao foi portada.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useEffect, useState } from "react";
import { concluirEntrada, erroDoMotor, nomeDoRequisito, rodarMotor, useAndamentoDoMotor } from "../lib/motor";
import { Botao } from "../ui/Botao";

type Fase = "espera" | "plano" | "rodando" | "ok" | "pend" | "erro";
interface Linha {
  arquivo: string;
  fase: Fase;
  nome?: string;
  acao?: string;
  de?: string;
  para?: string;
  mudancas?: number;
  necessidades?: string[];
  faltam?: string[];
  msg?: string;
}
const ROTULO: Record<Fase, string> = { espera: "aguardando", plano: "conferindo", rodando: "instalando", ok: "instalado", pend: "com pendências", erro: "com erro" };
const SINAL: Record<Fase, string> = { espera: "…", plano: "…", rodando: "⏳", ok: "✓", pend: "⚠", erro: "✕" };
const SO_INFORMA = ["ja-atualizado", "mais-novo", "diferente"];

const descrever = (l: Linha) =>
  l.acao === "atualizado"
    ? `atualizado de v${l.de} para v${l.para}`
    : l.acao === "reinstalado"
      ? `reinstalado (v${l.para})`
      : l.acao === "ja-atualizado"
        ? `já está na versão v${l.para} e os arquivos são iguais: nada a fazer`
        : l.acao === "diferente"
          ? `mesma versão (v${l.para}), mas ${l.mudancas} arquivo(s) diferem do pacote: nada foi mexido`
          : l.acao === "mais-novo"
            ? `a versão instalada (v${l.de}) é mais nova que a do pacote (v${l.para}): mantida`
            : "instalado; já aparece na Central";

export function InstalarPacotes({ files, fromInbox, onClose, onDone }: { files: string[]; fromInbox?: boolean; onClose: () => void; onDone: () => void }) {
  const [linhas, setLinhas] = useState<Linha[]>(files.map((arquivo) => ({ arquivo, fase: "espera" })));
  const [rodando, setRodando] = useState(true);
  const andamento = useAndamentoDoMotor(rodando);
  const [lista] = useAutoAnimate();
  const mudar = (i: number, d: Partial<Linha>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...d } : l)));

  useEffect(() => {
    let cancelado = false;
    (async () => {
      for (let i = 0; i < files.length && !cancelado; i++) {
        const f = files[i];
        mudar(i, { fase: "plano" });
        const plano = await rodarMotor(["install", f, "-SoPlano"]).catch(() => null);
        if (!plano || plano.code !== 0) {
          mudar(i, { fase: "erro", msg: plano?.resultado?.erro || (plano?.out ?? "Não consegui ler o pacote.").split("\n").slice(-3).join(" ") });
          if (fromInbox) await concluirEntrada(f, false).catch(() => {});
          continue;
        }
        const r = plano.resultado ?? {};
        const base = { nome: r.nome, acao: r.acao, de: r.versaoAtual, para: r.versaoPacote, mudancas: r.mudancas };
        if (SO_INFORMA.includes(r.acao)) {
          mudar(i, { fase: "ok", ...base });
          if (fromInbox) await concluirEntrada(f, true).catch(() => {});
          continue;
        }
        const faltam: string[] = r.faltam ?? [];
        const necessidades: string[] = r.necessidades ?? [];
        mudar(i, { fase: "rodando", ...base, necessidades });
        const s = await rodarMotor(["install", f, ...(faltam.length ? ["-Sim"] : [])]).catch((e) => ({ code: 1, out: String(e), resultado: null }));
        const R = s.resultado;
        if (s.code === 0 && R?.ok)
          mudar(i, {
            fase: R.completo ? "ok" : "pend",
            faltam: R.pendencias ?? [],
            nome: R.nome ?? base.nome,
            acao: R.acao ?? base.acao,
            de: R.versaoAtual ?? base.de,
            para: R.versaoPacote ?? base.para,
            mudancas: R.mudancas ?? base.mudancas,
            necessidades,
          });
        else mudar(i, { fase: "erro", msg: erroDoMotor(s, 3) });
        if (fromInbox) await concluirEntrada(f, s.code === 0 && !!R?.ok).catch(() => {});
      }
      if (!cancelado) {
        setRodando(false);
        onDone();
      }
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Instala por cima mesmo quando o plano disse que nao precisava. */
  async function forcar(i: number) {
    const l = linhas[i];
    setRodando(true);
    mudar(i, { fase: "rodando", acao: "atualizado" });
    const s = await rodarMotor(["install", l.arquivo, "-Sim", "-Forcar"]).catch((e) => ({ code: 1, out: String(e), resultado: null }));
    const R = s.resultado;
    if (s.code === 0 && R?.ok) mudar(i, { fase: R.completo ? "ok" : "pend", faltam: R.pendencias ?? [], acao: "reinstalado", de: l.de, para: R.versaoPacote ?? l.para });
    else mudar(i, { fase: "erro", msg: erroDoMotor(s, 3) });
    setRodando(false);
    onDone();
  }

  return (
    <>
      <h3 className="sheet-title">Instalar ou atualizar</h3>
      <div className="group" ref={lista} role="list" aria-label="Pacotes" aria-live="polite">
        {linhas.map((l, i) => (
          <div key={l.arquivo} role="listitem" className="item inst">
            <span className={`st ${l.fase}`} aria-label={ROTULO[l.fase]} role="img">
              {SINAL[l.fase]}
            </span>
            <span className="grow">
              <b>{l.nome ?? l.arquivo.split("\\").pop()}</b>
              {l.fase === "rodando" && <span className="muted small"> · {l.acao === "atualizado" ? `atualizando de v${l.de} para v${l.para}` : "instalando"}</span>}
              {l.fase === "ok" && <span className="muted small"> · {descrever(l)}</span>}
              {l.fase === "ok" && SO_INFORMA.includes(l.acao ?? "") && !rodando && (
                <button className="linkish" style={{ marginLeft: 8 }} onClick={() => forcar(i)}>
                  {l.acao === "ja-atualizado" ? "Reinstalar" : "Atualizar mesmo assim"}
                </button>
              )}
              {l.fase === "pend" && <span className="muted small"> · copiado, mas faltou instalar: {(l.faltam ?? []).map(nomeDoRequisito).join(", ") || "um passo"}</span>}
              {l.fase === "erro" && <span className="err small"> · {l.msg}</span>}
              {(l.necessidades?.length ?? 0) > 0 && (
                <details className="necessidades">
                  <summary>O que este programa precisa</summary>
                  <ul>
                    {l.necessidades!.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </details>
              )}
            </span>
          </div>
        ))}
      </div>
      {rodando && (
        <div className="logbox" aria-live="polite" aria-label="Andamento">
          {andamento.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      )}
      <div className="row end">
        <Botao variant="primary" disabled={rodando} onClick={onClose}>
          {rodando ? "Aguarde…" : "Concluir"}
        </Botao>
      </div>
    </>
  );
}
