// Limpeza do PC: catalogo de itens em grupos (Windows, Navegadores, Apps, Atualizacoes, Lixeira), tamanho de
// cada um (medido em lotes e guardado: a proxima abertura mostra na hora e atualiza por tras), itens de
// administrador (pela tarefa Central-Admin), confirmacao, o total liberado subindo ao vivo, a barra do disco
// em tres partes (usado, da para liberar, livre) e a limpeza automatica opcional.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { atrasoEmCascata, EASE_PAGINA, mola, progresso } from "../../lib/movimento";
import { formatarBytes } from "../../lib/projetos";
import { Abas } from "../../ui/Abas";
import { Botao } from "../../ui/Botao";
import { Contador } from "../../ui/Contador";
import { Desenho, Icone } from "../../ui/Icones";
import { Confirmar } from "../armazenamento/Confirmar";
import { emLotes, EVENTO, gravarAuto, lerAuto, NUNCA_AUTOMATICO, type Automatica } from "./automatica";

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
const CACHE = "otimizador-varredura";
const LOTE = 5;

function lerCache(): { quando: number; varr: Record<string, Varredura> } | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || "null");
    return c && typeof c.quando === "number" && c.varr ? c : null;
  } catch {
    return null;
  }
}
export function haQuanto(ms: number) {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} dia(s)`;
}

/** Check desenhado. */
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

/** Marca do canto do quadrado. */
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

/** Barra do disco em tres partes: usado, o que da para liberar (listrado) e livre. */
function BarraDoDisco({ disco, liberavel, liberado }: { disco: Disco; liberavel: number; liberado: number }) {
  const livre = Math.min(disco.total, disco.free + liberado);
  const usado = Math.max(0, disco.total - livre);
  const sai = Math.min(liberavel, usado);
  const pct = (v: number) => `${(v / disco.total) * 100}%`;
  return (
    <div className="disk otz-disco">
      <small>
        Disco {disco.drive} · <b>{formatarBytes(livre)}</b> livres de {formatarBytes(disco.total)}
        {sai > 0 && <span className="otz-libera"> · +{formatarBytes(sai)} se limpar</span>}
      </small>
      <div className="otz-disco-barra" role="img" aria-label={`${formatarBytes(usado)} usados, ${formatarBytes(sai)} podem ser liberados, ${formatarBytes(livre)} livres`}>
        <motion.span className="usado" initial={false} animate={{ width: pct(usado - sai) }} transition={progresso} />
        <motion.span className="liberavel" initial={false} animate={{ width: pct(sai) }} transition={progresso} />
      </div>
    </div>
  );
}

/** Configuracao da limpeza automatica: liga, intervalo, quais itens (os marcados agora) e o historico. */
function LimpezaAutomatica({ catalogo, marcados }: { catalogo: ItemCatalogo[]; marcados: Set<string> }) {
  const [a, setA] = useState<Automatica>(lerAuto);
  useEffect(() => {
    const f = () => setA(lerAuto());
    window.addEventListener(EVENTO, f);
    return () => window.removeEventListener(EVENTO, f);
  }, []);
  const seguros = (ids: Iterable<string>) => [...ids].filter((id) => !NUNCA_AUTOMATICO.has(id) && !catalogo.find((i) => i.id === id)?.admin);
  // ligar conta a partir de agora (ultima = agora): nada limpa de surpresa logo depois de ligar
  const salvar = (n: Automatica) => {
    gravarAuto(n);
    setA(n);
  };
  const nomes = a.itens.map((id) => catalogo.find((i) => i.id === id)?.label ?? id);
  const proxima = a.ultima ? a.ultima + a.dias * 86_400_000 : Date.now();
  return (
    <section className="otz-auto card" aria-label="Limpeza automática">
      <div className="otz-auto-topo">
        <div>
          <b>Limpeza automática</b>
          <p className="muted small">
            {a.ativo
              ? `${nomes.length} itens a cada ${a.dias} dias · próxima em ${new Date(proxima).toLocaleDateString("pt-BR")}`
              : "Limpa sozinha os itens seguros enquanto a Central estiver aberta. Nunca a Lixeira nem itens de administrador."}
          </p>
        </div>
        <button
          className={`otz-chave${a.ativo ? " on" : ""}`}
          role="switch"
          aria-checked={a.ativo}
          aria-label="Ligar a limpeza automática"
          onClick={() => salvar({ ...a, ativo: !a.ativo, itens: a.itens.length ? a.itens : seguros(marcados), ultima: a.ativo ? a.ultima : Date.now() })}
        >
          <motion.i layout transition={mola.snappy} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {a.ativo && (
          <motion.div className="otz-auto-corpo" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE_PAGINA }}>
            <div className="otz-auto-linha">
              <span className="muted small">A cada</span>
              <div className="otz-seg" role="radiogroup" aria-label="Intervalo">
                {[1, 7, 14, 30].map((d) => (
                  <button key={d} role="radio" aria-checked={a.dias === d} className={a.dias === d ? "on" : ""} onClick={() => salvar({ ...a, dias: d })}>
                    {a.dias === d && <motion.span layoutId="otz-auto-pill" className="otz-seg-pill" transition={mola.snappy} />}
                    <span>{d === 1 ? "dia" : `${d} dias`}</span>
                  </button>
                ))}
              </div>
              <Botao variant="secondary" size="sm" onClick={() => salvar({ ...a, itens: seguros(marcados) })} disabled={seguros(marcados).length === 0}>
                Usar os {seguros(marcados).length} marcados
              </Botao>
            </div>
            <p className="muted small">Itens: {nomes.length ? nomes.join(", ") : "nenhum (marque acima e toque em Usar os marcados)"}</p>
            {a.historico.length > 0 && (
              <ul className="otz-hist">
                {a.historico.slice(0, 5).map((h) => (
                  <li key={h.quando}>
                    <span className="muted small">{new Date(h.quando).toLocaleDateString("pt-BR")}</span>
                    <b>{formatarBytes(h.liberado)}</b>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function LimpezaDoPc(_props: { hue: number }) {
  const cache = useMemo(lerCache, []);
  const [catalogo, setCatalogo] = useState<ItemCatalogo[] | null>(null);
  const [souAdmin, setSouAdmin] = useState(false);
  const [tarefaAdmin, setTarefaAdmin] = useState(false);
  const temAdmin = souAdmin || tarefaAdmin;
  const [varr, setVarr] = useState<Record<string, Varredura>>(cache?.varr ?? {});
  const [medidoEm, setMedidoEm] = useState(cache?.quando ?? 0);
  const [atualizando, setAtualizando] = useState(false);
  const [marcados, setMarcados] = useState(new Set<string>());
  const [fase, setFase] = useState<"scanning" | "ready" | "confirm" | "cleaning" | "done">(cache ? "ready" : "scanning");
  const [grupo, setGrupo] = useState("Windows");
  const [limpos, setLimpos] = useState<Record<string, Limpo>>({});
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  const [disco, setDisco] = useState<{ before?: Disco; after?: Disco }>({});
  const [erro, setErro] = useState("");
  const [ativando, setAtivando] = useState(false);
  const vivo = useRef(true);
  const mexeu = useRef(false); // o usuario mudou a selecao: a medicao de fundo nao a refaz
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const padrao = useCallback(
    (itens: ItemCatalogo[], r: Record<string, Varredura>, podeAdmin: boolean) => new Set(itens.filter((i) => i.default && r[i.id]?.size > 0 && (!i.admin || podeAdmin)).map((i) => i.id)),
    [],
  );

  /** Mede todos os itens em lotes. `silencioso` mantem a tela (veio do cache) e so atualiza os numeros. */
  const varrer = useCallback(
    async (itens: ItemCatalogo[], podeAdmin: boolean, porTarefa = false, silencioso = false) => {
      if (silencioso) setAtualizando(true);
      else {
        setFase("scanning");
        setVarr({});
        mexeu.current = false;
      }
      setLimpos({});
      setErro("");
      const r: Record<string, Varredura> = {};
      await emLotes(itens, LOTE, async (i) => {
        const v = await chamar<Varredura>("clean_scan_one", { id: i.id }).catch((e) => ({ id: i.id, size: 0, files: 0, found: false, erro: String(e) }));
        r[i.id] = v;
        if (vivo.current) setVarr((a) => ({ ...a, [i.id]: v }));
      });
      if (porTarefa && vivo.current) {
        const ids = itens.filter((i) => i.admin).map((i) => i.id);
        const vs = await chamar<Varredura[]>("escanear_admin", { ids }).catch(() => [] as Varredura[]);
        for (const v of vs) {
          r[v.id] = v;
          if (vivo.current) setVarr((a) => ({ ...a, [v.id]: v }));
        }
      }
      if (!vivo.current) return;
      const agora = Date.now();
      localStorage.setItem(CACHE, JSON.stringify({ quando: agora, varr: r }));
      setMedidoEm(agora);
      setAtualizando(false);
      if (!silencioso || !mexeu.current) setMarcados(padrao(itens, r, podeAdmin));
      setFase((f) => (f === "scanning" || !silencioso ? "ready" : f));
    },
    [padrao],
  );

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
        if (cache) setMarcados(padrao(cat, cache.varr, admin || tarefa));
        await varrer(cat, admin || tarefa, tarefa && !admin, !!cache);
      } catch (e) {
        setErro(String(e));
      }
    })();
  }, [varrer, padrao, cache]);

  const grupos = useMemo(() => Array.from(new Set((catalogo ?? []).map((i) => i.group))), [catalogo]);
  // depois de limpar, o que sobrou (nao o que tinha antes)
  const tam = (id: string) => Math.max(0, (varr[id]?.size ?? 0) - (limpos[id]?.freed ?? 0));
  const doGrupo = (g: string) => (catalogo ?? []).filter((i) => i.group === g).reduce((s, i) => s + tam(i.id), 0);
  const selecionados = (catalogo ?? []).filter((i) => marcados.has(i.id));
  const total = selecionados.reduce((s, i) => s + (varr[i.id]?.size ?? 0), 0);
  const liberado = Object.values(limpos).reduce((s, l) => s + l.freed, 0);
  const adminTravados = (catalogo ?? []).filter((i) => i.admin && !temAdmin && tam(i.id) > 0).length;
  const adminBytes = (catalogo ?? []).filter((i) => i.admin && !temAdmin).reduce((s, i) => s + tam(i.id), 0);
  const comLixeira = marcados.has("recycle");
  const falhas = Object.values(limpos).filter((l) => l.erro);

  const alternar = (i: ItemCatalogo) => {
    if (fase !== "ready" || (i.admin && !temAdmin) || tam(i.id) === 0) return;
    mexeu.current = true;
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(i.id)) n.delete(i.id);
      else n.add(i.id);
      return n;
    });
  };

  async function limpar() {
    setFase("cleaning");
    const antes = (await discoLivre().catch(() => undefined)) ?? disco.before; // o disco de agora, nao o de quando abriu
    setDisco({ before: antes });
    const pelaTarefa = selecionados.filter((i) => i.admin && !souAdmin);
    for (const i of selecionados.filter((x) => !(x.admin && !souAdmin))) {
      if (!vivo.current) return;
      setTrabalhando(i.id);
      const l = await chamar<Limpo>("clean_run_one", { id: i.id }).catch((e) => ({ id: i.id, freed: 0, files: 0, kept: 0, erro: String(e) }));
      setLimpos((a) => ({ ...a, [i.id]: l }));
    }
    if (pelaTarefa.length && vivo.current) {
      setTrabalhando(pelaTarefa[0].id);
      try {
        const ls = await chamar<Limpo[]>("limpar_admin", { ids: pelaTarefa.map((i) => i.id) });
        for (const l of ls) setLimpos((a) => ({ ...a, [l.id]: l }));
      } catch (e) {
        setErro(String(e));
      }
    }
    setTrabalhando(null);
    const depois = await discoLivre().catch(() => undefined);
    setDisco({ before: antes, after: depois });
    setFase("done");
    localStorage.removeItem(CACHE); // o que foi medido ja nao vale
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
  const discoAgora = disco.after ?? disco.before;
  // durante a limpeza a barra anda com o liberado; no fim usa o numero real do disco
  const liberadoNaBarra = disco.after ? 0 : limpando ? liberado : 0;

  return (
    <div className="cleaner otz-limpeza">
      <div className="clean-top">
        <div className="big-num">
          {fase === "scanning" ? <span className="sk big" /> : fase === "done" ? <CheckDesenhado /> : null}
          {fase !== "scanning" && (
            <>
              <b>
                <Contador key={`${limpando ? "livre" : "total"}-${numero.u}`} to={numero.v} duration={limpando ? 0.5 : 0.9} />
              </b>
              <em>{numero.u}</em>
            </>
          )}
          <span className="muted">{fase === "scanning" ? "Analisando o computador…" : fase === "cleaning" ? "liberados até agora" : fase === "done" ? "liberados" : "podem ser liberados"}</span>
          {fase === "ready" && medidoEm > 0 && (
            <span className={`otz-medido muted small${atualizando ? " on" : ""}`}>{atualizando ? "atualizando a medição…" : `medido ${haQuanto(Date.now() - medidoEm)}`}</span>
          )}
        </div>
        {discoAgora && <BarraDoDisco disco={discoAgora} liberavel={fase === "ready" || fase === "confirm" ? total : 0} liberado={liberadoNaBarra} />}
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
              const falhou = l?.erro || v?.erro;
              return (
                <motion.button
                  key={i.id}
                  role="checkbox"
                  aria-checked={on}
                  aria-disabled={travado || undefined}
                  className={`csq card card-elevated${on ? " on is-selected" : ""}${travado ? " locked" : ""}${trabalhando === i.id ? " working" : ""}${falhou ? " otz-falhou" : ""}`}
                  title={falhou ? `Não deu: ${falhou}` : travado ? "Precisa de administrador" : i.note}
                  onClick={() => alternar(i)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={l && !l.erro ? { opacity: 0.62, y: 0, scale: 0.94 } : { opacity: 1, y: 0, scale: 1 }}
                  transition={{ ...mola.entrance, delay: l ? 0 : atrasoEmCascata(k) }}
                  whileTap={travado ? undefined : { scale: 0.97, transition: mola.snappy }}
                >
                  <Marca on={(on || !!l) && !l?.erro}>{falhou ? Icone.warn : travado ? Icone.shield : null}</Marca>
                  <motion.span className="cico" animate={l && l.freed > 0 ? { scale: [1, 1.15, 0.6], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }} transition={{ duration: 0.45, ease: EASE_PAGINA }}>
                    <Desenho name={ICONE_DO_ITEM[i.id] ?? ICONE_DO_GRUPO[i.group] ?? "box"} size={28} />
                  </motion.span>
                  <strong>{i.label}</strong>
                  <span className="csize">
                    {l?.erro ? "não deu para limpar" : l ? `−${formatarBytes(l.freed)}` : v?.erro ? "não deu para medir" : v ? (v.size > 0 ? formatarBytes(v.size) : v.found ? "já limpo" : "não encontrado") : <span className="sk line" />}
                  </span>
                  {trabalhando === i.id && <span className="spinbar" />}
                </motion.button>
              );
            })}
        </motion.div>
      </AnimatePresence>
      {erro && <p className="err">{erro}</p>}
      {fase === "done" && falhas.length > 0 && (
        <p className="err">
          {falhas.length} {falhas.length === 1 ? "item não foi limpo" : "itens não foram limpos"} (passe o mouse no item para ver o motivo).
        </p>
      )}
      <div className="clean-actions">
        <motion.div className="bx-dock" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.25 } }}>
          <span className={`dest${fase === "cleaning" || fase === "scanning" || atualizando ? " on" : ""}`} role="status" aria-live="polite">
            <i className="dot" />
            {fase === "cleaning"
              ? "Limpando…"
              : fase === "done"
                ? `${Object.values(limpos).reduce((s, l) => s + l.files, 0).toLocaleString("pt-BR")} arquivos removidos`
                : `${selecionados.length} selecionados`}
          </span>
          <Botao variant="secondary" disabled={!catalogo || fase === "scanning" || fase === "cleaning" || atualizando} onClick={() => catalogo && varrer(catalogo, temAdmin, tarefaAdmin && !souAdmin)}>
            {fase === "done" ? "Analisar de novo" : "Reanalisar"}
          </Botao>
          {fase !== "done" && (
            <Botao variant="danger" disabled={fase !== "ready" || selecionados.length === 0} onClick={() => setFase("confirm")}>
              Limpar {formatarBytes(total)}
            </Botao>
          )}
        </motion.div>
      </div>
      {catalogo && <LimpezaAutomatica catalogo={catalogo} marcados={marcados} />}
      <Confirmar
        aberto={fase === "confirm"}
        titulo="Limpar agora?"
        confirmar={
          <>
            {Icone.trashSm}Sim, limpar
          </>
        }
        onCancelar={() => setFase("ready")}
        onConfirmar={limpar}
      >
        <p className="muted small">
          Serão apagados {selecionados.length} {selecionados.length === 1 ? "item" : "itens"} (≈ {formatarBytes(total)}). Arquivos em uso ficam.
          {comLixeira && <b className="otz-alerta"> A Lixeira está marcada: o que estiver nela não volta.</b>}
        </p>
      </Confirmar>
    </div>
  );
}
