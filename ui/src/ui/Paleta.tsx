// Paleta de comandos (fase 3 da nova interface, 2026-12-08): Ctrl+K abre, digitar filtra, setas escolhem,
// Enter executa, Esc fecha. Sem animacao de entrada: e acao de teclado e frequente (padrao visual).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

export interface ItemPaleta {
  id: string;
  rotulo: string;
  dica?: string;
  atalho?: string;
  acao: () => void;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Paleta({ itens, onFechar }: { itens: ItemPaleta[]; onFechar: () => void }) {
  const [busca, setBusca] = useState("");
  const [ativo, setAtivo] = useState(0);
  const lista = useRef<HTMLUListElement>(null);

  const filtrados = useMemo(() => {
    const q = semAcento(busca.trim());
    if (!q) return itens;
    return itens.filter((i) => semAcento(`${i.rotulo} ${i.dica ?? ""}`).includes(q));
  }, [busca, itens]);

  useEffect(() => setAtivo(0), [busca]);
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-i="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo]);

  const executar = (i: ItemPaleta | undefined) => {
    if (!i) return;
    onFechar();
    i.acao();
  };

  const tecla = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAtivo((a) => Math.min(filtrados.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      executar(filtrados[ativo]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // nao deixa o Esc da Central fechar o app aberto junto
      onFechar();
    }
  };

  return (
    <div className="paleta-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="paleta" role="dialog" aria-modal="true" aria-label="Paleta de comandos" onKeyDown={tecla}>
        <input
          autoFocus
          className="paleta-busca"
          placeholder="Buscar app ou ação…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          role="combobox"
          aria-expanded="true"
          aria-controls="paleta-lista"
          aria-activedescendant={filtrados[ativo] ? `paleta-${filtrados[ativo].id}` : undefined}
        />
        <ul className="paleta-lista" id="paleta-lista" role="listbox" ref={lista}>
          {filtrados.map((i, n) => (
            <li
              key={i.id}
              id={`paleta-${i.id}`}
              data-i={n}
              role="option"
              aria-selected={n === ativo}
              className={n === ativo ? "on" : ""}
              onMouseMove={() => setAtivo(n)}
              onClick={() => executar(i)}
            >
              <span className="paleta-rotulo">{i.rotulo}</span>
              {i.dica && <span className="paleta-dica">{i.dica}</span>}
              {i.atalho && <kbd>{i.atalho}</kbd>}
            </li>
          ))}
          {filtrados.length === 0 && <li className="paleta-vazio">Nada com “{busca}”. Tente o nome de um app.</li>}
        </ul>
      </div>
    </div>
  );
}
