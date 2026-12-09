// Pagina de um app (`vne`): barra com icone, nome, abas App/Detalhes e acoes; palco com a pagina do app
// (iframe da primeira acao com url), painel nativo, terminal de servidor ou tela de lancamento; aba
// Detalhes com tamanho, tipo, estado, acoes e o que os scripts instalaram.
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CartaoHolofote } from "../efeitos/CartaoHolofote";
import { definirAvancado, explicarErro, useAvancado } from "../lib/avancado";
import { EASE_PAGINA, mola } from "../lib/movimento";
import {
  abrirPasta,
  abrirSteam,
  derrubarPorta,
  descobrirInstalacoes,
  esperar,
  portaAberta,
  portaDaUrl,
  rodarAcao,
  type Acao,
  type Projeto,
} from "../lib/projetos";
import type { useProcessos } from "../lib/useProcessos";
import { PainelNativo } from "../paineis/PainelNativo";
import { Abas } from "../ui/Abas";
import { Botao } from "../ui/Botao";
import { BotaoTema } from "../ui/BotaoTema";
import { Contador } from "../ui/Contador";
import { Icone, IconeDoApp } from "../ui/Icones";
import { Menu } from "../ui/Menu";
import { NomeAnimado } from "../ui/Tematizado";
import { FundoDasConfigs, FundoDoPrograma } from "../efeitos/FundoDoPrograma";
import { transicaoDeTela, useTemaVisual } from "../lib/temaVisual";
import { Terminal } from "../ui/Terminal";
import { Configuracoes, useConfigsDoApp } from "./Configuracoes";
import { LogDoServidor } from "./LogDoServidor";
import { Apresentacao, temApresentacao } from "./apresentacao/Apresentacao";

const PERMISSOES_IFRAME = "display-capture; clipboard-read; clipboard-write; fullscreen; autoplay; microphone; camera";
const TIPOS: Record<string, string> = { ferramenta: "Ferramenta", jogo: "Jogo", servidor: "Servidor" };
const NOMES_INSTALADOR: Record<string, string> = { pip: "Python (pip)", winget: "winget", npm: "npm global", ollama: "Ollama", task: "Tarefas agendadas" };

interface Props {
  project: Projeto;
  size: number | null;
  procs: ReturnType<typeof useProcessos>;
  /** porta aberta (ativo, mesmo que iniciado fora da Central) */
  up: boolean;
  onBack: () => void;
  onEmbed: (url: string, titulo: string, max: boolean) => void;
  onClean: () => void;
  onEdit: () => void;
  onUninstall: () => void;
}

type Fase = "idle" | "starting" | "ready" | "error";

export function DetalheDoApp({ project: p, size, procs, up, onClean, onEdit, onUninstall, onEmbed }: Props) {
  const [aba, setAba] = useState("app");
  // Proposta A (2026-12-08): Detalhes deixou de ser aba; abre num painel por cima do lado direito.
  const [detalhes, setDetalhes] = useState(false);
  const [guia, setGuia] = useState(false);
  const fecharGuia = useCallback(() => setGuia(false), []);
  const tela = transicaoDeTela(useTemaVisual().tema.transicao);
  const configs = useConfigsDoApp(p.path);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [instalados, setInstalados] = useState<{ kind: string; value: string }[] | null>(null);
  const [fase, setFase] = useState<Fase>("idle");
  const [cheia, setCheia] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [verLog, setVerLog] = useState(false);
  const jaIniciou = useRef<string | null>(null);
  const avancado = useAvancado();
  const temPorta = !!p.port;
  const nativo = p.native;
  // servidor "puro": tem porta e nenhuma acao abre algo
  const soServidor = !nativo && temPorta && !p.actions.some((a) => a.url || a.panel || a.window || a.steam);
  // Painel nativo (ex.: Discord Faixas OBS, cuja unica acao e "Iniciar.bat" com janela) liga pela Central mesmo
  // assim: sem isso o "Iniciar" do painel nao fazia nada e o bot nunca subia (nada era salvo).
  const comando = p.actions.find((a) => a.command && !a.panel && (!a.window || !!nativo));
  const rodando = !!procs.running[p.id];
  const primeira = p.actions[0];
  const ehServidor = p.category === "servidor";
  const url = primeira?.url;
  const abreSozinho = !!url && !ehServidor;
  const tipo = TIPOS[p.category];
  const ligado = rodando || up;

  useEffect(() => {
    descobrirInstalacoes(p.path)
      .then(setInstalados)
      .catch(() => setInstalados([]));
  }, [p.path]);

  /** Liga o app (se preciso) e espera a porta da url abrir, ate ~63 s. */
  const garantirNoAr = useCallback(
    async (a: Acao) => {
      const porta = portaDaUrl(a.url!);
      if (await portaAberta(porta).catch(() => false)) return;
      if (!procs.running[p.id]) await procs.start(p, a);
      let ok = false;
      for (let i = 0; i < 90 && !ok; i++) {
        await esperar(700);
        ok = await portaAberta(porta).catch(() => false);
        if (!ok && i > 2 && !procs.isLive(p.id)) break;
      }
      if (!ok) throw new Error(`O servidor não iniciou.${procs.tail(p.id) ? " " + procs.tail(p.id) : ""}`);
    },
    [p, procs],
  );

  const abrirPagina = useCallback(async () => {
    if (!primeira?.url) return;
    setErro("");
    setFase("starting");
    try {
      await garantirNoAr(primeira);
      setFase("ready");
    } catch (e) {
      setErro(String(e));
      setFase("error");
    }
  }, [primeira, garantirNoAr]);

  useEffect(() => {
    if (abreSozinho && jaIniciou.current !== p.id) {
      jaIniciou.current = p.id;
      abrirPagina();
    }
  }, [abreSozinho, p.id, abrirPagina]);

  async function executar(a: Acao) {
    setErro("");
    setOcupado(true);
    try {
      if (a.steam) return void (await abrirSteam(a.steam));
      if (a.panel || nativo) return setAba("app");
      if (a.url) {
        if (a === primeira) {
          setAba("app");
          setRecarga((r) => r + 1);
          await abrirPagina();
          return;
        }
        await garantirNoAr(a);
        onEmbed(a.url, p.name, false);
        return;
      }
      if (a.window) return void (await rodarAcao(p.path, a.command!));
      if (!rodando && !up) await procs.start(p, a);
    } catch (e) {
      setErro(String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Derruba o servidor ligado fora e liga pela Central, para ver o log. */
  async function reiniciar(a: Acao) {
    setErro("");
    setOcupado(true);
    try {
      await derrubarPorta(p.port!);
      await esperar(1200);
      await procs.start(p, a);
    } catch (e) {
      setErro(String(e));
    } finally {
      setOcupado(false);
    }
  }

  // a pagina do app pode pedir para rodar uma acao de janela: postMessage({central: "run", label})
  useEffect(() => {
    const msg = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.central !== "run" || typeof d.label !== "string") return;
      const a = p.actions.find((x) => x.label === d.label && x.window);
      if (a) rodarAcao(p.path, a.command!).catch((err) => setErro(String(err)));
    };
    window.addEventListener("message", msg);
    return () => window.removeEventListener("message", msg);
  }, [p]);

  async function telaCheia(v: boolean) {
    setCheia(v);
    try {
      await getCurrentWindow().setFullscreen(v);
    } catch {}
  }
  useEffect(() => {
    if (!cheia) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        telaCheia(false);
      }
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [cheia]);
  const cheiaRef = useRef(false);
  cheiaRef.current = cheia;
  useEffect(
    () => () => {
      if (cheiaRef.current) getCurrentWindow().setFullscreen(false).catch(() => {});
    },
    [],
  );

  // AeWhisper liga o servidor sozinho ao abrir
  useEffect(() => {
    if (nativo === "aewhisper" && comando && !rodando && !up && jaIniciou.current !== p.id) {
      jaIniciou.current = p.id;
      procs.start(p, comando);
    }
  }, [nativo, comando, rodando, up, p, procs]);

  const porTipo = (instalados ?? []).reduce<Record<string, string[]>>((acc, i) => {
    (acc[i.kind] ??= []).push(i.value);
    return acc;
  }, {});
  const paginaPronta = !!url && fase === "ready";

  return (
    <motion.div className="page ws" initial={tela.initial} animate={tela.animate} exit={tela.exit} transition={tela.transition}>
      <motion.div className="ws-bar" initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={mola.entrance}>
        <motion.span layoutId={`tile-${p.id}`} className="ws-ico">
          <IconeDoApp glyph={p.glyph} size={24} stroke={1.5} />
        </motion.span>
        <div className="ws-title">
          <b>
            <NomeAnimado key={p.id} texto={p.name} />
          </b>
          <span>
            {ligado && <i className="dot" />}
            {p.kind}
          </span>
        </div>
        {temPorta && rodando && !up && (
          <span className="ligando" role="status" aria-live="polite" title="O programa carrega na primeira vez e demora um pouco. Não precisa apertar de novo.">
            <i />
            Ligando… pode levar até 1 minuto
          </span>
        )}
        {!!configs?.length && (
        <Abas
          id="page"
          value={aba}
          onChange={setAba}
          items={[
            { key: "app", label: "App" },
            ...(configs?.length ? [{ key: "config", label: "Configurações" }] : []),
          ]}
        />
        )}
        <span className="grow" />
        {temApresentacao(p.id) && (
          <Botao variant="ghost" size="sm" aria-pressed={guia} className={guia ? "on" : ""} onClick={() => setGuia((g) => !g)}>
            Como funciona
          </Botao>
        )}
        <Botao variant="ghost" size="sm" aria-pressed={detalhes} className={detalhes ? "on" : ""} onClick={() => setDetalhes((d) => !d)}>
          Detalhes
        </Botao>
        {paginaPronta && (
          <button className="icon-btn" title="Tela cheia" aria-label="Tela cheia" onClick={() => telaCheia(true)}>
            {Icone.full}
          </button>
        )}
        {paginaPronta && (
          <button className="icon-btn" title="Recarregar" aria-label="Recarregar" onClick={() => setRecarga((r) => r + 1)}>
            {Icone.gear}
          </button>
        )}
        {rodando && (
          <Botao
            variant="danger"
            title="Parar o que a Central iniciou"
            onClick={() => {
              procs.stop(p.id, p);
              setFase("idle");
            }}
          >
            {Icone.stop}Parar
          </Botao>
        )}
        {soServidor && !rodando && !up && comando && (
          <Botao variant="secondary" disabled={ocupado} onClick={() => executar(comando)}>
            {Icone.play}Iniciar
          </Botao>
        )}
        {soServidor && !rodando && up && comando && (
          <Botao variant="secondary" disabled={ocupado} title="Para o servidor que está ligado e liga de novo por aqui, para mostrar o código" onClick={() => reiniciar(comando)}>
            {ocupado ? <span className="spin">{Icone.gear}</span> : Icone.play}Reiniciar
          </Botao>
        )}
        {avancado && temPorta && !soServidor && (
          <Botao variant="ghost" size="sm" icon data-tip="Ver o log do servidor" aria-label="Ver o log do servidor" onClick={() => setVerLog(true)}>
            {Icone.code}
          </Botao>
        )}
        <BotaoTema />
        <Menu
          trigger={({ open, toggle }) => (
            <Botao variant="ghost" size="sm" icon aria-label="Mais ações" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
              {Icone.more}
            </Botao>
          )}
          items={[
            { label: "Abrir pasta", icon: Icone.folder, onClick: () => abrirPasta(p.path) },
            { label: "Liberar espaço deste app", icon: Icone.broom, onClick: onClean },
            ...(avancado ? [{ label: "Editar", icon: Icone.pencil, onClick: onEdit }] : []),
            { label: avancado ? "Esconder detalhes técnicos" : "Mostrar detalhes técnicos", icon: Icone.code, onClick: () => definirAvancado(!avancado) },
            "sep",
            { label: "Desinstalar", icon: Icone.trash, danger: true, onClick: onUninstall },
          ]}
        />
      </motion.div>

      <div className="ws-main">
        <motion.div
          className={`stage${cheia ? " max" : ""}`}
          style={{ display: aba === "app" ? undefined : "none" }}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...mola.entrance, delay: 0.08 }}
        >
          {!paginaPronta && <FundoDoPrograma />}
          {paginaPronta && <iframe key={recarga} src={url} title={p.name} allow={PERMISSOES_IFRAME} />}
          {nativo && (
            <div className="stage-native">
              <PainelNativo
                projeto={p}
                rodando={rodando}
                iniciar={(args) => {
                  if (comando) procs.start(p, args ? { ...comando, command: `${comando.command} ${args}`.trim() } : comando);
                }}
                parar={async () => {
                  procs.stop(p.id, p);
                  if (p.port)
                    try {
                      await derrubarPorta(p.port);
                    } catch {}
                }}
              />
            </div>
          )}
          {cheia && (
            <button className="stage-exit" onClick={() => telaCheia(false)} title="Sair da tela cheia (Esc)">
              {Icone.exitFull}Sair da tela cheia
            </button>
          )}
          {soServidor && !avancado && (
            <div className="stage-msg">
              <b>{ligado ? "Ligado e funcionando" : "Desligado"}</b>
              <small>{ligado ? "Este app trabalha em segundo plano. Use Parar quando quiser desligar." : "Aperte Iniciar para ligar."}</small>
            </div>
          )}
          {soServidor && avancado && (
            <Terminal
              className="stage-term"
              lines={procs.logs[p.id] ?? []}
              prompt={`${p.path}>`}
              hint={
                up && !rodando
                  ? "Este servidor já estava ligado fora da Central, então o código dele não chega aqui. Aperte Reiniciar para ligar de novo por aqui e ver o código."
                  : comando
                    ? "Servidor parado. Aperte Iniciar para ligar e ver o código."
                    : "Servidor parado."
              }
            />
          )}
          <AnimatePresence mode="wait">
            {!soServidor && url && fase === "starting" && (
              // Sem tela de icone (pedido 2026-12-08): so uma linha de progresso fina no topo do palco.
              <motion.div key="s" className="stage-carregando" role="status" aria-label={`Abrindo ${p.name}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            )}
            {!soServidor && url && fase === "error" && (
              <motion.div key="e" className="stage-msg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <b>Não consegui abrir</b>
                <small className="err-t">{explicarErro(erro, avancado)}</small>
                <Botao variant="primary" onClick={abrirPagina}>
                  Tentar de novo
                </Botao>
              </motion.div>
            )}
            {!soServidor && !nativo && (!url || fase === "idle") && (
              <motion.div key="l" className="stage-msg launch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <h2>{p.name}</h2>
                {p.description && <p>{p.description}</p>}
                {temApresentacao(p.id) && (
                  <button className="launch-guia" onClick={() => setGuia(true)}>
                    Ver como funciona, passo a passo →
                  </button>
                )}
                <div className="launch-actions">
                  {p.actions.map((a, i) => (
                    <Botao key={a.label} variant={i === 0 ? "primary" : "secondary"} size="lg" loading={ocupado && i === 0} disabled={ocupado} onClick={() => executar(a)}>
                      {i === 0 ? (a.url || a.window || a.panel || a.steam ? Icone.window : Icone.play) : null}
                      {a.label}
                    </Botao>
                  ))}
                </div>
                {erro && fase !== "error" && <small className="err-t">{explicarErro(erro, avancado)}</small>}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <AnimatePresence>
        {detalhes && (
          <motion.aside
            key="painel"
            className="ws-painel"
            aria-label={`Detalhes de ${p.name}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0, transition: { type: "spring", duration: 0.45, bounce: 0.15 } }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.18, ease: EASE_PAGINA } }}
          >
            <div className="ws-painel-topo">
              <b>Detalhes</b>
              <button className="icon-btn" aria-label="Fechar detalhes" onClick={() => setDetalhes(false)}>
                {Icone.x}
              </button>
            </div>
            <div className="squares">
              <div className="stat">
                <small>Tamanho</small>
                <b>
                  {size == null ? (
                    "…"
                  ) : (
                    <>
                      <Contador to={+(size / 1024 ** 2 >= 1024 ? size / 1024 ** 3 : size / 1024 ** 2).toFixed(1)} duration={1} />
                      <em>{size >= 1024 ** 3 ? " GB" : " MB"}</em>
                    </>
                  )}
                </b>
              </div>
              <div className="stat">
                <small>Tipo</small>
                <b>{tipo}</b>
              </div>
              <div className="stat">
                <small>Estado</small>
                <b>
                  {rodando ? (
                    <span className="badge-ativo">
                      <i />
                      Rodando
                    </span>
                  ) : up ? (
                    <span className="badge-ativo">
                      <i />
                      Ativo
                    </span>
                  ) : (
                    "Parado"
                  )}
                </b>
              </div>
              {p.actions.map((a) => (
                <motion.button key={a.label} className="stat action" whileHover={{ y: -3 }} whileTap={{ scale: 0.96 }} onClick={() => executar(a)}>
                  <span className="ai">{a.panel || a.window || a.url ? Icone.window : Icone.play}</span>
                  <b>{a.label}</b>
                </motion.button>
              ))}
            </div>
            {(avancado || p.keep.length > 0) && (
            <CartaoHolofote className="box" spotlightColor="rgba(255,255,255,.08)" intensity={0.06} spotlightSize={200}>
              <dl className="kv">
                {avancado && (
                  <>
                    <dt>Local</dt>
                    <dd className="mono">{p.path}</dd>
                  </>
                )}
                {avancado && p.port && (
                  <>
                    <dt>Porta</dt>
                    <dd className="mono">{p.port}</dd>
                  </>
                )}
                {avancado && (
                  <>
                    <dt>Instalado via CMD / PowerShell</dt>
                    <dd>
                      {instalados == null ? (
                        <span className="sk inline" />
                      ) : instalados.length === 0 ? (
                        <span className="muted">Nada detectado nos scripts</span>
                      ) : (
                        Object.entries(porTipo).map(([k, vs]) => (
                          <div key={k} className="chips">
                            <b>{NOMES_INSTALADOR[k] ?? k}</b>
                            {vs.map((v) => (
                              <span key={v} className="chip">
                                {v}
                              </span>
                            ))}
                          </div>
                        ))
                      )}
                    </dd>
                  </>
                )}
                {p.keep.length > 0 && (
                  <>
                    <dt>Fica no seu PC ao desinstalar</dt>
                    <dd>{p.keep.join(" · ")}</dd>
                  </>
                )}
              </dl>
            </CartaoHolofote>
            )}
            <div className="ws-painel-acoes">
              <small>Ações</small>
              <button onClick={() => abrirPasta(p.path)}>{Icone.folder}Abrir pasta</button>
              <button onClick={onClean}>{Icone.broom}Liberar espaço</button>
              {avancado && <button onClick={onEdit}>{Icone.pencil}Editar</button>}
              <button className="perigo" onClick={onUninstall}>{Icone.trash}Desinstalar…</button>
            </div>
          </motion.aside>
        )}
        </AnimatePresence>
        {aba === "config" && <FundoDasConfigs />}
        {aba === "config" && configs && configs.length > 0 && (
          <Configuracoes
            path={p.path}
            arquivos={configs}
            rodando={rodando}
            onReiniciar={
              comando
                ? async () => {
                    procs.stop(p.id, p);
                    if (p.port) await derrubarPorta(p.port).catch(() => {});
                    await esperar(1200);
                    await procs.start(p, comando);
                  }
                : undefined
            }
          />
        )}
        <AnimatePresence>{guia && <Apresentacao key="guia" id={p.id} nome={p.name} kind={p.kind} onFechar={fecharGuia} />}</AnimatePresence>
      </div>

      {temPorta && !soServidor && (
        <LogDoServidor open={verLog} name={p.name} path={p.path} lines={procs.logs[p.id] ?? []} running={rodando} up={up} onClose={() => setVerLog(false)} />
      )}
    </motion.div>
  );
}
