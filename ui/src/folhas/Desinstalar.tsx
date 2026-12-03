// Folha Desinstalar (`wne`): previa agrupada (arquivos, o que os scripts instalaram, sistema), itens usados
// por outros apps desmarcados, confirmacao segurando o botao, e o relatorio do que foi feito.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { chamar } from "../api";
import { EASE_PAGINA } from "../lib/movimento";
import { formatarBytes, previaDesinstalar, type Projeto } from "../lib/projetos";
import { Botao } from "../ui/Botao";
import { Icone } from "../ui/Icones";

interface ItemPrevia {
  kind: string;
  value: string;
  label: string;
  detail: string;
  source?: string;
  size: number;
  exists: boolean;
  checked: boolean;
  shared_by: string[];
}
const chave = (i: { kind: string; value: string }) => `${i.kind}|${i.value}`;
const GRUPOS = [
  { title: "Arquivos e pastas", hint: "O app e seus dados", kinds: ["folder", "dir", "file"] },
  { title: "Instalado via CMD / PowerShell", hint: "Pacotes e programas que os scripts do app instalaram", kinds: ["pip", "winget", "npm", "ollama"] },
  { title: "Sistema", hint: "Inicialização automática e tarefas agendadas", kinds: ["run", "task"] },
];

export function Desinstalar({ project: p, others, onClose, onRemoved }: { project: Projeto; others: string[]; onClose: () => void; onRemoved: () => void }) {
  const [previa, setPrevia] = useState<ItemPrevia[] | null>(null);
  const [marcados, setMarcados] = useState(new Set<string>());
  const [fase, setFase] = useState<"list" | "confirm" | "busy" | "done">("list");
  const [resultado, setResultado] = useState<{ trashed: boolean; log: string[] } | null>(null);
  const [erro, setErro] = useState("");
  const [lista] = useAutoAnimate();

  useEffect(() => {
    previaDesinstalar(p, others)
      .then((v) => {
        const itens = v as unknown as ItemPrevia[];
        setPrevia(itens);
        setMarcados(new Set(itens.filter((i) => i.exists && i.checked).map(chave)));
      })
      .catch((e) => setErro(String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, others.join("|")]);

  const existem = useMemo(() => (previa ?? []).filter((i) => i.exists), [previa]);
  const omitidos = (previa ?? []).length - existem.length;
  const selecionados = existem.filter((i) => marcados.has(chave(i)));
  const total = selecionados.reduce((s, i) => s + i.size, 0);
  const alternar = (i: ItemPrevia) => {
    if (i.kind === "folder") return;
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(chave(i))) n.delete(chave(i));
      else n.add(chave(i));
      return n;
    });
  };

  async function desinstalar() {
    setFase("busy");
    try {
      const r = await chamar<{ trashed: boolean; log: string[] }>("uninstall_project", { path: p.path, sel: selecionados.map((i) => ({ kind: i.kind, value: i.value })) });
      setResultado(r);
      setFase("done");
      if (r.trashed) onRemoved();
    } catch (e) {
      setErro(String(e));
      setFase("list");
    }
  }

  if (fase === "done" && resultado)
    return (
      <>
        <div className="big-icon ok">{Icone.check}</div>
        <h3 className="sheet-title center">{resultado.trashed ? `${p.name} desinstalado` : "Desinstalação incompleta"}</h3>
        <ul className="log-list">
          {resultado.log.map((l, i) => (
            <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 7) * 0.04, duration: 0.25, ease: EASE_PAGINA }}>
              {Icone.check}
              <span>{l}</span>
            </motion.li>
          ))}
        </ul>
        <div className="row end">
          <Botao variant="primary" onClick={onClose}>
            Concluir
          </Botao>
        </div>
      </>
    );

  return (
    <>
      <div className="big-icon danger">{Icone.warn}</div>
      <h3 className="sheet-title center">Desinstalar {p.name}?</h3>
      <p className="muted center">Veja tudo que será removido. Itens usados por outros apps vêm desmarcados.</p>
      {erro && <p className="err">{erro}</p>}
      {!previa && !erro && <div className="sk block tall" />}
      <div ref={lista} className="groups">
        {previa &&
          GRUPOS.map((g) => {
            const doGrupo = existem.filter((i) => g.kinds.includes(i.kind));
            if (!doGrupo.length) return null;
            return (
              <section key={g.title} className="ugroup">
                <header>
                  <h4>{g.title}</h4>
                  <span className="muted">{g.hint}</span>
                </header>
                {doGrupo.map((i) => (
                  <label key={chave(i)} className={`urow${marcados.has(chave(i)) ? " on" : ""}${i.kind === "folder" ? " locked" : ""}`}>
                    <input type="checkbox" checked={marcados.has(chave(i))} disabled={i.kind === "folder"} onChange={() => alternar(i)} />
                    <span className="ubody">
                      <b>{i.label}</b>
                      <span className="muted">
                        {i.detail}
                        {i.source && (
                          <>
                            {" "}
                            · detectado em <code>{i.source}</code>
                          </>
                        )}
                      </span>
                      {i.shared_by.length > 0 && <span className="badge warn">Também usado por: {i.shared_by.join(", ")}</span>}
                    </span>
                    <span className="usize">{i.size > 0 ? formatarBytes(i.size) : ""}</span>
                  </label>
                ))}
              </section>
            );
          })}
        {previa && existem.length > 0 && omitidos > 0 && (
          <p className="muted center small">
            {omitidos} {omitidos === 1 ? "item já não existe" : "itens já não existem"} e foram omitidos.
          </p>
        )}
      </div>
      {p.keep.length > 0 && (
        <div className="keep">
          <h4>{Icone.shield} Não será removido</h4>
          <ul>
            {p.keep.map((k, i) => (
              <li key={i}>{k}</li>
            ))}
          </ul>
        </div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {fase === "confirm" ? (
          <motion.div key="c" className="confirm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_PAGINA } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            <p>
              <b>Tem certeza?</b> {selecionados.length} {selecionados.length === 1 ? "item será removido" : "itens serão removidos"}. A pasta do app vai para a Lixeira; o restante não pode ser desfeito.
            </p>
            <div className="row end">
              <Botao variant="secondary" onClick={() => setFase("list")}>
                Voltar
              </Botao>
              <Botao variant="danger" hold={500} onClick={desinstalar}>
                {Icone.trashSm}Sim, desinstalar
              </Botao>
            </div>
          </motion.div>
        ) : (
          <motion.div key="l" className="row end" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            <span className="muted grow">
              {selecionados.length} selecionados · {formatarBytes(total)}
            </span>
            <Botao variant="secondary" onClick={onClose} disabled={fase === "busy"}>
              Cancelar
            </Botao>
            <Botao variant="danger" disabled={!previa || fase === "busy" || selecionados.length === 0} onClick={() => setFase("confirm")}>
              {fase === "busy" ? "Removendo…" : "Desinstalar"}
            </Botao>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
