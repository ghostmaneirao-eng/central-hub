// Folha Instalar/Adicionar (`_N`): escolher ou soltar um .mrl, pacotes esperando na Entrada e os programas
// instalados por pacote (com desinstalar segurando o botao).
import { useEffect, useState } from "react";
import { erroDoMotor, rodarMotor } from "../lib/motor";
import { escolherPacotes, raizDaCentral, varrerEntrada } from "../lib/projetos";
import { Botao } from "../ui/Botao";
import { Icone } from "../ui/Icones";
import { DoGitHub } from "./DoGitHub";

interface Instalado {
  id: string;
  nome: string;
  versao?: string;
}
const nomeDoArquivo = (p: string) => p.split("\\").pop() ?? p;

export function Instalar({ onClose, onPick }: { onClose: () => void; onPick: (files: string[]) => void }) {
  const [entrada, setEntrada] = useState<string[] | null>(null);
  const [raiz, setRaiz] = useState("");
  const [instalados, setInstalados] = useState<Instalado[] | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  const carregarInstalados = () =>
    rodarMotor(["list", "-Json"])
      .then((r) =>
        setInstalados(
          (r.resultado?.apps ?? [])
            .filter((a: { estado?: unknown }) => a.estado)
            .map((a: { id: string; nome: string; estado?: { versao?: string } }) => ({ id: a.id, nome: a.nome, versao: a.estado?.versao })),
        ),
      )
      .catch(() => setInstalados([]));

  useEffect(() => {
    varrerEntrada()
      .then(setEntrada)
      .catch(() => setEntrada([]));
    raizDaCentral()
      .then(setRaiz)
      .catch(() => {});
    carregarInstalados();
  }, []);

  async function remover(id: string) {
    setConfirmando(null);
    setRemovendo(id);
    setErro("");
    const r = await rodarMotor(["desinstalar-app", id, "-Sim"]).catch((e) => ({ code: 1, out: String(e), resultado: null }));
    setRemovendo(null);
    if (!(r.code === 0 && r.resultado?.ok)) setErro(erroDoMotor(r, 3, "Não consegui desinstalar."));
    carregarInstalados();
  }

  return (
    <>
      <h3 className="sheet-title">Instalar</h3>
      <p className="muted">
        Um pacote <b>.mrl</b> traz um programa inteiro dentro de um arquivo. A Central desempacota e instala na pasta dela, sozinha: não pergunta nada e traz o que o programa precisar.
      </p>
      <div className="inst-drop">
        <span className="tile big ghost">{Icone.pkgIn}</span>
        <b>Solte o pacote .mrl nesta janela</b>
        <span className="muted small">ou</span>
        <Botao
          variant="primary"
          onClick={async () => {
            const f = await escolherPacotes();
            if (f.length) onPick(f);
          }}
        >
          Escolher arquivo…
        </Botao>
      </div>
      <DoGitHub onMudou={carregarInstalados} />
      <h4 className="inst-h">Na pasta Entrada {entrada && entrada.length > 0 && <em>{entrada.length}</em>}</h4>
      {entrada == null && <div className="sk block" />}
      {entrada && entrada.length === 0 && (
        <p className="muted small">
          Nada esperando. Coloque pacotes na pasta <code>Entrada</code> e eles aparecem aqui.
        </p>
      )}
      {entrada && entrada.length > 0 && (
        <div className="group" role="list" aria-label="Pacotes na caixa de entrada">
          {entrada.map((f) => (
            <div key={f} role="listitem" className="item">
              <span className="grow" title={f}>
                <b>{nomeDoArquivo(f)}</b>
              </span>
              <Botao variant="secondary" onClick={() => onPick([f])}>
                Instalar
              </Botao>
            </div>
          ))}
          {entrada.length > 1 && (
            <div className="row end">
              <Botao variant="primary" onClick={() => onPick(entrada)}>
                Instalar todos
              </Botao>
            </div>
          )}
        </div>
      )}
      <h4 className="inst-h">Instalados por pacote {instalados && instalados.length > 0 && <em>{instalados.length}</em>}</h4>
      {instalados == null && <div className="sk block" />}
      {instalados && instalados.length === 0 && <p className="muted small">Nenhum programa instalado por pacote ainda.</p>}
      {instalados && instalados.length > 0 && (
        <div className="group" role="list" aria-label="Programas instalados por pacote">
          {instalados.map((a) => (
            <div key={a.id} role="listitem" className="item">
              <span className="grow">
                <b>{a.nome}</b>
                {a.versao && <span className="muted small"> · v{a.versao}</span>}
              </span>
              {removendo === a.id ? (
                <span className="muted small">Desinstalando…</span>
              ) : confirmando === a.id ? (
                <>
                  <Botao variant="secondary" onClick={() => setConfirmando(null)}>
                    Não
                  </Botao>
                  <Botao variant="danger" hold={500} aria-label={`Remover tudo de ${a.nome} (segure para confirmar)`} onClick={() => remover(a.id)}>
                    Remover tudo
                  </Botao>
                </>
              ) : (
                <Botao variant="danger" aria-label={`Desinstalar ${a.nome}`} disabled={removendo != null} onClick={() => setConfirmando(a.id)}>
                  Desinstalar
                </Botao>
              )}
            </div>
          ))}
        </div>
      )}
      {erro && (
        <p className="muted small" role="alert">
          {erro}
        </p>
      )}
      <p className="muted small inst-nota">
        Os programas ficam em <code>{raiz ? raiz + "\\Apps" : "a pasta Apps da Central"}</code>. Desinstalar apaga tudo o que a instalação criou (pasta, atalhos, registro e o que ela trouxe); o que já era do seu PC não é mexido.
      </p>
      <p className="muted small inst-nota">Para desinstalar a própria Central, clique na engrenagem no canto de cima (Sobre a Central).</p>
      <div className="row end">
        <Botao variant="secondary" onClick={onClose}>
          Fechar
        </Botao>
      </div>
    </>
  );
}
