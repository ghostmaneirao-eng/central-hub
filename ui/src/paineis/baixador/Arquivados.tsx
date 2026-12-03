// Arquivados do Baixador (`ute`): links guardados para depois, em pastas; marcar, mover e baixar em lote.
import { AnimatePresence } from "motion/react";
import { useMemo, useState } from "react";
import { useTema } from "../../lib/tema";
import { Botao } from "../../ui/Botao";
import { Folha } from "../../ui/Folha";
import { Desenho, Icone } from "../../ui/Icones";
import { ListaAnimada } from "../../ui/ListaAnimada";
import { linhaDoItem, type Biblioteca, type ItemArquivado } from "./formato";
import { LinhaDoVideo } from "./LinhaDoVideo";

interface Props {
  lib: Biblioteca;
  setLib: (f: (b: Biblioteca) => Biblioteca) => void;
  baixar: (itens: ItemArquivado[]) => void;
}

export function Arquivados({ lib, setLib, baixar }: Props) {
  const tema = useTema();
  const [filtro, setFiltro] = useState("todos");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [novaPasta, setNovaPasta] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [movendo, setMovendo] = useState<string[] | null>(null);
  const [nomeMover, setNomeMover] = useState("");

  const visiveis = useMemo(() => lib.items.filter((i) => filtro === "todos" || (filtro === "sem" ? i.col === null : i.col === filtro)), [lib.items, filtro]);
  const marcadosVisiveis = visiveis.filter((i) => marcados.has(i.url));
  const contar = (f: (i: ItemArquivado) => boolean) => lib.items.filter(f).length;
  const nomeDaPasta = (id: string | null) => (id ? lib.cols.find((c) => c.id === id)?.nome : undefined);

  /** Acha a pasta pelo nome (sem caixa) ou cria uma nova; devolve o id. */
  const pastaPeloNome = (nome: string) => {
    const n = nome.trim();
    if (!n) return null;
    const achou = lib.cols.find((c) => c.nome.toLowerCase() === n.toLowerCase());
    if (achou) return achou.id;
    const id = `c${Date.now().toString(36)}`;
    setLib((b) => ({ ...b, cols: [...b.cols, { id, nome: n }] }));
    return id;
  };
  const confirmarNovaPasta = () => {
    const id = pastaPeloNome(novaPasta ?? "");
    setNovaPasta(null);
    if (id) setFiltro(id);
  };
  const apagarPasta = (id: string) => {
    setLib((b) => ({ cols: b.cols.filter((c) => c.id !== id), items: b.items.map((i) => (i.col === id ? { ...i, col: null } : i)) }));
    setFiltro("todos");
  };
  const moverPara = (col: string | null) => {
    if (!movendo) return;
    const urls = new Set(movendo);
    setLib((b) => ({ ...b, items: b.items.map((i) => (urls.has(i.url) ? { ...i, col } : i)) }));
    setMarcados(new Set());
    setMovendo(null);
    setNomeMover("");
  };
  const fecharMover = () => {
    setMovendo(null);
    setNomeMover("");
  };
  const baixarLote = (itens: ItemArquivado[]) => {
    if (!itens.length) return;
    baixar(itens);
    setAviso(`${itens.length} na fila de download`);
    setTimeout(() => setAviso(""), 3500);
  };
  const alternar = (url: string) =>
    setMarcados((s) => {
      const n = new Set(s);
      if (n.has(url)) n.delete(url);
      else n.add(url);
      return n;
    });
  const tudoMarcado = visiveis.length > 0 && marcadosVisiveis.length === visiveis.length;

  const linhas = useMemo(
    () =>
      visiveis.map((it) => {
        const m = marcados.has(it.url);
        return {
          id: it.url,
          node: (
            <LinhaDoVideo
              thumb={it.thumb}
              cor="#3b9cff"
              kind={it.kind}
              estado="novo"
              titulo={it.title || it.url}
              linha={linhaDoItem(it.kind, 0, it.duration, nomeDaPasta(it.col))}
              aoApagar={() => setLib((b) => ({ ...b, items: b.items.filter((i) => i.url !== it.url) }))}
            >
              <button className={`ibtn chk${m ? " on" : ""}`} role="checkbox" aria-checked={m} aria-label="Marcar este item" title="Marcar" onClick={() => alternar(it.url)}>
                {m ? Icone.check : null}
              </button>
              <button className="ibtn" title="Mover para uma pasta" aria-label="Mover para uma pasta" onClick={() => setMovendo([it.url])}>
                <Desenho name="folder" size={16} stroke={1.8} />
              </button>
              <button className="ibtn round" title="Baixar este" aria-label="Baixar este" onClick={() => baixarLote([it])}>
                <Desenho name="down" size={16} stroke={1.8} />
              </button>
            </LinhaDoVideo>
          ),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visiveis, marcados, lib.cols],
  );

  const semPasta = contar((i) => i.col === null);

  return (
    <div className="bx-arq">
      <div className="bx-filtros" role="tablist" aria-label="Pastas">
        <button role="tab" aria-selected={filtro === "todos"} className={filtro === "todos" ? "on" : ""} onClick={() => setFiltro("todos")}>
          Todos <em>{lib.items.length}</em>
        </button>
        {semPasta > 0 && lib.cols.length > 0 && (
          <button role="tab" aria-selected={filtro === "sem"} className={filtro === "sem" ? "on" : ""} onClick={() => setFiltro("sem")}>
            Sem pasta <em>{semPasta}</em>
          </button>
        )}
        {lib.cols.map((c) => (
          <span key={c.id} className="fpasta">
            <button role="tab" aria-selected={filtro === c.id} className={filtro === c.id ? "on" : ""} onClick={() => setFiltro(c.id)}>
              <Desenho name="folder" size={13} /> {c.nome} <em>{contar((i) => i.col === c.id)}</em>
            </button>
            {filtro === c.id && (
              <button className="fx" title="Apagar a pasta (os itens ficam sem pasta)" aria-label={`Apagar a pasta ${c.nome}`} onClick={() => apagarPasta(c.id)}>
                <Desenho name="trash" size={13} stroke={1.8} />
              </button>
            )}
          </span>
        ))}
        {novaPasta === null ? (
          <button className="novo" onClick={() => setNovaPasta("")}>
            + Nova pasta
          </button>
        ) : (
          <input
            autoFocus
            className="npasta"
            value={novaPasta}
            placeholder="Nome da pasta"
            aria-label="Nome da nova pasta"
            onChange={(e) => setNovaPasta(e.target.value)}
            onBlur={confirmarNovaPasta}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmarNovaPasta();
              if (e.key === "Escape") setNovaPasta(null);
            }}
          />
        )}
      </div>

      {lib.items.length > 0 && (
        <div className="arq-barra">
          <Botao variant="primary" disabled={!visiveis.length} onClick={() => baixarLote(visiveis)}>
            Baixar tudo ({visiveis.length})
          </Botao>
          <Botao variant="secondary" disabled={!marcadosVisiveis.length} onClick={() => baixarLote(marcadosVisiveis)}>
            Baixar marcados ({marcadosVisiveis.length})
          </Botao>
          <Botao variant="secondary" disabled={!marcadosVisiveis.length} onClick={() => setMovendo(marcadosVisiveis.map((i) => i.url))}>
            Mover marcados ({marcadosVisiveis.length})
          </Botao>
          <Botao variant="ghost" disabled={!visiveis.length} onClick={() => setMarcados(tudoMarcado ? new Set() : new Set(visiveis.map((i) => i.url)))}>
            {tudoMarcado ? "Desmarcar tudo" : "Marcar tudo"}
          </Botao>
          {aviso && (
            <span className="muted small" role="status">
              {aviso}
            </span>
          )}
        </div>
      )}

      {visiveis.length === 0 ? (
        <p className="muted center pad">
          {lib.items.length ? "Nada nesta pasta ainda. Use o ícone de pasta em um item para movê-lo para cá." : "Nada arquivado ainda. Deslize um vídeo da lista para a esquerda e escolha Arquivar."}
        </p>
      ) : (
        <ListaAnimada items={linhas} chave={(l) => l.id} renderItem={(l) => l.node} frame={false} theme={tema} width="100%" maxHeight={480} gap={8} itemClassName="bx-al-item" showGradients />
      )}

      <AnimatePresence>
        {movendo && (
          <Folha onClose={fecharMover} label="Mover para uma pasta">
            <div className="bx-pasta">
              <h3>Mover {movendo.length > 1 ? `${movendo.length} itens` : "para uma pasta"}</h3>
              <div className="mv-lista">
                <button className="mv-op" onClick={() => moverPara(null)}>
                  <Desenho name="box" size={16} /> Sem pasta
                </button>
                {lib.cols.map((c) => (
                  <button key={c.id} className="mv-op" onClick={() => moverPara(c.id)}>
                    <Desenho name="folder" size={16} /> {c.nome} <em>{contar((i) => i.col === c.id)}</em>
                  </button>
                ))}
              </div>
              <form
                className="mv-nova"
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = pastaPeloNome(nomeMover);
                  if (id) moverPara(id);
                }}
              >
                <input value={nomeMover} placeholder="Ou crie uma pasta nova…" aria-label="Nome da nova pasta" onChange={(e) => setNomeMover(e.target.value)} />
                <Botao variant="primary" type="submit" disabled={!nomeMover.trim()}>
                  Criar e mover
                </Botao>
              </form>
              <div className="row">
                <span className="grow" />
                <Botao variant="ghost" onClick={fecharMover}>
                  Cancelar
                </Botao>
              </div>
            </div>
          </Folha>
        )}
      </AnimatePresence>
    </div>
  );
}
