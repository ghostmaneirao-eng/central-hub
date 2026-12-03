// Folha Limpar (`yne`): lista o que cada app recria sozinho (cache, backups, logs). Pastas pesadas ou
// com dados (.venv, node_modules, uploads) vem desmarcadas.
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useEffect, useState } from "react";
import { chamar } from "../api";
import { formatarBytes, type Projeto } from "../lib/projetos";
import { Botao } from "../ui/Botao";

interface Item {
  path: string;
  name: string;
  size: number;
}
const PESADOS = [".venv", "node_modules", "uploads"];

export function Limpar({ projects, onClose, onDone }: { projects: Projeto[]; onClose: () => void; onDone: (liberado: number, apps: Projeto[]) => void }) {
  const [itens, setItens] = useState<Record<string, Item[]> | null>(null);
  const [marcados, setMarcados] = useState(new Set<string>());
  const [limpando, setLimpando] = useState(false);
  const [lista] = useAutoAnimate();

  useEffect(() => {
    (async () => {
      const r: Record<string, Item[]> = {};
      for (const p of projects) r[p.id] = await chamar<Item[]>("scan_cleanable", { path: p.path, targets: p.targets }).catch(() => []);
      setItens(r);
      setMarcados(
        new Set(
          Object.values(r)
            .flat()
            .filter((i) => !PESADOS.includes(i.name))
            .map((i) => i.path),
        ),
      );
    })();
  }, [projects]);

  const alternar = (path: string) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });
  const total = itens
    ? Object.values(itens)
        .flat()
        .filter((i) => marcados.has(i.path))
        .reduce((s, i) => s + i.size, 0)
    : 0;

  async function apagar() {
    setLimpando(true);
    let liberado = 0;
    for (const p of projects) {
      const sel = (itens?.[p.id] ?? []).filter((i) => marcados.has(i.path)).map((i) => i.path);
      if (sel.length) liberado += await chamar<number>("clean_items", { project: p.path, items: sel, targets: p.targets }).catch(() => 0);
    }
    onDone(liberado, projects);
  }

  return (
    <>
      <h3 className="sheet-title">Limpar</h3>
      <p className="muted">Apaga só o que o app recria sozinho: cache, backups e logs. Pastas pesadas ou com dados seus (.venv, node_modules, uploads) aparecem desmarcadas.</p>
      {!itens && <div className="sk block" />}
      <div ref={lista}>
        {itens &&
          projects.map((p) => (
            <div key={p.id} className="group">
              <strong>{p.name}</strong>
              {itens[p.id].length === 0 && <div className="muted">Nada para limpar</div>}
              {itens[p.id].map((i) => (
                <label key={i.path} className="item">
                  <input type="checkbox" checked={marcados.has(i.path)} onChange={() => alternar(i.path)} />
                  <span className="grow" title={i.path}>
                    {i.path.replace(p.path, "…")}
                  </span>
                  <span className="muted">{formatarBytes(i.size)}</span>
                </label>
              ))}
            </div>
          ))}
      </div>
      <div className="row end">
        <Botao variant="secondary" onClick={onClose}>
          Cancelar
        </Botao>
        <Botao variant="danger" disabled={!itens || limpando || marcados.size === 0} onClick={apagar}>
          Apagar {formatarBytes(total)}
        </Botao>
      </div>
    </>
  );
}
