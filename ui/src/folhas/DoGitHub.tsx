// Secao "Do GitHub" da folha Adicionar: o que esta publicado no repositorio privado, com instalar e atualizar.
import { useCallback, useEffect, useState } from "react";
import { erroDoMotor, rodarMotor, useAndamentoDoMotor } from "../lib/motor";
import { Botao } from "../ui/Botao";
import { Cena } from "../detalhe/apresentacao/Cenas";
import { APRESENTACOES } from "../detalhe/apresentacao/conteudo";
import "../detalhe/apresentacao/apresentacao.css";

interface Publicado {
  id: string;
  nome: string;
  versao: string;
  instalada: string;
  estado: "instalar" | "atualizar" | "em-dia";
}
export interface Loja {
  ok: boolean;
  erro?: string;
  conectar?: boolean;
  repo?: string;
  central?: { versao: string; instalada: string; atualizar: boolean } | null;
  apps?: Publicado[];
}

/** Linhas da lista: a Central (so quando ha versao nova) e depois os programas, o que pede acao primeiro. */
export function linhasDaLoja(l: Loja): Publicado[] {
  const ordem = { atualizar: 0, instalar: 1, "em-dia": 2 };
  const central: Publicado[] = l.central?.atualizar ? [{ id: "central", nome: "Central", versao: l.central.versao, instalada: l.central.instalada, estado: "atualizar" }] : [];
  return [...central, ...[...(l.apps ?? [])].sort((a, b) => ordem[a.estado] - ordem[b.estado])];
}

export function DoGitHub({ onMudou }: { onMudou: () => void }) {
  const [loja, setLoja] = useState<Loja | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const andamento = useAndamentoDoMotor(ocupado != null);

  const verificar = useCallback(async () => {
    setLoja(null);
    const r = await rodarMotor<Loja>(["loja", "-Json"]).catch((e) => ({ code: 1, out: String(e), resultado: null }));
    setLoja(r.resultado ?? { ok: false, erro: erroDoMotor(r, 3, "Não consegui consultar o GitHub.") });
  }, []);

  useEffect(() => {
    verificar();
  }, [verificar]);

  async function instalar(id: string) {
    setOcupado(id);
    setErro("");
    const r = await rodarMotor(["loja-instalar", id, "-Sim"]).catch((e) => ({ code: 1, out: String(e), resultado: null }));
    setOcupado(null);
    if (!(r.code === 0 && r.resultado?.ok)) setErro(erroDoMotor(r, 3, "Não consegui instalar."));
    else if (r.resultado.completo === false) setErro(`Copiado, mas faltou instalar: ${(r.resultado.pendencias ?? []).join(", ") || "um passo"}.`);
    onMudou();
    verificar();
  }

  const linhas = loja?.ok ? linhasDaLoja(loja) : [];

  return (
    <>
      <h4 className="inst-h">
        Do GitHub {linhas.some((l) => l.estado === "atualizar") && <em>{linhas.filter((l) => l.estado === "atualizar").length}</em>}
      </h4>
      {loja == null && <div className="sk block" />}
      {loja && !loja.ok && (
        <p className="muted small" role="alert">
          {loja.erro}
        </p>
      )}
      {linhas.length > 0 && (
        <div className="group" role="list" aria-label="Programas publicados">
          {linhas.map((a) => (
            <div key={a.id} role="listitem" className="item">
              <span className="grow">
                <b>{a.nome}</b>
                <span className="muted small"> · {a.estado === "atualizar" ? `v${a.instalada} → v${a.versao}` : `v${a.versao}`}</span>
                {APRESENTACOES[a.id] && (
                  <details className="loja-previa">
                    <summary className="linkish small">O que ele faz</summary>
                    <p className="muted small">{APRESENTACOES[a.id].resumo}</p>
                    <Cena id={a.id} />
                  </details>
                )}
              </span>
              {ocupado === a.id ? (
                <span className="muted small">Instalando…</span>
              ) : a.estado === "em-dia" ? (
                <span className="muted small">Em dia</span>
              ) : (
                <Botao variant={a.estado === "atualizar" ? "primary" : "secondary"} disabled={ocupado != null} onClick={() => instalar(a.id)}>
                  {a.estado === "atualizar" ? "Atualizar" : "Instalar"}
                </Botao>
              )}
            </div>
          ))}
        </div>
      )}
      {ocupado && (
        <div className="logbox" aria-live="polite" aria-label="Andamento">
          {andamento.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      )}
      {erro && (
        <p className="muted small" role="alert">
          {erro}
        </p>
      )}
      {loja && (
        <button className="linkish" disabled={ocupado != null} onClick={verificar}>
          Verificar de novo
        </button>
      )}
    </>
  );
}
