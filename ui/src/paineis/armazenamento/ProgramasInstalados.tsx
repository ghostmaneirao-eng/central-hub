// Programas instalados no Windows (`yee`): busca, lista com sombra de rolagem e "Abrir o desinstalador".
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { chamar } from "../../api";
import { formatarBytes } from "../../lib/projetos";
import { useSombraDeRolagem } from "../../lib/useSombraDeRolagem";
import { Botao } from "../../ui/Botao";
import { Icone } from "../../ui/Icones";

interface Programa {
  id: string;
  nome: string;
  editora?: string;
  tamanho: number;
}

export function ProgramasInstalados() {
  const [lista, setLista] = useState<Programa[] | null>(null);
  const [busca, setBusca] = useState("");
  const [confirmar, setConfirmar] = useState<Programa | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    chamar<Programa[]>("arm_programas")
      .then(setLista)
      .catch((e) => {
        setErro(String(e));
        setLista([]);
      });
  }, []);
  const sombra = useSombraDeRolagem(lista, busca);
  const filtrados = useMemo(() => (lista ?? []).filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase())), [lista, busca]);

  return (
    <div className="arm">
      {erro && (
        <p className="erro-box" role="alert">
          {erro}
        </p>
      )}
      <div className="arm-topo">
        <h3 className="arm-titulo">Programas instalados {lista && <span className="muted small">{lista.length}</span>}</h3>
        <span className={`arm-busca-wrap${busca ? " has-text" : ""}`}>
          <input className="arm-busca" type="search" placeholder="Buscar programa" aria-label="Buscar programa" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
          <AnimatePresence>
            {busca && (
              <motion.button
                type="button"
                className="arm-busca-x"
                aria-label="Limpar busca"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.1 }}
                onClick={() => setBusca("")}
              >
                {Icone.x}
              </motion.button>
            )}
          </AnimatePresence>
        </span>
      </div>
      {!lista && (
        <div className="arm-skel-lista">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="sk block" style={{ height: 40 }} />
          ))}
        </div>
      )}
      {lista && filtrados.length === 0 && <p className="muted">Nenhum programa encontrado.</p>}
      <div ref={sombra.ref} className={`${sombra.className} arm-prog-lista`} role="list" aria-label="Programas instalados">
        {filtrados.map((p) => (
          <div key={p.id} className="arm-prog-item" role="listitem">
            <div className="arm-prog-txt">
              <span className="arm-nome" title={p.nome}>
                {p.nome}
              </span>
              <span className="muted small">{p.editora || "Editora desconhecida"}</span>
            </div>
            <span className="muted small arm-prog-tam">{p.tamanho > 0 ? formatarBytes(p.tamanho) : "tamanho desconhecido"}</span>
            <Botao variant="secondary" size="sm" aria-label={`Desinstalar ${p.nome}`} onClick={() => setConfirmar(p)}>
              Desinstalar
            </Botao>
          </div>
        ))}
      </div>
      {confirmar && (
        <div className="arm-modal" role="dialog" aria-modal="true" aria-label="Confirmar">
          <div className="arm-modal-caixa glass-overlay">
            <b>Desinstalar {confirmar.nome}?</b>
            <p className="muted small">Vai abrir o desinstalador do próprio programa, que pede a confirmação dele.</p>
            <div className="arm-acoes-modal">
              <Botao variant="secondary" onClick={() => setConfirmar(null)}>
                Cancelar
              </Botao>
              <Botao
                variant="danger"
                onClick={() => {
                  const id = confirmar.id;
                  setConfirmar(null);
                  chamar("arm_desinstalar_programa", { id }).catch((e) => setErro(String(e)));
                }}
              >
                Abrir o desinstalador
              </Botao>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
