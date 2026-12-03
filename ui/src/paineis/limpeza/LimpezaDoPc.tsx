// Limpeza do PC (`Tee`): catalogo de 22 itens em grupos (Windows, Navegadores, Apps, Atualizacoes,
// Lixeira), tamanho de cada um, itens de administrador (pela tarefa Central-Admin), confirmacao e o
// total liberado com o disco antes/depois.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { atrasoEmCascata, EASE_PAGINA, mola, progresso } from "../../lib/movimento";
import { formatarBytes } from "../../lib/projetos";
import { Abas } from "../../ui/Abas";
import { Botao } from "../../ui/Botao";
import { Contador } from "../../ui/Contador";
import { Desenho, Icone } from "../../ui/Icones";

interface ItemCatalogo {
  id: string;
  label: string;
  group: string;
  note?: string;
  admin?: boolean;
  default?: boolean;
}
interface Varredura {
  id: string;
  size: number;
  files: number;
  found: boolean;
  erro?: string;
}
interface Limpo {
  id: string;
  freed: number;
  files: number;
  kept: number;
  erro?: string;
}
interface Disco {
  drive: string;
  total: number;
  free: number;
}

const ICONE_DO_GRUPO: Record<string, string> = { Windows: "monitor", Navegadores: "globe", Apps: "box", Atualizações: "refresh", Lixeira: "trash" };
const ICONE_DO_ITEM: Record<string, string> = {
  temp_user: "file",
  temp_win: "folder",
  thumbs: "image",
  wer: "file",
  dumps: "box",
  winlogs: "file",
  inet: "globe",
  prefetch: "bolt",
  shaders: "pad",
  chrome: "globe",
  edge: "globe",
  firefox: "globe",
  brave: "globe",
  opera: "globe",
  discord: "chat",
  teams: "users",
  spotify: "music",
  steam: "pad",
  wu: "refresh",
  delivery: "signal",
  recycle: "trash",
};
const emMbOuGb = (b: number) => (b >= 1024 ** 3 ? { v: +(b / 1024 ** 3).toFixed(1), u: "GB" } : { v: Math.round(b / 1024 ** 2), u: "MB" });
const discoLivre = () => chamar<Disco>("disk_free");

/** Check desenhado (`wee`). */
function CheckDesenhado() {
  return (
    <svg className="draw-check" width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true" style={{ overflow: "visible" }}>
      <motion.circle cx="28" cy="28" r="25" stroke="currentColor" strokeWidth="3" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.3, ease: EASE_PAGINA }} />
      <motion.path d="M17 29l8 8 14-16" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.2, ease: EASE_PAGINA, delay: 0.4 }} />
      <motion.circle
        cx="28"
        cy="28"
        r="25"
        stroke="currentColor"
        strokeWidth="2"
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        initial={{ opacity: 0, scale: 1 }}
        animate={{ opacity: [0, 0.3, 0], scale: [1, 1, 1.5] }}
        transition={{ duration: 0.4, delay: 0.6, times: [0, 0.01, 1], ease: "easeOut" }}
      />
    </svg>
  );
}

/** Marca do canto do quadrado (`Eee`). */
function Marca({ on, children }: { on: boolean; children?: React.ReactNode }) {
  return (
    <motion.span className="cmark" animate={{ scale: on ? 1.1 : 1 }} transition={mola.snappy}>
      {on ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.15 }} />
        </svg>
      ) : (
        children
      )}
    </motion.span>
  );
}

export function LimpezaDoPc({ hue }: { hue: number }) {
  const [catalogo, setCatalogo] = useState<ItemCatalogo[] | null>(null);
  const [souAdmin, setSouAdmin] = useState(false);
  const [tarefaAdmin, setTarefaAdmin] = useState(false);
  const temAdmin = souAdmin || tarefaAdmin;
  const [varr, setVarr] = useState<Record<string, Varredura>>({});
  const [marcados, setMarcados] = useState(new Set<string>());
  const [fase, setFase] = useState<"scanning" | "ready" | "confirm" | "cleaning" | "done">("scanning");
  const [grupo, setGrupo] = useState("Windows");
  const [limpos, setLimpos] = useState<Record<string, Limpo>>({});
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  const [disco, setDisco] = useState<{ before?: Disco; after?: Disco }>({});
  const [erro, setErro] = useState("");
  const [ativando, setAtivando] = useState(false);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  /** Mede todos os itens; com `porTarefa`, mede tambem os de administrador pela tarefa elevada. */
  const varrer = useCallback(async (itens: ItemCatalogo[], podeAdmin: boolean, porTarefa = false) => {
    setFase("scanning");
    setVarr({});
    setLimpos({});
    setErro("");
    const r: Record<string, Varredura> = {};
    await Promise.all(
      itens.map(async (i) => {
        const v = await chamar<Varredura>("clean_scan_one", { id: i.id }).catch(() => ({ id: i.id, size: 0, files: 0, found: false }));
        r[i.id] = v;
        if (vivo.current) setVarr((a) => ({ ...a, [i.id]: v }));
      }),
    );
    if (porTarefa && vivo.current) {
      const ids = itens.filter((i) => i.admin).map((i) => i.id);
      const vs = await chamar<Varredura[]>("escanear_admin", { ids }).catch(() => []);
      for (const v of vs)
        if (!v.erro) {
          r[v.id] = v;
          if (vivo.current) setVarr((a) => ({ ...a, [v.id]: v }));
        }
    }
    if (!vivo.current) return;
    setMarcados(new Set(itens.filter((i) => i.default && r[i.id]?.size > 0 && (!i.admin || podeAdmin || tarefaAdmin)).map((i) => i.id)));
    setFase("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [cat, admin, antes, tarefa] = await Promise.all([
          chamar<ItemCatalogo[]>("clean_catalog"),
          chamar<boolean>("is_admin").catch(() => false),
          discoLivre().catch(() => undefined),
          chamar<boolean>("admin_disponivel").catch(() => false),
        ]);
        if (!vivo.current) return;
        setCatalogo(cat);
        setSouAdmin(admin);
        setTarefaAdmin(tarefa);
        setDisco({ before: antes });
        await varrer(cat, admin || tarefa, tarefa && !admin);
      } catch (e) {
        setErro(String(e));
      }
    })();
  }, [varrer]);

  const grupos = useMemo(() => Array.from(new Set((catalogo ?? []).map((i) => i.group))), [catalogo]);
  const tam = (id: string) => varr[id]?.size ?? 0;
  const doGrupo = (g: string) => (catalogo ?? []).filter((i) => i.group === g).reduce((s, i) => s + tam(i.id), 0);
  const selecionados = (catalogo ?? []).filter((i) => marcados.has(i.id));
  const total = selecionados.reduce((s, i) => s + tam(i.id), 0);
  const liberado = Object.values(limpos).reduce((s, l) => s + l.freed, 0);
  const adminTravados = (catalogo ?? []).filter((i) => i.admin && !temAdmin && tam(i.id) > 0).length;
  const adminBytes = (catalogo ?? []).filter((i) => i.admin && !temAdmin).reduce((s, i) => s + tam(i.id), 0);

  const alternar = (i: ItemCatalogo) => {
    if (fase !== "ready" || (i.admin && !temAdmin) || tam(i.id) === 0) return;
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(i.id)) n.delete(i.id);
      else n.add(i.id);
      return n;
    });
  };

  async function limpar() {
    setFase("cleaning");
    const antes = disco.before ?? (await discoLivre().catch(() => undefined));
    const pelaTarefa = selecionados.filter((i) => i.admin && !souAdmin);
    for (const i of selecionados.filter((x) => !(x.admin && !souAdmin))) {
      if (!vivo.current) return;
      setTrabalhando(i.id);
      const l = await chamar<Limpo>("clean_run_one", { id: i.id }).catch(() => ({ id: i.id, freed: 0, files: 0, kept: 0 }));
      setLimpos((a) => ({ ...a, [i.id]: l }));
    }
    if (pelaTarefa.length && vivo.current) {
      setTrabalhando(pelaTarefa[0].id);
      try {
        const ls = await chamar<Limpo[]>("limpar_admin", { ids: pelaTarefa.map((i) => i.id) });
        for (const l of ls) {
          if (l.erro) setErro(l.erro);
          else setLimpos((a) => ({ ...a, [l.id]: l }));
        }
      } catch (e) {
        setErro(String(e));
      }
    }
    setTrabalhando(null);
    const depois = await discoLivre().catch(() => undefined);
    setDisco({ before: antes, after: depois });
    setFase("done");
  }

  async function ativarAdmin() {
    setErro("");
    setAtivando(true);
    try {
      if (!(await chamar<boolean>("preparar_admin"))) throw "A permissão não ficou preparada. Tente de novo e aceite o pedido do Windows.";
      setTarefaAdmin(true);
      if (catalogo) await varrer(catalogo, true, !souAdmin);
    } catch (e) {
      setErro(String(e));
    } finally {
      if (vivo.current) setAtivando(false);
    }
  }

  if (erro && !catalogo) return <p className="err">{erro}</p>;
  const limpando = fase === "cleaning" || fase === "done";
  const numero = emMbOuGb(limpando ? liberado : total);
  const pctUsado = disco.before && disco.before.total ? Math.round(((disco.before.total - (disco.after ?? disco.before).free) / disco.before.total) * 100) : null;

  return (
    <div className="cleaner">
      <div className="clean-top">
        <div className="big-num">
          {fase === "scanning" ? <span className="sk big" /> : fase === "done" ? <CheckDesenhado /> : null}
          {fase !== "scanning" && (
            <>
              <b>
                <Contador key={`${limpando ? "livre" : "total"}-${numero.u}`} to={numero.v} duration={0.9} />
              </b>
              <em>{numero.u}</em>
            </>
          )}
          <span className="muted">{fase === "scanning" ? "Analisando o computador…" : limpando ? "liberados" : "podem ser liberados"}</span>
        </div>
        {disco.before && (
          <div className="disk">
            <small>
              Disco {disco.before.drive} · {formatarBytes((disco.after ?? disco.before).free)} livres de {formatarBytes(disco.before.total)}
            </small>
            <div className="bar">
              <motion.span initial={false} animate={{ scaleX: (pctUsado ?? 0) / 100 }} transition={progresso} style={{ background: `hsl(${hue} 85% 58%)` }} />
            </div>
          </div>
        )}
      </div>
      {!temAdmin && adminTravados > 0 && fase !== "done" && (
        <motion.div className="admin-note" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_PAGINA }}>
          <span className="sh">{Icone.shield}</span>
          <p>
            <b>{formatarBytes(adminBytes)}</b> em {adminTravados} itens do Windows precisam de administrador. O Windows pede a permissão uma vez; depois a limpeza não pergunta mais.
          </p>
          <Botao variant="secondary" disabled={ativando} onClick={ativarAdmin}>
            {ativando ? "Aguardando o Windows…" : "Ativar administrador"}
          </Botao>
        </motion.div>
      )}
      <Abas id="clean-group" value={grupo} onChange={setGrupo} items={grupos.map((g) => ({ key: g, label: g, badge: fase === "scanning" ? "…" : formatarBytes(doGrupo(g)) }))} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={grupo}
          className="squares small"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_PAGINA } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          {(catalogo ?? [])
            .filter((i) => i.group === grupo)
            .map((i, k) => {
              const v = varr[i.id];
              const travado = !!i.admin && !temAdmin;
              const on = marcados.has(i.id);
              const l = limpos[i.id];
              return (
                <motion.button
                  key={i.id}
                  role="checkbox"
                  aria-checked={on}
                  aria-disabled={travado || undefined}
                  className={`csq card card-elevated${on ? " on is-selected" : ""}${travado ? " locked" : ""}${trabalhando === i.id ? " working" : ""}`}
                  title={travado ? "Precisa de administrador" : i.note}
                  onClick={() => alternar(i)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={l ? { opacity: 0.62, y: 0, scale: 0.94 } : { opacity: 1, y: 0, scale: 1 }}
                  transition={{ ...mola.entrance, delay: l ? 0 : atrasoEmCascata(k) }}
                  whileTap={travado ? undefined : { scale: 0.97, transition: mola.snappy }}
                >
                  <Marca on={on || !!l}>{travado ? Icone.shield : null}</Marca>
                  <motion.span className="cico" animate={l && l.freed > 0 ? { scale: [1, 1.15, 0.6], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }} transition={{ duration: 0.45, ease: EASE_PAGINA }}>
                    <Desenho name={ICONE_DO_ITEM[i.id] ?? ICONE_DO_GRUPO[i.group] ?? "box"} size={28} />
                  </motion.span>
                  <strong>{i.label}</strong>
                  <span className="csize">{l ? `−${formatarBytes(l.freed)}` : v ? (v.size > 0 ? formatarBytes(v.size) : v.found ? "já limpo" : "não encontrado") : <span className="sk line" />}</span>
                  {trabalhando === i.id && <span className="spinbar" />}
                </motion.button>
              );
            })}
        </motion.div>
      </AnimatePresence>
      {erro && <p className="err">{erro}</p>}
      <div className="clean-actions">
        <AnimatePresence mode="wait" initial={false}>
          {fase === "confirm" ? (
            <motion.div key="c" className="confirm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE_PAGINA } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
              <p>
                <b>Tem certeza?</b> Serão apagados {selecionados.length} {selecionados.length === 1 ? "item" : "itens"} (≈ {formatarBytes(total)}). Arquivos em uso ficam. A Lixeira, se marcada, não volta.
              </p>
              <div className="row end">
                <Botao variant="secondary" onClick={() => setFase("ready")}>
                  Voltar
                </Botao>
                <Botao variant="danger" onClick={limpar}>
                  {Icone.trashSm}Sim, limpar
                </Botao>
              </div>
            </motion.div>
          ) : (
            <motion.div key="a" className="bx-dock" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <span className={`dest${fase === "cleaning" || fase === "scanning" ? " on" : ""}`} role="status" aria-live="polite">
                <i className="dot" />
                {fase === "cleaning" ? "Limpando…" : fase === "done" ? `${Object.values(limpos).reduce((s, l) => s + l.files, 0)} arquivos removidos` : `${selecionados.length} selecionados`}</span>
              <Botao variant="secondary" disabled={!catalogo || fase === "scanning" || fase === "cleaning"} onClick={() => catalogo && varrer(catalogo, temAdmin, tarefaAdmin && !souAdmin)}>
                {fase === "done" ? "Analisar de novo" : "Reanalisar"}
              </Botao>
              {fase !== "done" && (
                <Botao variant="danger" disabled={fase !== "ready" || selecionados.length === 0} onClick={() => setFase("confirm")}>
                  Limpar {formatarBytes(total)}
                </Botao>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
