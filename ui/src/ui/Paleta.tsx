// Paleta de comandos (fase 3 da nova interface, 2026-12-08): Ctrl+K abre, digitar filtra, setas escolhem,
// Enter executa, Esc fecha. Sem animacao de entrada: e acao de teclado e frequente (padrao visual).
// Desde 2026-12-12 a lista e do cmdk: busca aproximada (letras fora de ordem/erro leve), ordem por relevancia, acessibilidade.
import { Command } from "cmdk";
import { type KeyboardEvent } from "react";

export interface ItemPaleta {
  id: string;
  rotulo: string;
  dica?: string;
  atalho?: string;
  acao: () => void;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function Paleta({ itens, onFechar }: { itens: ItemPaleta[]; onFechar: () => void }) {
  const executar = (i: ItemPaleta) => {
    onFechar();
    i.acao();
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // nao deixa o Esc da Central fechar o app aberto junto
      onFechar();
    }
  };
  return (
    <div className="paleta-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <Command
        className="paleta"
        label="Paleta de comandos"
        onKeyDown={tecla}
        filter={(valor, busca, chaves) => {
          const alvo = semAcento(`${valor} ${(chaves ?? []).join(" ")}`);
          const q = semAcento(busca.trim());
          if (!q) return 1;
          if (alvo.includes(q)) return alvo.startsWith(q) ? 1 : 0.8;
          // letras na ordem, com buracos ("trnscr" acha "Transcritor")
          let k = 0;
          for (const c of alvo) if (c === q[k]) k++;
          return k === q.length ? 0.3 : 0;
        }}
      >
        <Command.Input autoFocus className="paleta-busca" placeholder="Buscar app ou ação…" />
        <Command.List className="paleta-lista">
          <Command.Empty className="paleta-vazio">Nada encontrado. Tente o nome de um app.</Command.Empty>
          {itens.map((i) => (
            <Command.Item key={i.id} value={`${i.rotulo} ${i.id}`} keywords={i.dica ? [i.dica] : undefined} onSelect={() => executar(i)}>
              <span className="paleta-rotulo">{i.rotulo}</span>
              {i.dica && <span className="paleta-dica">{i.dica}</span>}
              {i.atalho && <kbd>{i.atalho}</kbd>}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </div>
  );
}
