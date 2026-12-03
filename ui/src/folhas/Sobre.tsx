// Folha Sobre a Central (`xW`): versao, para que serve, quem fez, programas e desinstalar a Central
// (so aparece se o desinstalador pode rodar). O cracha 3D fica ao lado (CrachaDaCentral).
import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";
import { chamar } from "../api";
import { EngrenagemMetalica } from "../efeitos/EngrenagemMetalica";
import type { Projeto } from "../lib/projetos";
import { Botao } from "../ui/Botao";

export function Sobre({ projects, onClose }: { projects: Projeto[]; onClose: () => void }) {
  const [versao, setVersao] = useState("");
  const [podeDesinstalar, setPodeDesinstalar] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [abrindo, setAbrindo] = useState(false);

  useEffect(() => {
    getVersion()
      .then(setVersao)
      .catch(() => {});
    chamar("central_pode_desinstalar")
      .then(() => setPodeDesinstalar("ok"))
      .catch((e) => setPodeDesinstalar(String(e)));
  }, []);

  return (
    <>
      <div className="sobre-topo">
        <EngrenagemMetalica className="sobre-gear" />
        <div>
          <h3 className="sheet-title">Central</h3>
          <p className="muted small">{versao ? `Versão ${versao}` : "Versão não disponível"}</p>
        </div>
      </div>
      <h4 className="inst-h">Para que serve</h4>
      <p className="muted">
        A Central é o lugar único dos seus programas: instala cada um por um pacote <b>.mrl</b>, abre, liga e desliga, mostra o que está rodando, limpa o espaço que sobra e desinstala sem deixar rastro. Nada de procurar pasta ou digitar comando.
      </p>
      <h4 className="inst-h">Quem fez</h4>
      <div className="group">
        <div className="item">
          <span className="grow">
            <b>@mais_um_murilo</b>
            <span className="muted small"> · criador da Central</span>
          </span>
        </div>
        <div className="item">
          <span className="grow muted small">Instagram do criador</span>
        </div>
      </div>
      <h4 className="inst-h">Programas {projects.length > 0 && <em>{projects.length}</em>}</h4>
      {projects.length === 0 && <p className="muted small">Nenhum programa instalado ainda.</p>}
      {projects.length > 0 && (
        <div className="group" role="list" aria-label="Programas da Central">
          {projects.map((p) => (
            <div key={p.id} role="listitem" className="item sobre-prog">
              <span className="grow">
                <b>{p.name}</b>
                <span className="muted small sobre-desc">{p.description || "Sem descrição ainda."}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <h4 className="inst-h">Desinstalar a Central</h4>
      {podeDesinstalar === "ok" && (
        <p className="muted small">
          Apaga a Central, os apps instalados por ela, os atalhos, os arquivos baixados e os registros: uma limpeza completa. Abre uma página de desinstalação para você confirmar.
        </p>
      )}
      {podeDesinstalar && podeDesinstalar !== "ok" && (
        <p className="muted small" role="status">
          {podeDesinstalar}
        </p>
      )}
      {erro && (
        <p className="erro-box" role="alert">
          {erro}
        </p>
      )}
      <div className="row end">
        {podeDesinstalar === "ok" && (
          <Botao
            variant="danger"
            disabled={abrindo}
            onClick={async () => {
              setErro("");
              setAbrindo(true);
              try {
                await chamar("central_desinstalar");
              } catch (e) {
                setErro(String(e));
                setAbrindo(false);
              }
            }}
          >
            {abrindo ? "Abrindo…" : "Desinstalar a Central…"}
          </Botao>
        )}
        <Botao variant="secondary" onClick={onClose}>
          Fechar
        </Botao>
      </div>
    </>
  );
}
