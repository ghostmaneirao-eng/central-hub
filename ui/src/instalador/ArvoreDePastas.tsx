// Arvore com galhos desenhados (`ise`), usada em "Onde ficou instalado": cada pasta abre e mostra os
// itens dentro, ligados por linhas; o item escolhido acende o galho ate ele.
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

const MARGEM = 6;
const MARCA = 16;

export interface ItemArvore {
  label: string;
  value?: string;
  children?: { value: string; label: string }[];
}

interface Props {
  items: ItemArvore[];
  defaultOpen?: number[];
  color?: string;
  accentColor?: string;
  lineColor?: string;
  width?: number;
  rowHeight?: number;
  indent?: number;
  trunk?: number;
  radius?: number;
  lineWidth?: number;
  fontSize?: number;
}

export function ArvoreDePastas({
  items,
  defaultOpen = [0],
  color = "#f5f5f5",
  accentColor = "#f5f5f5",
  lineColor = "#3f3f46",
  width = 240,
  rowHeight = 36,
  indent = 40,
  trunk = 14,
  radius = 10,
  lineWidth = 1.5,
  fontSize = 14,
}: Props) {
  const [abertas, setAbertas] = useState(() => new Set(defaultOpen));
  const [ativo, setAtivo] = useState(() => items.find((s, i) => s.children && defaultOpen.includes(i))?.children?.[0]?.value ?? "");
  const navRef = useRef<HTMLElement>(null);
  const cabecas = useRef<(HTMLButtonElement | null)[]>([]);
  const marca = useRef<HTMLSpanElement>(null);
  const secaoAtiva = items.findIndex((s) => s.children?.some((c) => c.value === ativo));
  const visivel = secaoAtiva >= 0 && abertas.has(secaoAtiva);

  // Marca na cabeca da secao que tem o item ativo.
  useLayoutEffect(() => {
    const pos = (animar: boolean) => {
      const m = marca.current;
      const cab = cabecas.current[secaoAtiva];
      if (!m) return;
      const on = visivel && cab;
      if (!animar) m.style.transition = "none";
      if (on) m.style.top = `${cab.offsetTop + (cab.offsetHeight - MARCA) / 2}px`;
      m.toggleAttribute("data-on", !!on);
      if (!animar) {
        void m.offsetHeight;
        m.style.transition = "";
      }
    };
    pos(true);
    let primeira = true;
    const ro = new ResizeObserver(() => {
      if (primeira) {
        primeira = false;
        return;
      }
      pos(false);
    });
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, [secaoAtiva, visivel, items, fontSize, rowHeight]);

  const alternar = (i: number) =>
    setAbertas((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  const r = Math.min(radius, rowHeight / 2 - 2);
  const fim = indent - 8;
  const meio = (i: number) => MARGEM + i * rowHeight + rowHeight / 2;
  const galho = (i: number) => `M ${trunk} ${meio(i) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${meio(i)} H ${fim}`;
  const caminhoAte = (i: number) => `M ${trunk} 0 V ${meio(i) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${meio(i)} H ${fim}`;
  const comprimento = (i: number) => meio(i) - r + (Math.PI * r) / 2 + (fim - trunk - r);

  return (
    <nav
      ref={navRef}
      className="branched-menu"
      style={
        {
          "--bm-w": `${width}px`,
          "--bm-ink": color,
          "--bm-accent": accentColor,
          "--bm-line": lineColor,
          "--bm-font": `${fontSize}px`,
          "--bm-row": `${rowHeight}px`,
          "--bm-indent": `${indent}px`,
          "--bm-line-w": lineWidth,
          "--bm-draw": "400ms",
          "--bm-fold": "300ms",
        } as CSSProperties
      }
    >
      <span ref={marca} className="branched-menu__marker" aria-hidden="true" />
      {items.map((s, i) => {
        const filhos = s.children;
        const aberta = filhos ? abertas.has(i) : false;
        const chave = s.value ?? s.label;
        const folhaAtiva = !filhos && chave === ativo;
        const altura = filhos ? MARGEM * 2 + filhos.length * rowHeight : 0;
        return (
          <div key={chave} className="branched-menu__section" data-open={aberta ? "" : undefined}>
            <button
              ref={(el) => {
                cabecas.current[i] = el;
              }}
              type="button"
              className="branched-menu__head"
              aria-expanded={filhos ? aberta : undefined}
              aria-current={folhaAtiva ? "true" : undefined}
              data-active={folhaAtiva ? "" : undefined}
              onClick={() => (filhos ? alternar(i) : setAtivo(chave))}
            >
              {s.label}
            </button>
            {filhos ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div className="branched-menu__tree" style={{ height: altura }}>
                    <svg className="branched-menu__lines" width={indent} height={altura} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${meio(filhos.length - 1) - r}`} />
                      {filhos.map((f, k) => (
                        <path key={f.value} className="branched-menu__base" d={galho(k)} />
                      ))}
                      {filhos.map((f, k) => (
                        <path key={f.value} className="branched-menu__reach" d={caminhoAte(k)} style={{ strokeDasharray: comprimento(k), strokeDashoffset: f.value === ativo ? 0 : comprimento(k) }} />
                      ))}
                    </svg>
                    {filhos.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        className="branched-menu__item"
                        aria-current={f.value === ativo ? "true" : undefined}
                        data-active={f.value === ativo ? "" : undefined}
                        tabIndex={aberta ? 0 : -1}
                        onClick={() => setAtivo(f.value)}
                      >
                        <span className="branched-menu__label">{f.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
