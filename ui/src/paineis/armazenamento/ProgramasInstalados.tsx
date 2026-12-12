// Programas instalados no Windows: busca, ordem por tamanho (ou nome) com barra proporcional, e
// "Abrir o desinstalador". A lista se atualiza sozinha quando a Central volta ao foco depois do desinstalador.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { formatarBytes } from "../../lib/projetos";
import { useSombraDeRolagem } from "../../lib/useSombraDeRolagem";
import { Botao } from "../../ui/Botao";
import { Icone } from "../../ui/Icones";
import { Barra } from "./AnaliseDoDisco";
import { Confirmar } from "./Confirmar";

interface Programa {
  id: string;
  nome: string;
  editora?: string;
  tamanho: number;
}

/** Maior primeiro; sem tamanho conhecido vai para o fim, em ordem alfabetica. */
export function ordenarProgramas(l: Programa[], por: "tamanho" | "nome") {
  const nome = (a: Programa, b: Programa) => a.nome.localeCompare(b.nome, "pt-BR");
  return [...l].sort(por === "nome" ? nome : (a, b) => (b.tamanho > 0 ? 1 : 0) - (a.tamanho > 0 ? 1 : 0) || b.tamanho - a.tamanho || nome(a, b));
}

export function ProgramasInstalados() {
  const [lista, setLista] = useState<Programa[] | null>(null);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<"tamanho" | "nome">("tamanho");
  const [confirmar, setConfirmar] = useState<Programa | null>(null);
  const [erro, setErro] = useState("");
  const desinstalando = useRef(false);

  const ler = useCallback(() => {
    chamar<Programa[]>("arm_programas")
      .then((l) => {
        setLista(l);
        setErro("");
      })
      .catch((e) => {
        setErro(String(e));
        setLista((x) => x ?? []);
      });
  }, []);
  useEffect(ler, [ler]);
  // depois de abrir um desinstalador, a volta para a Central rele a lista (o programa sai dela)
  useEffect(() => {
    const voltou = () => {
      if (desinstalando.current && !document.hidden) {
        desinstalando.current = false;
        ler();
      }
    };
    window.addEventListener("focus", voltou);
    document.addEventListener("visibilitychange", voltou);
    return () => {
      window.removeEventListener("focus", voltou);
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [ler]);

  const sombra = useSombraDeRolagem(lista, busca);
  const filtrados = useMemo(() => ordenarProgramas((lista ?? []).filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase())), ordem), [lista, busca, ordem]);
  const maior = Math.max(1, ...(lista ?? []).map((p) => p.tamanho));
  const totalConhecido = (lista ?? []).reduce((s, p) => s + Math.max(0, p.tamanho), 0);

  return (
    <div className="arm otz-progs">
      {erro && (
        <p className="erro-box" role="alert">
          {erro}
        </p>
      )}
      <div className="arm-topo">
        <h3 className="arm-titulo">
          {lista ? `${lista.length} programas` : "Programas"} {lista && <span className="muted small">{formatarBytes(totalConhecido)}</span>}
        </h3>
        <div className="otz-progs-ctrl">
          <div className="otz-seg" role="radiogroup" aria-label="Ordenar">
            {(["tamanho", "nome"] as const).map((o) => (
              <button key={o} role="radio" aria-checked={ordem === o} className={ordem === o ? "on" : ""} onClick={() => setOrdem(o)}>
                {ordem === o && <motion.span layoutId="otz-seg-pill" className="otz-seg-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span>{o === "tamanho" ? "Maiores" : "A–Z"}</span>
              </button>
            ))}
          </div>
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
        <AnimatePresence initial={false}>
          {filtrados.map((p, k) => (
            <motion.div
              key={p.id}
              layout="position"
              className="arm-prog-item otz-prog-item otz-hover-acoes"
              role="listitem"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.22, delay: Math.min(k, 12) * 0.015 } }}
              exit={{ opacity: 0, x: -12, transition: { duration: 0.18 } }}
            >
              <div className="arm-prog-txt">
                <span className="arm-nome" title={p.nome}>
                  {p.nome}
                </span>
                <span className="muted small">{p.editora || "Editora desconhecida"}</span>
              </div>
              <div className="otz-prog-tam">
                <span className="muted small">{p.tamanho > 0 ? formatarBytes(p.tamanho) : "tamanho desconhecido"}</span>
                {p.tamanho > 0 && <Barra pct={(p.tamanho / maior) * 100} cor="var(--azul)" atraso={Math.min(k, 12) * 0.015} />}
              </div>
              <Botao variant="secondary" size="sm" aria-label={`Desinstalar ${p.nome}`} onClick={() => setConfirmar(p)}>
                Desinstalar
              </Botao>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Confirmar
        aberto={!!confirmar}
        titulo={confirmar ? `Desinstalar ${confirmar.nome}?` : "Desinstalar?"}
        confirmar="Abrir o desinstalador"
        onCancelar={() => setConfirmar(null)}
        onConfirmar={() => {
          if (!confirmar) return;
          const id = confirmar.id;
          setConfirmar(null);
          desinstalando.current = true;
          chamar("arm_desinstalar_programa", { id }).catch((e) => {
            desinstalando.current = false;
            setErro(String(e));
          });
        }}
      >
        <p className="muted small">Vai abrir o desinstalador do próprio programa, que pede a confirmação dele. Quando você voltar para a Central, a lista se atualiza.</p>
      </Confirmar>
    </div>
  );
}
