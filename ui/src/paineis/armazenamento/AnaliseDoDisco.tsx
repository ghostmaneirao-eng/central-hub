// Analise do disco (`xee`): escolhe disco ou pasta, analisa em segundo plano (eventos arm-progresso e
// arm-fim), mostra rosca por tipo, sugestoes, pastas (navegaveis) e maiores arquivos, com Lixeira.
import { open } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamar } from "../../api";
import { formatarBytes } from "../../lib/projetos";
import { Botao } from "../../ui/Botao";
import { Cartao } from "../../ui/Cartao";

export const CORES = ["#3B9CFF", "#30D158", "#FF9F0A", "#BF5AF2", "#64D2FF", "#FF375F", "#FFD60A", "#8E8E93"];
export const CATEGORIAS = ["Documentos", "Imagens", "Vídeos", "Áudio", "Compactados", "Programas", "Sistema e cache", "Outros"];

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
interface Pasta {
  caminho: string;
  nome: string;
  tamanho: number;
  tem_filhos: boolean;
}
interface Conteudo {
  tamanho: number;
  arquivos: number;
  categorias: number[];
  pastas: Pasta[];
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
const maiores = (categoria?: number | null) => chamar<Arquivo[]>("arm_maiores", { categoria: categoria ?? null });

function Rosca({ valores, total }: { valores: number[]; total: number }) {
  const volta = 2 * Math.PI * 58;
  let andado = 0;
  return (
    <svg className="arm-rosca" viewBox="0 0 160 160" role="img" aria-label="Tamanho por tipo de arquivo">
      <circle cx="80" cy="80" r={58} fill="none" stroke="var(--field)" strokeWidth="18" />
      {total > 0 &&
        valores.map((v, i) => {
          if (v <= 0) return null;
          const arco = (v / total) * volta;
          const desloc = -andado;
          andado += arco;
          return (
            <circle key={i} cx="80" cy="80" r={58} fill="none" stroke={CORES[i]} strokeWidth="18" strokeDasharray={`${arco} ${volta - arco}`} strokeDashoffset={desloc} transform="rotate(-90 80 80)">
              <title>
                {CATEGORIAS[i]}: {formatarBytes(v)}
              </title>
            </circle>
          );
        })}
      <text x="80" y="76" textAnchor="middle" className="arm-rosca-num">
        {formatarBytes(total)}
      </text>
      <text x="80" y="95" textAnchor="middle" className="arm-rosca-rot">
        no total
      </text>
    </svg>
  );
}

export const Barra = ({ pct, cor }: { pct: number; cor: string }) => (
  <div className="arm-barra">
    <span style={{ transform: `scaleX(${Math.max(1, Math.min(100, pct)) / 100})`, background: cor }} />
  </div>
);

export function AnaliseDoDisco() {
  const [lista, setLista] = useState<Disco[] | null>(null);
  const [st, setSt] = useState<Status | null>(null);
  const [conteudo, setConteudo] = useState<Conteudo | null>(null);
  const [atual, setAtual] = useState("");
  const [grandes, setGrandes] = useState<Arquivo[]>([]);
  const [categoria, setCategoria] = useState<number | null>(null);
  const [prog, setProg] = useState({ arquivos: 0, bytes: 0, pasta: "" });
  const [confirmar, setConfirmar] = useState<{ caminho: string; tamanho: number } | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);

  const carregar = useCallback(
    async (caminho: string) => {
      const c = await pasta(caminho);
      setConteudo(c);
      setAtual(caminho);
      setSugestoes(await chamar<Sugestao[]>("arm_sugestoes").catch(() => []));
      setGrandes(await maiores(categoria).catch(() => []));
    },
    [categoria],
  );

  useEffect(() => {
    discos()
      .then(setLista)
      .catch((e) => setErro(String(e)));
    status().then(async (s) => {
      setSt(s);
      if (s.estado === "pronto") await carregar(s.raiz).catch((e) => setErro(String(e)));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const fora: (() => void)[] = [];
    let vivo = true;
    listen<typeof prog>("arm-progresso", (e) => setProg(e.payload)).then((f) => (vivo ? fora.push(f) : f()));
    listen("arm-fim", async () => {
      const s = await status();
      setSt(s);
      if (s.estado === "pronto") await carregar(s.raiz).catch((e) => setErro(String(e)));
    }).then((f) => (vivo ? fora.push(f) : f()));
    return () => {
      vivo = false;
      fora.forEach((f) => f());
    };
  }, [carregar]);

  useEffect(() => {
    if (st?.estado === "pronto")
      maiores(categoria)
        .then(setGrandes)
        .catch(() => {});
  }, [categoria, st]);

  async function analisar(raiz: string) {
    setErro("");
    setAviso("");
    setConteudo(null);
    setCategoria(null);
    setProg({ arquivos: 0, bytes: 0, pasta: raiz });
    try {
      await chamar("arm_analisar", { raiz });
      setSt({ estado: "analisando", raiz, arquivos: 0, bytes: 0, erro: "" });
    } catch (e) {
      setErro(String(e));
    }
  }
  // sentido do mergulho: 1 entra (cresce a partir da linha clicada), -1 sobe (encolhe)
  const [mergulho, setMergulho] = useState({ sentido: 1, y: 0 });
  async function entrar(p: Pasta, y: number) {
    try {
      setMergulho({ sentido: 1, y });
      setConteudo(await pasta(p.caminho));
      setAtual(p.caminho);
    } catch (e) {
      setErro(String(e));
    }
  }
  function subir() {
    if (!st?.raiz || atual === st.raiz) return;
    const pai = atual.replace(/[\\/][^\\/]+[\\/]?$/, "") || st.raiz;
    const destino = pai.length < st.raiz.length ? st.raiz : pai;
    setMergulho({ sentido: -1, y: 0 });
    pasta(destino)
      .then((c) => {
        setConteudo(c);
        setAtual(destino);
      })
      .catch(() => setAtual(st.raiz));
  }
  async function paraLixeira(alvo: { caminho: string }) {
    setConfirmar(null);
    setErro("");
    setAviso("");
    try {
      await chamar("arm_lixeira", { caminho: alvo.caminho });
      setAviso("Mandado para a Lixeira e os totais foram atualizados. Para liberar o espaço de vez, esvazie a Lixeira.");
      if (st) await carregar(atual || st.raiz).catch(() => {});
    } catch (e) {
      setErro(String(e));
    }
  }

  const analisando = st?.estado === "analisando";
  const pronto = st?.estado === "pronto" && conteudo;
  const valores = useMemo(() => (conteudo ? conteudo.categorias : []), [conteudo]);
  const total = valores.reduce((s, v) => s + v, 0);
  const trilha = st?.raiz && atual ? atual.replace(st.raiz, "").split(/[\\/]/).filter(Boolean) : [];

  return (
    <div className="arm">
      {erro && (
        <p className="erro-box" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="arm-aviso" role="status">
          {aviso}
        </p>
      )}
      {!analisando && !pronto && (
        <section className="arm-discos" aria-label="Discos">
          <h3 className="arm-titulo">Escolha o que analisar</h3>
          <div className="arm-grade">
            {(lista ?? []).map((d) => {
              const usado = d.total - d.livre;
              const pct = d.total ? (usado / d.total) * 100 : 0;
              return (
                <Cartao key={d.raiz} as="button" variant="selectable" className="arm-disco" onClick={() => analisar(d.raiz)}>
                  <b>Disco {d.letra}:</b>
                  <Barra pct={pct} cor={pct > 90 ? "#FF453A" : "#3B9CFF"} />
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
        <section className="arm-analisando" role="status" aria-live="polite">
          <div className="arm-skel-rosca sk" />
          <div className="arm-skel-lista">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="sk block" style={{ height: 36 }} />
            ))}
          </div>
          <p className="arm-prog">
            <b>Analisando {st?.raiz}</b>
            <br />
            <span className="muted small">
              {prog.arquivos.toLocaleString("pt-BR")} arquivos · {formatarBytes(prog.bytes)}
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
            <div className="arm-trilha">
              <Botao variant="secondary" onClick={subir} disabled={atual === st?.raiz}>
                Subir
              </Botao>
              <span className="muted small">
                {st?.raiz}
                {trilha.length ? " › " + trilha.join(" › ") : ""}
              </span>
            </div>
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
            <Rosca valores={valores} total={total} />
            <div className="arm-legenda">
              {CATEGORIAS.map((c, i) => (
                <button key={c} className={`arm-leg ${categoria === i ? "on" : ""}`} onClick={() => setCategoria(categoria === i ? null : i)} aria-pressed={categoria === i}>
                  <i style={{ background: CORES[i] }} />
                  <span>{c}</span>
                  <b>{formatarBytes(valores[i] ?? 0)}</b>
                </button>
              ))}
            </div>
          </div>
          {atual === st?.raiz && sugestoes.length > 0 && (
            <Cartao as="section" className="arm-sug" aria-label="Sugestões">
              <h3 className="arm-titulo">
                Sugestões <span className="muted small">lugares que costumam acumular espaço</span>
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
          <div className="arm-duas">
            <motion.section
              key={atual}
              className="arm-lista"
              aria-label="Pastas"
              initial={{ opacity: 0, scale: mergulho.sentido > 0 ? 0.9 : 1.08 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: `50% ${mergulho.y}px` }}
            >
              <h3 className="arm-titulo">
                Pastas{" "}
                <span className="muted small">
                  {formatarBytes(conteudo.tamanho)} · {conteudo.arquivos.toLocaleString("pt-BR")} arquivos
                </span>
              </h3>
              {conteudo.pastas.length === 0 && <p className="muted">Nada grande aqui dentro.</p>}
              {conteudo.pastas.map((p) => (
                <div key={p.caminho} className="arm-item">
                  <button className="arm-nav" onClick={(e) => entrar(p, (e.currentTarget.parentElement?.offsetTop ?? 0))} disabled={!p.tem_filhos} title={p.caminho}>
                    <span className="arm-nome">{p.nome}</span>
                    <span className="muted small">{formatarBytes(p.tamanho)}</span>
                  </button>
                  <Barra pct={conteudo.tamanho ? (p.tamanho / conteudo.tamanho) * 100 : 0} cor="#3B9CFF" />
                  <div className="arm-acoes">
                    <Botao variant="secondary" size="sm" onClick={() => abrir(p.caminho).catch((e) => setErro(String(e)))}>
                      Abrir
                    </Botao>
                    <Botao variant="secondary" size="sm" aria-label={`Mover para a lixeira: ${p.nome}`} onClick={() => setConfirmar(p)}>
                      Lixeira
                    </Botao>
                  </div>
                </div>
              ))}
              {conteudo.pequenos > 0 && <p className="muted small">+ {formatarBytes(conteudo.pequenos)} em pastas pequenas</p>}
            </motion.section>
            <section className="arm-lista" aria-label="Maiores arquivos">
              <h3 className="arm-titulo">Maiores arquivos {categoria !== null && <span className="muted small">· {CATEGORIAS[categoria]}</span>}</h3>
              {grandes.length === 0 && <p className="muted">Nenhum arquivo grande{categoria !== null ? " desse tipo" : ""}.</p>}
              {grandes.slice(0, 40).map((a) => {
                const nome = a.caminho.split(/[\\/]/).pop();
                return (
                  <div key={a.caminho} className="arm-item">
                    <div className="arm-nav arm-arq">
                      <span className="arm-nome" title={a.caminho}>
                        {nome}
                      </span>
                      <span className="muted small">{formatarBytes(a.tamanho)}</span>
                    </div>
                    <div className="arm-acoes">
                      <Botao variant="secondary" size="sm" onClick={() => abrir(a.caminho).catch((e) => setErro(String(e)))}>
                        Abrir
                      </Botao>
                      <Botao variant="secondary" size="sm" aria-label={`Mover para a lixeira: ${nome}`} onClick={() => setConfirmar(a)}>
                        Lixeira
                      </Botao>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        </>
      )}
      {confirmar && (
        <div className="arm-modal" role="dialog" aria-modal="true" aria-label="Confirmar">
          <div className="arm-modal-caixa glass-overlay">
            <b>Mandar para a Lixeira?</b>
            <p className="muted small">
              {confirmar.caminho} · {formatarBytes(confirmar.tamanho)}
            </p>
            <p className="muted small">Dá para restaurar pela Lixeira do Windows. Nada é apagado de vez.</p>
            <div className="arm-acoes-modal">
              <Botao variant="secondary" onClick={() => setConfirmar(null)}>
                Cancelar
              </Botao>
              <Botao variant="danger" onClick={() => void paraLixeira(confirmar)}>
                Mandar para a Lixeira
              </Botao>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
