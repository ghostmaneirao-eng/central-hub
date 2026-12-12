// Analise do disco: escolhe disco ou pasta, analisa em segundo plano (eventos arm-progresso e arm-fim, com
// porcentagem e tempo restante), mostra a rosca por tipo (animada; clicar filtra o mapa e os arquivos),
// sugestoes, o mapa de blocos das pastas (navegavel) e os maiores arquivos, com Lixeira e Desfazer.
import { open } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { EASE_PAGINA } from "../../lib/movimento";
import { formatarBytes } from "../../lib/projetos";
import { Botao } from "../../ui/Botao";
import { Cartao } from "../../ui/Cartao";
import { CATEGORIAS, corDaCategoria } from "./categorias";
import { Confirmar } from "./Confirmar";
import { Mapa, type Bloco } from "./Mapa";

interface Disco {
  raiz: string;
  letra: string;
  total: number;
  livre: number;
}
interface Status {
  estado: "parado" | "analisando" | "pronto" | "erro" | string;
  raiz: string;
  arquivos: number;
  bytes: number;
  erro: string;
}
interface Conteudo {
  tamanho: number;
  arquivos: number;
  categorias: number[];
  pastas: Bloco[];
  pequenos: number;
}
interface Arquivo {
  caminho: string;
  tamanho: number;
}
interface Sugestao {
  titulo: string;
  tamanho: number;
  dica: string;
  caminho: string;
}

const pasta = (caminho: string) => chamar<Conteudo>("arm_pasta", { caminho });
const status = () => chamar<Status>("arm_status");
const discos = () => chamar<Disco[]>("arm_discos");
const abrir = (caminho: string) => chamar<void>("arm_abrir", { caminho });
const maiores = (categoria: number | null) => chamar<Arquivo[]>("arm_maiores", { categoria });
const chaveDisco = (p: string) => p.replace(/[\\/]+$/, "").toLowerCase();

/** Rosca por tipo: os arcos se desenham em cascata; passar o mouse destaca, clicar filtra. */
function Rosca({ valores, total, ativo, onEscolher }: { valores: number[]; total: number; ativo: number | null; onEscolher: (i: number | null) => void }) {
  const [sobre, setSobre] = useState<number | null>(null);
  const volta = 2 * Math.PI * 58;
  const foco = sobre ?? ativo;
  let andado = 0;
  return (
    <svg className="arm-rosca otz-rosca" viewBox="0 0 160 160" role="img" aria-label="Tamanho por tipo de arquivo">
      <circle cx="80" cy="80" r={58} fill="none" stroke="var(--field)" strokeWidth="18" />
      {total > 0 &&
        valores.map((v, i) => {
          if (v <= 0) return null;
          const arco = (v / total) * volta;
          const desloc = -andado;
          andado += arco;
          return (
            <motion.circle
              key={i}
              cx="80"
              cy="80"
              r={58}
              fill="none"
              stroke={corDaCategoria(i)}
              strokeLinecap="butt"
              strokeDashoffset={desloc}
              transform="rotate(-90 80 80)"
              style={{ cursor: "pointer" }}
              initial={{ strokeDasharray: `0 ${volta}` }}
              animate={{ strokeDasharray: `${arco} ${volta - arco}`, strokeWidth: foco === i ? 24 : 18, opacity: foco == null || foco === i ? 1 : 0.35 }}
              transition={{ strokeDasharray: { duration: 0.7, ease: EASE_PAGINA, delay: i * 0.06 }, default: { duration: 0.2 } }}
              onMouseEnter={() => setSobre(i)}
              onMouseLeave={() => setSobre(null)}
              onClick={() => onEscolher(ativo === i ? null : i)}
            >
              <title>
                {CATEGORIAS[i]}: {formatarBytes(v)}
              </title>
            </motion.circle>
          );
        })}
      <text x="80" y="76" textAnchor="middle" className="arm-rosca-num">
        {formatarBytes(foco == null ? total : (valores[foco] ?? 0))}
      </text>
      <text x="80" y="95" textAnchor="middle" className="arm-rosca-rot">
        {foco == null ? "no total" : CATEGORIAS[foco].toLowerCase()}
      </text>
    </svg>
  );
}

/** Barra que cresce ao aparecer; zero nao desenha nada. */
export const Barra = ({ pct, cor, atraso = 0 }: { pct: number; cor: string; atraso?: number }) => (
  <div className="arm-barra">
    {pct > 0 && (
      <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(100, Math.max(0.6, pct)) / 100 }} transition={{ duration: 0.6, ease: EASE_PAGINA, delay: atraso }} style={{ background: cor }} />
    )}
  </div>
);

/** "2 min", "40 s": tempo restante estimado pela velocidade media ate aqui. */
function falta(lidos: number, total: number, desde: number) {
  const seg = (Date.now() - desde) / 1000;
  if (lidos <= 0 || seg < 3 || lidos >= total) return "";
  const resto = ((total - lidos) / lidos) * seg;
  return resto < 60 ? `cerca de ${Math.max(5, Math.round(resto / 5) * 5)} s` : `cerca de ${Math.round(resto / 60)} min`;
}

export function AnaliseDoDisco() {
  const [lista, setLista] = useState<Disco[] | null>(null);
  const [st, setSt] = useState<Status | null>(null);
  const [conteudo, setConteudo] = useState<Conteudo | null>(null);
  const [atual, setAtual] = useState("");
  const [grandes, setGrandes] = useState<Arquivo[]>([]);
  const [categoria, setCategoria] = useState<number | null>(null);
  const [prog, setProg] = useState({ arquivos: 0, bytes: 0, pasta: "" });
  const [inicio, setInicio] = useState(Date.now());
  const [confirmar, setConfirmar] = useState<{ caminho: string; tamanho: number } | null>(null);
  const [erro, setErro] = useState("");
  const [desfazer, setDesfazer] = useState<{ caminho: string; nome: string } | null>(null);
  const [aviso, setAviso] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [mergulho, setMergulho] = useState({ sentido: 1, y: 0 });
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  /** Pasta + sugestoes. Os maiores arquivos tem o efeito proprio (dependem do filtro). */
  const carregar = useCallback(async (caminho: string) => {
    const [c, s] = await Promise.all([pasta(caminho), chamar<Sugestao[]>("arm_sugestoes").catch(() => [])]);
    if (!vivo.current) return;
    setConteudo(c);
    setAtual(caminho);
    setSugestoes(s);
  }, []);

  useEffect(() => {
    discos()
      .then(setLista)
      .catch((e) => setErro(String(e)));
    status()
      .then(async (s) => {
        setSt(s);
        if (s.estado === "pronto") await carregar(s.raiz);
      })
      .catch((e) => setErro(String(e)));
  }, [carregar]);

  // eventos ligados uma vez so (antes religavam a cada troca de filtro)
  useEffect(() => {
    const fora: (() => void)[] = [];
    let ligado = true;
    const guardar = (f: () => void) => (ligado ? fora.push(f) : f());
    listen<typeof prog>("arm-progresso", (e) => setProg(e.payload)).then(guardar);
    listen("arm-fim", async () => {
      const s = await status();
      setSt(s);
      if (s.estado === "pronto") await carregar(s.raiz).catch((e) => setErro(String(e)));
    }).then(guardar);
    return () => {
      ligado = false;
      fora.forEach((f) => f());
    };
  }, [carregar]);

  const pronto = st?.estado === "pronto" && !!conteudo;
  useEffect(() => {
    if (!pronto) return;
    let atual = true;
    maiores(categoria)
      .then((g) => atual && setGrandes(g))
      .catch(() => {});
    return () => {
      atual = false;
    };
  }, [categoria, pronto, conteudo]);

  useEffect(() => {
    if (!desfazer) return;
    const t = setTimeout(() => setDesfazer(null), 9000);
    return () => clearTimeout(t);
  }, [desfazer]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  async function analisar(raiz: string) {
    setErro("");
    setAviso("");
    setDesfazer(null);
    setConteudo(null);
    setCategoria(null);
    setProg({ arquivos: 0, bytes: 0, pasta: raiz });
    setInicio(Date.now());
    try {
      await chamar("arm_analisar", { raiz });
      setSt({ estado: "analisando", raiz, arquivos: 0, bytes: 0, erro: "" });
    } catch (e) {
      setErro(String(e));
    }
  }
  async function entrar(p: Bloco, y: number) {
    try {
      setMergulho({ sentido: 1, y });
      setConteudo(await pasta(p.caminho));
      setAtual(p.caminho);
    } catch (e) {
      setErro(String(e));
    }
  }
  function irPara(destino: string) {
    setMergulho({ sentido: -1, y: 0 });
    pasta(destino)
      .then((c) => {
        setConteudo(c);
        setAtual(destino);
      })
      .catch((e) => setErro(String(e)));
  }
  async function paraLixeira(alvo: { caminho: string }) {
    setConfirmar(null);
    setErro("");
    try {
      await chamar("arm_lixeira", { caminho: alvo.caminho });
      setDesfazer({ caminho: alvo.caminho, nome: alvo.caminho.split(/[\\/]/).pop() || alvo.caminho });
      if (st) await carregar(atual || st.raiz).catch(() => {});
    } catch (e) {
      setErro(String(e));
    }
  }
  async function restaurar() {
    if (!desfazer) return;
    const d = desfazer;
    setDesfazer(null);
    try {
      await chamar("arm_restaurar", { caminho: d.caminho });
      setAviso(`"${d.nome}" voltou para o lugar. Analise de novo para ele entrar nos totais.`);
    } catch (e) {
      setErro(String(e));
    }
  }

  const analisando = st?.estado === "analisando";
  const valores = useMemo(() => conteudo?.categorias ?? [], [conteudo]);
  const total = valores.reduce((s, v) => s + v, 0);
  const raiz = st?.raiz ?? "";
  // trilha clicavel: cada pedaco volta direto para aquela pasta
  const trilha = useMemo(() => {
    if (!raiz || !atual) return [];
    const partes = atual.slice(raiz.length).split(/[\\/]/).filter(Boolean);
    const sep = raiz.endsWith("\\") || raiz.endsWith("/") ? "" : "\\";
    return partes.map((nome, i) => ({ nome, caminho: raiz + sep + partes.slice(0, i + 1).join("\\") }));
  }, [raiz, atual]);
  // porcentagem: bytes lidos sobre o espaco usado do disco (so quando a analise e de um disco inteiro)
  const discoDaAnalise = (lista ?? []).find((d) => chaveDisco(d.raiz) === chaveDisco(raiz));
  const usadoDoDisco = discoDaAnalise ? discoDaAnalise.total - discoDaAnalise.livre : 0;
  const pctAnalise = usadoDoDisco ? Math.min(99, (prog.bytes / usadoDoDisco) * 100) : null;

  return (
    <div className="arm otz-arm">
      <AnimatePresence>
        {erro && (
          <motion.p key="erro" className="erro-box" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {erro}
          </motion.p>
        )}
        {desfazer && (
          <motion.div key="desfazer" className="otz-toast" role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.25, ease: EASE_PAGINA }}>
            <span>
              <b>{desfazer.nome}</b> foi para a Lixeira.
            </span>
            <Botao variant="secondary" size="sm" onClick={restaurar}>
              Desfazer
            </Botao>
            <i className="otz-toast-tempo" />
          </motion.div>
        )}
        {aviso && (
          <motion.p key="aviso" className="arm-aviso" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {aviso}
          </motion.p>
        )}
      </AnimatePresence>

      {!analisando && !pronto && (
        <section className="arm-discos" aria-label="Discos">
          <h3 className="arm-titulo">Escolha o que analisar</h3>
          <div className="arm-grade">
            {(lista ?? []).map((d, k) => {
              const usado = d.total - d.livre;
              const pct = d.total ? (usado / d.total) * 100 : 0;
              return (
                <Cartao key={d.raiz} as="button" variant="selectable" className="arm-disco" onClick={() => analisar(d.raiz)}>
                  <b>Disco {d.letra}:</b>
                  <Barra pct={pct} cor={pct > 90 ? "var(--red)" : "var(--azul)"} atraso={k * 0.06} />
                  <span className="muted small">
                    {formatarBytes(usado)} de {formatarBytes(d.total)} usados · {formatarBytes(d.livre)} livres
                  </span>
                </Cartao>
              );
            })}
            {lista && lista.length === 0 && <p className="muted">Não encontrei discos.</p>}
            {!lista && <div className="sk block" style={{ height: 96 }} />}
          </div>
          <div className="arm-pasta-escolha">
            <Botao
              variant="secondary"
              onClick={async () => {
                const p = await open({ directory: true, title: "Escolha uma pasta para analisar" }).catch(() => null);
                if (typeof p === "string" && p) analisar(p);
              }}
            >
              Analisar uma pasta…
            </Botao>
          </div>
        </section>
      )}

      {analisando && (
        <section className="arm-analisando otz-analisando" role="status" aria-live="polite">
          <div className="otz-prog-num">
            <b>{pctAnalise != null ? `${Math.floor(pctAnalise)}%` : prog.arquivos.toLocaleString("pt-BR")}</b>
            <span className="muted small">{pctAnalise != null ? "analisado" : "arquivos lidos"}</span>
          </div>
          <div className={`otz-prog-barra${pctAnalise == null ? " indeterminada" : ""}`}>
            <motion.span animate={{ scaleX: (pctAnalise ?? 30) / 100 }} transition={{ duration: 0.4, ease: "easeOut" }} />
          </div>
          <p className="arm-prog">
            <b>Analisando {raiz}</b>
            <br />
            <span className="muted small">
              {prog.arquivos.toLocaleString("pt-BR")} arquivos · {formatarBytes(prog.bytes)}
              {pctAnalise != null && usadoDoDisco ? ` · ${falta(prog.bytes, usadoDoDisco, inicio)}` : ""}
            </span>
          </p>
          <p className="muted small arm-pasta-atual">{prog.pasta}</p>
          <Botao variant="secondary" onClick={() => void chamar("arm_cancelar")}>
            Cancelar
          </Botao>
        </section>
      )}

      {pronto && conteudo && (
        <>
          <div className="arm-topo">
            <nav className="arm-trilha otz-trilha" aria-label="Caminho">
              <button className="otz-migalha" disabled={atual === raiz} onClick={() => irPara(raiz)}>
                {raiz}
              </button>
              {trilha.map((t, i) => (
                <span key={t.caminho} className="otz-migalha-par">
                  <span className="muted">›</span>
                  <button className="otz-migalha" disabled={i === trilha.length - 1} onClick={() => irPara(t.caminho)}>
                    {t.nome}
                  </button>
                </span>
              ))}
            </nav>
            <Botao
              variant="secondary"
              onClick={() => {
                setConteudo(null);
                setSt(null);
                status().then(setSt);
                discos().then(setLista);
              }}
            >
              Trocar disco
            </Botao>
          </div>
          <div className="arm-resumo">
            <Rosca valores={valores} total={total} ativo={categoria} onEscolher={setCategoria} />
            <div className="arm-legenda">
              {CATEGORIAS.map((c, i) => (
                <button key={c} className={`arm-leg ${categoria === i ? "on" : ""}`} onClick={() => setCategoria(categoria === i ? null : i)} aria-pressed={categoria === i}>
                  <i style={{ background: corDaCategoria(i) }} />
                  <span>{c}</span>
                  <b>{formatarBytes(valores[i] ?? 0)}</b>
                </button>
              ))}
            </div>
          </div>
          {atual === raiz && sugestoes.length > 0 && (
            <Cartao as="section" className="arm-sug otz-sug" aria-label="Sugestões">
              <h3 className="arm-titulo">
                {sugestoes.length > 1 ? (
                  <>
                    Dá para liberar até <b className="otz-destaque">{formatarBytes(sugestoes.reduce((s, x) => s + x.tamanho, 0))}</b>
                  </>
                ) : (
                  "Dá para liberar"
                )}{" "}
                <span className="muted small">em lugares que costumam acumular espaço</span>
              </h3>
              {sugestoes.map((s) => (
                <div key={s.caminho} className="arm-sug-item">
                  <div className="arm-sug-txt">
                    <b>{s.titulo}</b> <span className="muted small">{formatarBytes(s.tamanho)}</span>
                    <p className="muted small">{s.dica}</p>
                    <p className="muted small arm-sug-cam" title={s.caminho}>
                      {s.caminho}
                    </p>
                  </div>
                  <Botao variant="secondary" size="sm" onClick={() => abrir(s.caminho).catch((e) => setErro(String(e)))}>
                    Abrir
                  </Botao>
                </div>
              ))}
            </Cartao>
          )}
          <motion.section
            key={atual}
            className="otz-mapa-sec"
            aria-label="Pastas"
            initial={{ opacity: 0, scale: mergulho.sentido > 0 ? 0.94 : 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.32, ease: EASE_PAGINA }}
            style={{ transformOrigin: `50% ${mergulho.y}px` }}
          >
            <h3 className="arm-titulo">
              Pastas{categoria != null && <span className="muted small"> · só {CATEGORIAS[categoria].toLowerCase()}</span>}{" "}
              <span className="muted small">
                {conteudo.arquivos.toLocaleString("pt-BR")} arquivos · clique para entrar
              </span>
            </h3>
            <Mapa blocos={conteudo.pastas} categoria={categoria} onEntrar={entrar} />
            {conteudo.pequenos > 0 && <p className="muted small">+ {formatarBytes(conteudo.pequenos)} em pastas pequenas</p>}
            <div className="otz-pastas-acoes">
              {conteudo.pastas.slice(0, 8).map((p) => (
                <span key={p.caminho} className="otz-chip">
                  <button onClick={() => abrir(p.caminho).catch((e) => setErro(String(e)))} title={`Abrir ${p.caminho}`}>
                    {p.nome}
                  </button>
                  <button className="otz-chip-x" aria-label={`Mandar para a Lixeira: ${p.nome}`} title="Mandar para a Lixeira" onClick={() => setConfirmar(p)}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          </motion.section>
          <section className="arm-lista" aria-label="Maiores arquivos">
            <h3 className="arm-titulo">Maiores arquivos {categoria !== null && <span className="muted small">· {CATEGORIAS[categoria]}</span>}</h3>
            {grandes.length === 0 && <p className="muted">Nenhum arquivo grande{categoria !== null ? " desse tipo" : ""}.</p>}
            {grandes.slice(0, 40).map((a, k) => {
              const nome = a.caminho.split(/[\\/]/).pop();
              return (
                <motion.div key={a.caminho} className="arm-item otz-hover-acoes" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(k, 10) * 0.02 }}>
                  <div className="arm-nav arm-arq">
                    <span className="arm-nome" title={a.caminho}>
                      {nome}
                    </span>
                    <span className="muted small">{formatarBytes(a.tamanho)}</span>
                  </div>
                  <Barra pct={grandes[0]?.tamanho ? (a.tamanho / grandes[0].tamanho) * 100 : 0} cor={categoria != null ? corDaCategoria(categoria) : "var(--azul)"} atraso={Math.min(k, 10) * 0.02} />
                  <div className="arm-acoes">
                    <Botao variant="secondary" size="sm" onClick={() => abrir(a.caminho).catch((e) => setErro(String(e)))}>
                      Abrir
                    </Botao>
                    <Botao variant="secondary" size="sm" aria-label={`Mover para a lixeira: ${nome}`} onClick={() => setConfirmar(a)}>
                      Lixeira
                    </Botao>
                  </div>
                </motion.div>
              );
            })}
          </section>
        </>
      )}
      <Confirmar aberto={!!confirmar} titulo="Mandar para a Lixeira?" confirmar="Mandar para a Lixeira" onCancelar={() => setConfirmar(null)} onConfirmar={() => confirmar && void paraLixeira(confirmar)}>
        {confirmar && (
          <>
            <p className="muted small otz-quebra">
              {confirmar.caminho} · {formatarBytes(confirmar.tamanho)}
            </p>
            <p className="muted small">Dá para desfazer logo depois, ou restaurar pela Lixeira do Windows. Nada é apagado de vez.</p>
          </>
        )}
      </Confirmar>
    </div>
  );
}
