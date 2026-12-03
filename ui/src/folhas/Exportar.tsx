// Folha Exportar para compartilhar (`Tne`): escolhe os apps da pasta Apps, opcoes do pacote (instalador de um
// arquivo so, pacote completo, backup com dados), pasta de saida e a checagem do PC (doctor). Roda
// `pack` no motor mostrando o log e, no fim, o arquivo para mandar.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useEffect, useState } from "react";
import { erroDoMotor, nomeDoRequisito, rodarMotor, useAndamentoDoMotor } from "../lib/motor";
import { abrirPasta, escolherPasta, formatarBytes, type Projeto } from "../lib/projetos";
import { Botao } from "../ui/Botao";

interface Check {
  nome: string;
  estado: string;
  detalhe: string;
  como?: string;
}
interface Pronto {
  pasta: string;
  instalador?: { arquivo: string; tamanho: number; tipo: string };
  pacotes?: string[];
  bloqueados?: string[];
}

export function Exportar({ projects, onClose }: { projects: Projeto[]; onClose: () => void }) {
  const [motivo, setMotivo] = useState<Record<string, string> | null>(null);
  const [tamanhos, setTamanhos] = useState<Record<string, number>>({});
  const [marcados, setMarcados] = useState(new Set<string>());
  const [umArquivo, setUmArquivo] = useState(true);
  const [completo, setCompleto] = useState(false);
  const [comDados, setComDados] = useState(false);
  const [saida, setSaida] = useState("");
  const [fase, setFase] = useState<"escolher" | "rodando" | "pronto" | "erro">("escolher");
  const [pronto, setPronto] = useState<Pronto | null>(null);
  const [erro, setErro] = useState("");
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [verChecks, setVerChecks] = useState(false);
  const [lista] = useAutoAnimate();
  const andamento = useAndamentoDoMotor(fase === "rodando");

  useEffect(() => {
    (async () => {
      const r = (await rodarMotor(["list", "-Json"]).catch(() => null))?.resultado;
      const naPasta = new Set<string>((r?.apps ?? []).map((a: { id: string }) => a.id));
      const comp: Record<string, { tamanho?: number; compartilhavel?: boolean; aviso?: string }> = Object.fromEntries((r?.compartilhaveis ?? []).map((c: { id: string }) => [c.id, c]));
      setTamanhos(Object.fromEntries(Object.entries(comp).map(([id, c]) => [id, Number(c.tamanho) || 0])));
      const m: Record<string, string> = {};
      for (const p of projects)
        m[p.id] = !naPasta.has(p.id) ? "Fora da pasta Apps: não é exportado." : comp[p.id]?.compartilhavel === false ? comp[p.id].aviso || "Marcado como não compartilhável." : "";
      setMotivo(m);
      setMarcados(new Set(Object.keys(m).filter((k) => m[k] === "")));
      const d = await rodarMotor(["doctor", "-Json"]).catch(() => null);
      setChecks(d?.resultado?.itens ?? null);
    })();
  }, [projects]);

  const alternar = (id: string) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const total = projects.filter((p) => marcados.has(p.id)).reduce((s, p) => s + (tamanhos[p.id] ?? 0), 0);

  async function criar() {
    setFase("rodando");
    setErro("");
    const args = ["pack", "-Apps", [...marcados].join(",")];
    if (umArquivo) args.push("-Instalador");
    if (completo) args.push("-Completo");
    if (comDados) args.push("-ComDados");
    if (saida) args.push("-Saida", saida);
    const r = await rodarMotor<Pronto & { ok?: boolean; erro?: string }>(args).catch((e) => ({ code: 1, out: String(e), resultado: null }));
    if (r.code === 0 && r.resultado?.ok) {
      setPronto(r.resultado);
      setFase("pronto");
    } else {
      setErro(erroDoMotor(r, 4, "Não consegui criar o pacote."));
      setFase("erro");
    }
  }

  const atencao = (checks ?? []).filter((c) => c.estado === "erro" || c.estado === "aviso");
  const win11 = checks?.find((c) => c.nome === "Windows")?.detalhe.includes("Windows 11");

  return (
    <>
      <h3 className="sheet-title">Exportar para compartilhar</h3>
      {fase === "escolher" && (
        <>
          <p className="muted">
            Escolha o que vai no pacote. Quem receber dá dois cliques em <b>launcher_central.exe</b> e já fica tudo pronto: a Central e só os apps escolhidos. Suas configurações, histórico, chaves e senhas <b>nunca</b> vão junto.
          </p>
          {!motivo && <div className="sk block" />}
          <div ref={lista} role="list" aria-label="Apps para exportar">
            {motivo &&
              projects.map((p) => {
                const requer = (p.pacote as { requer?: string[] } | undefined)?.requer ?? [];
                return (
                  <label key={p.id} role="listitem" className={`item pk${motivo[p.id] ? " off" : ""}`}>
                    <input type="checkbox" disabled={!!motivo[p.id]} checked={marcados.has(p.id)} onChange={() => alternar(p.id)} />
                    <span className="tile mini sm" style={{ background: "var(--surface2)" }}>
                      <span className="glyph">{p.glyph}</span>
                    </span>
                    <span className="grow">
                      <b>{p.name}</b>
                      {motivo[p.id] && <span className="muted small"> · {motivo[p.id]}</span>}
                      {!motivo[p.id] && requer.length > 0 && <span className="muted small"> · precisa de {requer.map(nomeDoRequisito).join(", ")}</span>}
                    </span>
                    <span className="muted">{motivo[p.id] ? "" : tamanhos[p.id] == null ? "…" : formatarBytes(tamanhos[p.id])}</span>
                  </label>
                );
              })}
          </div>
          <label className="item">
            <input type="checkbox" checked={umArquivo} onChange={(e) => setUmArquivo(e.target.checked)} />
            <span className="grow">
              <b>Um arquivo só</b> <span className="muted small">· cria o launcher_central.exe (sem isso, só os pacotes .mrl)</span>
            </span>
          </label>
          <label className="item">
            <input type="checkbox" checked={completo || comDados} disabled={comDados} onChange={(e) => setCompleto(e.target.checked)} />
            <span className="grow">
              <b>Pacote completo</b> <span className="muted small">· leva as dependências prontas (node_modules): guarda o app inteiro e reinstala sem internet</span>
            </span>
          </label>
          <label className="item">
            <input type="checkbox" checked={comDados} onChange={(e) => setComDados(e.target.checked)} />
            <span className="grow">
              <b>Backup com os meus dados</b>{" "}
              <span className="muted small">
                · leva também suas configurações. Guarde só com você (PC ou Drive): <b>não compartilhe</b>
              </span>
            </span>
          </label>
          <div className="row gap">
            <span className="grow muted small" title={saida}>
              Salvar em: {saida || "Área de trabalho \\ Central-Pacote"}
            </span>
            <Botao
              variant="secondary"
              onClick={async () => {
                const d = await escolherPasta();
                if (d) setSaida(d);
              }}
            >
              Escolher pasta
            </Botao>
          </div>
          <div className="compat">
            <button className="linkish" onClick={() => setVerChecks((v) => !v)}>
              {checks == null ? "Verificando este PC…" : atencao.length === 0 ? `✓ Este PC está pronto${win11 ? " (Windows 11)" : ""}` : `⚠ ${atencao.length} ponto(s) de atenção neste PC`} · detalhes
            </button>
            {verChecks && checks && (
              <div className="checks">
                {checks.map((c) => (
                  <div key={c.nome} className={`chk ${c.estado}`}>
                    <i />
                    <span>
                      <b>{c.nome}</b> {c.detalhe}
                      {c.como && <em> → {c.como}</em>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="row end">
            <Botao variant="secondary" onClick={onClose}>
              Cancelar
            </Botao>
            <Botao variant="primary" disabled={!motivo || marcados.size === 0} onClick={criar}>
              Criar pacote {total > 0 ? `· ~${formatarBytes(total)}` : ""}
            </Botao>
          </div>
        </>
      )}
      {fase === "rodando" && (
        <>
          <p className="muted">Empacotando… (confere cada arquivo e procura segredos antes de incluir)</p>
          <div className="logbox" aria-live="polite" aria-label="Andamento">
            {andamento.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        </>
      )}
      {fase === "pronto" && pronto && (
        <>
          <p>
            <b>Pronto!</b> {pronto.instalador ? "Mande o arquivo abaixo para quem for instalar:" : "Pacotes criados:"}
          </p>
          <div className="group">
            {pronto.instalador && (
              <div className="item">
                <span className="grow">
                  <b>{pronto.instalador.arquivo.split("\\").pop()}</b>{" "}
                  <span className="muted small">
                    · {formatarBytes(pronto.instalador.tamanho)} · {pronto.instalador.tipo === "exe" ? "instalador de um arquivo só" : "zip com Instalar.bat"}
                  </span>
                </span>
              </div>
            )}
            {(pronto.pacotes ?? []).map((a) => (
              <div key={a} className="item">
                <span className="grow muted small">{a.split("\\").pop()}</span>
              </div>
            ))}
          </div>
          {(pronto.bloqueados ?? []).length > 0 && <p className="err">Bloqueados por conterem segredos: {pronto.bloqueados!.join(", ")}.</p>}
          <p className="muted small">
            Se o Windows avisar “Windows protegeu seu PC”: <b>Mais informações → Executar assim mesmo</b> (o arquivo não tem assinatura digital paga). Para dar mais apps depois: soltar o arquivo <b>.capp</b> na janela da Central.
          </p>
          <div className="row end">
            <Botao variant="secondary" onClick={onClose}>
              Fechar
            </Botao>
            <Botao variant="primary" onClick={() => abrirPasta(pronto.pasta)}>
              Abrir pasta
            </Botao>
          </div>
        </>
      )}
      {fase === "erro" && (
        <>
          <p className="err">{erro}</p>
          <div className="row end">
            <Botao variant="secondary" onClick={onClose}>
              Fechar
            </Botao>
            <Botao variant="primary" onClick={() => setFase("escolher")}>
              Voltar
            </Botao>
          </div>
        </>
      )}
    </>
  );
}
