// Mapa de blocos (treemap "squarified"): cada pasta e um retangulo do tamanho que ocupa, na cor do tipo de
// arquivo que mais pesa nela. Clicar entra na pasta; os blocos crescem em cascata ao aparecer.
import { motion } from "motion/react";
import { useMemo } from "react";
import { EASE_PAGINA } from "../../lib/movimento";
import { formatarBytes } from "../../lib/projetos";
import { CATEGORIAS, corDaCategoria } from "./categorias";

export interface Bloco {
  caminho: string;
  nome: string;
  tamanho: number;
  tem_filhos: boolean;
  categorias?: number[];
}
interface Ret {
  b: Bloco;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pior proporcao de uma fileira de areas `linha` encostada num lado de comprimento `lado`. */
function pior(linha: number[], lado: number) {
  const s = linha.reduce((a, b) => a + b, 0);
  const max = Math.max(...linha);
  const min = Math.min(...linha);
  return Math.max((lado * lado * max) / (s * s), (s * s) / (lado * lado * min));
}

/** Layout squarified (Bruls et al.) numa caixa 0..100 x 0..100 (porcentagens). */
export function squarify(blocos: Bloco[], tamanho: (b: Bloco) => number): Ret[] {
  const itens = blocos.map((b) => ({ b, v: tamanho(b) })).filter((i) => i.v > 0);
  const total = itens.reduce((a, i) => a + i.v, 0);
  if (!total) return [];
  const area = 100 * 100;
  const fila = itens.map((i) => ({ b: i.b, a: (i.v / total) * area }));
  const out: Ret[] = [];
  let x = 0;
  let y = 0;
  let w = 100;
  let h = 100;
  let k = 0;
  while (k < fila.length) {
    const lado = Math.min(w, h);
    const linha = [fila[k]];
    k++;
    while (k < fila.length && pior([...linha, fila[k]].map((i) => i.a), lado) <= pior(linha.map((i) => i.a), lado)) {
      linha.push(fila[k]);
      k++;
    }
    const soma = linha.reduce((a, i) => a + i.a, 0);
    if (w >= h) {
      const larg = soma / h;
      let yy = y;
      for (const i of linha) {
        const alt = i.a / larg;
        out.push({ b: i.b, x, y: yy, w: larg, h: alt });
        yy += alt;
      }
      x += larg;
      w -= larg;
    } else {
      const alt = soma / w;
      let xx = x;
      for (const i of linha) {
        const larg = i.a / alt;
        out.push({ b: i.b, x: xx, y, w: larg, h: alt });
        xx += larg;
      }
      y += alt;
      h -= alt;
    }
  }
  return out;
}

/** Tipo que mais pesa na pasta (ou -1 se a analise nao trouxe os tipos). */
export function dominante(c?: number[]) {
  if (!c?.length) return -1;
  let m = 0;
  for (let i = 1; i < c.length; i++) if (c[i] > c[m]) m = i;
  return c[m] > 0 ? m : -1;
}

export function Mapa({ blocos, categoria, onEntrar }: { blocos: Bloco[]; categoria: number | null; onEntrar: (b: Bloco, y: number) => void }) {
  const tam = (b: Bloco) => (categoria == null ? b.tamanho : (b.categorias?.[categoria] ?? 0));
  const rets = useMemo(() => squarify(blocos, tam), [blocos, categoria]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = rets.reduce((a, r) => a + tam(r.b), 0);
  if (!rets.length) return <p className="muted otz-vazio">{categoria == null ? "Nada grande aqui dentro." : `Nenhuma pasta com ${CATEGORIAS[categoria].toLowerCase()} aqui.`}</p>;
  return (
    <div className="otz-mapa" role="list" aria-label="Mapa das pastas">
      {rets.map((r, i) => {
        const c = categoria ?? dominante(r.b.categorias);
        const pct = total ? (tam(r.b) / total) * 100 : 0;
        const pequeno = r.w < 9 || r.h < 9;
        return (
          <motion.button
            key={r.b.caminho}
            role="listitem"
            className={`otz-bloco${pequeno ? " pequeno" : ""}`}
            style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, ["--cor" as string]: c >= 0 ? corDaCategoria(c) : "var(--mut)" }}
            title={`${r.b.nome} · ${formatarBytes(tam(r.b))} (${pct.toFixed(1)}%)${c >= 0 ? ` · mais ${CATEGORIAS[c].toLowerCase()}` : ""}`}
            aria-label={`${r.b.nome}, ${formatarBytes(tam(r.b))}`}
            disabled={!r.b.tem_filhos}
            onClick={(e) => onEntrar(r.b, e.currentTarget.offsetTop)}
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.36, ease: EASE_PAGINA, delay: Math.min(i, 14) * 0.025 }}
            whileHover={r.b.tem_filhos ? { scale: 0.985 } : undefined}
            whileTap={r.b.tem_filhos ? { scale: 0.96 } : undefined}
          >
            {!pequeno && (
              <span className="otz-bloco-txt">
                <b>{r.b.nome}</b>
                <small>{formatarBytes(tam(r.b))}</small>
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
