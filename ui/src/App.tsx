// Janela principal da Central (`Yne`). tela de Inicio (cabecalho, filtros, grade, rodape, vazio,
// boas-vindas, splash, avisos, lixeira, soltar pacote, tela cheia, atualizacao automatica).
import { entregarVideos, temReceptor } from "./lib/soltarVideos";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { chamar } from "./api";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { lazy, startTransition, Suspense, useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { EngrenagemMetalica } from "./efeitos/EngrenagemMetalica";
import { DetalheDoApp } from "./detalhe/DetalheDoApp";
import { Desinstalar } from "./folhas/Desinstalar";
import { Editar } from "./folhas/Editar";
import { Exportar } from "./folhas/Exportar";
import { Instalar } from "./folhas/Instalar";
import { InstalarPacotes } from "./folhas/InstalarPacotes";
import { Limpar } from "./folhas/Limpar";
import { Sobre } from "./folhas/Sobre";
import { Perfil } from "./folhas/Perfil";
import { usePerfil } from "./lib/perfil";
import { Avatar } from "./perfil/Avatar";
import { PrimeiroLogin } from "./perfil/PrimeiroLogin";
import { JanelaEmbutida } from "./detalhe/JanelaEmbutida";
import { Trilho } from "./detalhe/Trilho";
import { BoasVindas, jaViuBoasVindas } from "./inicio/BoasVindas";
import { CartaoApp } from "./inicio/CartaoApp";
import { Lixeira, type FaseLixeira } from "./inicio/Lixeira";
import { Splash } from "./inicio/Splash";
import { useBiblioteca } from "./inicio/useBiblioteca";
import { useCursorTexto } from "./inicio/useCursorTexto";
import { mola } from "./lib/movimento";
import {
  aplicarAtualizacao,
  atualizacaoPendente,
  desinstalarProjeto,
  escolherPacotes,
  esperar,
  formatarBytes,
  manterViva,
  prepararPacote,
  previaDesinstalar,
  raizDaCentral,
  type Projeto,
} from "./lib/projetos";
import { alternarTema, useTema } from "./lib/tema";
import { useProcessos } from "./lib/useProcessos";
import { Toaster, toast } from "sonner";
import { Paleta } from "./ui/Paleta";
import { MenuRapido } from "./ui/MenuRapido";
import { CursorEscolhido, FundoEscolhido } from "./ui/Tematizado";
import { ALVOS_PADRAO } from "./efeitos/miraMotor";
import { PopupAtualizacao } from "./ui/PopupAtualizacao";
import { Botao } from "./ui/Botao";
import { BotaoTema } from "./ui/BotaoTema";
import { ChipsGelatina } from "./ui/ChipsGelatina";
import { Dica } from "./ui/Dica";
import { Folha } from "./ui/Folha";
import { Icone } from "./ui/Icones";
import { useLimpezaAutomatica } from "./paineis/limpeza/automatica";

// O cracha usa three.js (~600 KB): so carrega quando a folha Sobre abre.
const CrachaDaCentral = lazy(() => import("./efeitos/cracha/CrachaDaCentral").then((m) => ({ default: m.CrachaDaCentral })));

type FolhaAberta =
  | { kind: "sobre" }
  | { kind: "perfil" }
  | { kind: "adicionar" }
  | { kind: "instalar" }
  | { kind: "export" }
  | { kind: "install"; files: string[]; fromInbox?: boolean }
  | { kind: "clean"; ids: string[] }
  | { kind: "edit"; id: string }
  | { kind: "uninstall"; id: string };

const CATEGORIAS = [
  { key: "ferramenta", title: "Ferramentas" },
  { key: "jogo", title: "Jogos" },
  { key: "servidor", title: "Servidores" },
];
const FILTROS = [{ key: "todos", label: "Todos" }, { key: "ativos", label: "Ativos" }, ...CATEGORIAS.map((c) => ({ key: c.key, label: c.title }))];

/** O que o cursor de mira enquadra (`Wne`). */
const ALVOS_DO_CURSOR = ALVOS_PADRAO;


const TITULO_FOLHA: Record<FolhaAberta["kind"], string> = {
  sobre: "Sobre a Central",
  perfil: "Seu perfil",
  adicionar: "Adicionar",
  instalar: "Instalar",
  export: "Exportar para compartilhar",
  install: "Instalar ou atualizar pacote",
  clean: "Limpar",
  edit: "Editar app",
  uninstall: "Desinstalar app",
};

export default function App() {
  useLimpezaAutomatica(); // Otimizador: limpeza automatica opcional (desligada ate o usuario ligar)
  // Avisos empilhados (fase 2): ate 3 visiveis, o mais novo embaixo; cada um some sozinho.
  const [splash, setSplash] = useState(true);
  const [aberto, setAberto] = useState<string | null>(null);
  const [paleta, setPaleta] = useState(false);
  // Clique num cartao: ele cresce e os outros balancam de leve; o app abre logo depois (pedido 2026-12-08).
  const [escolhendo, setEscolhendo] = useState<string | null>(null);
  const abrirDaGrade = (id: string) => {
    if (reduzir) return setAberto(id);
    setEscolhendo(id);
    window.setTimeout(() => {
      // em transicao: o React monta a tela do programa em pedacos e nao congela a animacao
      startTransition(() => {
        setAberto(id);
        setEscolhendo(null);
      });
    }, 240);
  };
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [folha, setFolha] = useState<FolhaAberta | null>(null);
  const [filtro, setFiltro] = useState("todos");
  const [pulouBoasVindas, setPulouBoasVindas] = useState(false);
  const perfil = usePerfil();
  const [soltando, setSoltando] = useState(false);
  const [raiz, setRaiz] = useState("");
  const [telaCheia, setTelaCheia] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [sobreLixeira, setSobreLixeira] = useState(false);
  const [faseLixeira, setFaseLixeira] = useState<FaseLixeira | null>(null);
  const [embutida, setEmbutida] = useState<{ url: string; title: string; max: boolean } | null>(null);
  const cheiaPelaEmbutida = useRef(false);
  const tema = useTema();
  const reduzir = !!useReducedMotion();
  const procs = useProcessos();
  const folhaRef = useRef<FolhaAberta | null>(null);
  const atualizacaoFalhou = useRef(false);
  const [atualizacao, setAtualizacao] = useState<{ central: boolean; apps: string[]; ocupado: boolean; erro: string }>({ central: false, apps: [], ocupado: false, erro: "" });
  folhaRef.current = folha;
  /** O que tem versao mais nova no GitHub (evento `novidades`). */
  const [novidades, setNovidades] = useState<string[]>([]);
  useEffect(() => {
    const fora = listen<string[]>("novidades", ({ payload }) => setNovidades(payload));
    return () => {
      fora.then((f) => f());
    };
  }, []);
  useCursorTexto();

  // Avisos pelo sonner (2026-12-12): mesmo texto nao repete (id = texto), 3,6 s, pausa com o mouse em cima.
  const avisar = useCallback((text: string) => {
    toast(text, { id: text, duration: 3600 });
  }, []);
  // So pacote .mrl entra (pedido do usuario): cada arquivo passa pelo preparar_pacote (pasta e .zip comum sao recusados,
  // .zip de pacote vira .mrl). O que sobrar vai para a folha de instalacao.
  const instalar = useCallback(
    async (files: string[], fromInbox?: boolean) => {
      const ok: string[] = [];
      const recusados: string[] = [];
      for (const f of files) {
        try {
          ok.push(await prepararPacote(f));
        } catch (e) {
          recusados.push(String(e));
        }
      }
      if (recusados.length) avisar(recusados.length === 1 ? recusados[0] : `${recusados.length} itens não foram vinculados: só pacotes .mrl entram na Central.`);
      if (ok.length) setFolha({ kind: "install", files: ok, fromInbox });
    },
    [avisar],
  );
  const folhaAberta = useCallback(() => !!folhaRef.current, []);
  const { projetos, tamanhos, ativosFora, salvar, medir, atual } = useBiblioteca({ avisar, instalar, folhaAberta });

  // pagina de outro app por cima da Central; "max" tambem poe a janela em tela cheia
  async function abrirEmbutida(url: string, title: string, max: boolean) {
    setEmbutida({ url, title, max });
    if (!max) return;
    try {
      const w = getCurrentWindow();
      if (!(await w.isFullscreen())) {
        await w.setFullscreen(true);
        setTelaCheia(true);
        cheiaPelaEmbutida.current = true;
      }
    } catch {}
  }
  const fecharEmbutida = useCallback(async () => {
    setEmbutida(null);
    if (!cheiaPelaEmbutida.current) return;
    cheiaPelaEmbutida.current = false;
    try {
      await getCurrentWindow().setFullscreen(false);
      setTelaCheia(false);
    } catch {}
  }, []);

  useEffect(() => {
    raizDaCentral().then(setRaiz).catch(() => {});
    const t = setTimeout(() => setSplash(false), 1100);
    return () => clearTimeout(t);
  }, []);

  // soltar pacote ou pasta na janela
  useEffect(() => {
    let vivo = true;
    let fora: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((e) => {
        const t = e.payload.type;
        if (t === "enter" || t === "over") setSoltando(true);
        else if (t === "leave") setSoltando(false);
        else if (t === "drop") {
          setSoltando(false);
          const resto = entregarVideos(e.payload.paths);
          if (resto.length) instalar(resto);
        }
      })
      .then((f) => {
        fora = f;
        if (!vivo) f();
      })
      .catch(() => {});
    return () => {
      vivo = false;
      fora?.();
    };
  }, [avisar, instalar]);

  const alternarTelaCheia = useCallback(async () => {
    try {
      const w = getCurrentWindow();
      const cheia = !(await w.isFullscreen());
      await w.setFullscreen(cheia);
      setTelaCheia(cheia);
    } catch {}
  }, []);

  // F11 e Esc
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Fase 3: Ctrl+K abre a paleta; Ctrl+1..9 abre o app daquela posicao da grade.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaleta((p) => !p);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        const p = atual.current?.[Number(e.key) - 1];
        if (p) {
          e.preventDefault();
          setFolha(null);
          setAberto(p.id);
        }
        return;
      }
      if (e.key === "F11") {
        e.preventDefault();
        alternarTelaCheia();
        return;
      }
      if (e.key === "Escape" && !document.fullscreenElement) {
        if (embutida) fecharEmbutida();
        else if (folha) setFolha(null);
        else setAberto(null);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [folha, embutida, alternarTelaCheia, fecharEmbutida]);

  const ativo = (p: Projeto) => !!procs.running[p.id] || !!ativosFora[p.id];
  const projetoAberto = projetos?.find((p) => p.id === aberto);
  // Fase 4: soltar um cartao sobre outro leva o arrastado para a posicao do alvo e grava a ordem.
  const reordenar = (de: string, para: string) => {
    const lista = [...(atual.current ?? [])];
    const a = lista.findIndex((p) => p.id === de);
    const b = lista.findIndex((p) => p.id === para);
    if (a < 0 || b < 0 || a === b) return;
    const [movido] = lista.splice(a, 1);
    lista.splice(b, 0, movido);
    salvar(lista);
  };
  const qtdAtivos = (projetos ?? []).filter(ativo).length;
  const qtdAtivosRef = useRef(0);
  qtdAtivosRef.current = qtdAtivos;
  const visiveis = (projetos ?? []).filter((p) => filtro === "todos" || (filtro === "ativos" ? ativo(p) : p.category === filtro));

  // Auto-atualizacao (pedido 2026-12-08: "qualquer alteracao nos arquivos ele atualiza").
  // - Central nova (Central.novo.exe): aplica sozinha assim que nenhum app estiver rodando; com app
  //   rodando, espera ele parar (o pop-up continua oferecendo "Atualizar agora").
  // - Codigo de um app rodando mudou: reinicia so aquele app, sozinho.
  const [centralPendente, setCentralPendente] = useState(false);
  useEffect(() => {
    let vivo = true;
    const verificar = async () => {
      if (!vivo || atualizacaoFalhou.current || !(await atualizacaoPendente().catch(() => false))) return;
      setCentralPendente(true);
      setAtualizacao((a) => ({ ...a, central: true }));
    };
    verificar();
    const fora = listen("update-ready", verificar);
    const doNotch = listen<string>("notch-abrir", (e) => setAberto(e.payload));
    doNotch.catch(() => {});
    const tiraNotch = () => doNotch.then((f) => f()).catch(() => {});
    return () => {
      vivo = false;
      fora.then((f) => f());
      tiraNotch();
    };
  }, []);
  // so os apps que a Central abriu fecham com ela; os ligados por fora nao seguram a atualizacao
  const qtdDaCentral = Object.values(procs.running).filter(Boolean).length;
  useEffect(() => {
    if (!centralPendente || qtdDaCentral > 0 || atualizacaoFalhou.current) return;
    avisar("Atualizando a Central…");
    const t = setTimeout(
      () =>
        aplicarAtualizacao().catch((e) => {
          atualizacaoFalhou.current = true;
          setCentralPendente(false);
          avisar(String(e));
        }),
      900,
    );
    return () => clearTimeout(t);
  }, [centralPendente, qtdDaCentral, avisar]);

  const projetosRef = useRef(projetos);
  projetosRef.current = projetos;
  const rodandoRef = useRef(procs.running);
  rodandoRef.current = procs.running;
  const reiniciando = useRef(new Set<string>());
  useEffect(() => {
    // varias gravacoes seguidas (salvar no editor) viram um reinicio so: espera 1,5 s sem mudanca
    const espera = new Map<string, number>();
    const fora = listen<{ path: string }>("app-changed", ({ payload }) => {
      const p = projetosRef.current?.find((x) => x.path.toLowerCase() === payload.path.toLowerCase());
      if (!p || !rodandoRef.current[p.id]) return;
      clearTimeout(espera.get(p.id));
      espera.set(
        p.id,
        window.setTimeout(async () => {
          const acao = p.actions.find((a) => a.command && !a.window && !a.panel);
          if (!acao || reiniciando.current.has(p.id) || !rodandoRef.current[p.id]) return;
          reiniciando.current.add(p.id);
          try {
            await procs.stop(p.id, p).catch(() => {});
            for (let i = 0; i < 40 && procs.isLive(p.id); i++) await esperar(200);
            await procs.start(p, acao);
            avisar(`${p.name} atualizado`);
          } catch (e) {
            avisar(`Não consegui reiniciar ${p.name}: ${String(e)}`);
          } finally {
            reiniciando.current.delete(p.id);
          }
        }, 1500),
      );
    });
    return () => {
      espera.forEach((t) => clearTimeout(t));
      fora.then((f) => f());
    };
    // procs e estavel o bastante (mesmo uso do bloco antigo); avisar e memorizado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avisar]);

  async function atualizarAgora() {
    setAtualizacao((a) => ({ ...a, ocupado: true, erro: "" }));
    const lista = projetosRef.current ?? [];
    try {
      if (atualizacao.central) {
        // fecha todos os apps abertos pela Central e troca o .exe (o Rust reabre a Central nova)
        await Promise.all(lista.filter((p) => procs.running[p.id]).map((p) => procs.stop(p.id, p).catch(() => {})));
        await aplicarAtualizacao();
        return;
      }
      for (const id of atualizacao.apps) {
        const p = lista.find((x) => x.id === id);
        const acao = p?.actions.find((a) => a.command && !a.window && !a.panel);
        if (!p || !acao) continue;
        await procs.stop(p.id, p).catch(() => {});
        for (let i = 0; i < 40 && procs.isLive(p.id); i++) await esperar(200);
        await procs.start(p, acao);
      }
      avisar(atualizacao.apps.length > 1 ? "Apps reabertos com a versão nova." : "App reaberto com a versão nova.");
      setAtualizacao({ central: false, apps: [], ocupado: false, erro: "" });
    } catch (e) {
      setAtualizacao((a) => ({ ...a, ocupado: false, erro: String(e) }));
    }
  }

  // com app rodando, fechar a janela so esconde na bandeja
  useEffect(() => {
    manterViva(qtdAtivos > 0).catch(() => {});
  }, [qtdAtivos]);

  const instalarPacote = async () => {
    const f = await escolherPacotes();
    if (f.length) instalar(f);
  };

  // cartao solto na lixeira: desinstala tudo que a previa marca
  async function desinstalarArrastado(p: Projeto, voltar: () => void) {
    setFaseLixeira("apagando");
    try {
      const outros = (projetos ?? []).filter((o) => o.id !== p.id).map((o) => o.path);
      const itens = await previaDesinstalar(p, outros);
      const r = await desinstalarProjeto(
        p.path,
        itens.filter((i) => i.exists && i.checked).map((i) => ({ kind: i.kind, value: i.value })),
      );
      if (!r.trashed) {
        voltar();
        avisar(`Não consegui desinstalar ${p.name} por inteiro. Abra o app e use Desinstalar para ver o que sobrou.`);
        setFaseLixeira(null);
        return;
      }
      setFaseLixeira("ok");
      salvar((atual.current ?? []).filter((o) => o.id !== p.id));
      setTimeout(() => setFaseLixeira(null), 900);
    } catch (e) {
      voltar();
      avisar(String(e));
      setFaseLixeira(null);
    }
  }

  const fecharFolha = () => setFolha(null);
  /** O conteudo de cada folha (bloco `ii` de folhas do `Yne`). */
  function conteudoDaFolha(f: FolhaAberta) {
    const lista = projetos ?? [];
    const doId = "id" in f ? lista.find((p) => p.id === f.id) : undefined;
    switch (f.kind) {
      case "clean":
        return (
          <Limpar
            projects={lista.filter((p) => f.ids.includes(p.id))}
            onClose={fecharFolha}
            onDone={(liberado, apps) => {
              apps.forEach(medir);
              avisar(`${formatarBytes(liberado)} liberados`);
              fecharFolha();
            }}
          />
        );
      case "edit":
        return (
          doId && (
            <Editar
              project={doId}
              onClose={fecharFolha}
              onSave={(novo) => {
                salvar(lista.map((p) => (p.id === novo.id ? novo : p)));
                medir(novo);
                fecharFolha();
              }}
            />
          )
        );
      case "instalar":
      case "adicionar":
        return <Instalar onClose={fecharFolha} onPick={(files) => setFolha({ kind: "install", files })} />;
      case "export":
        return <Exportar projects={lista} onClose={fecharFolha} />;
      case "install":
        return <InstalarPacotes files={f.files} fromInbox={f.fromInbox} onDone={() => avisar("Instalação concluída")} onClose={fecharFolha} />;
      case "uninstall":
        return (
          doId && (
            <Desinstalar
              project={doId}
              others={lista.filter((p) => p.id !== doId.id).map((p) => p.path)}
              onClose={fecharFolha}
              onRemoved={() => {
                salvar(lista.filter((p) => p.id !== doId.id));
                setAberto(null);
              }}
            />
          )
        );
      case "sobre":
        return <Sobre projects={lista} onClose={fecharFolha} />;
      case "perfil":
        return <Perfil apps={lista.length} onClose={fecharFolha} avisar={avisar} />;
    }
  }

  // posicao do mouse dentro do cartao (brilho do CSS)
  const brilho = (e: PointerEvent<HTMLDivElement>) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>(".sqr");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const claro = tema === "light";

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        {/* fica montado e so some: remontar o WebGL/WebGPU ao voltar travava ~100 ms (o motor pausa sozinho quando escondido) */}
        <div className="fundo-casca" hidden={!!projetoAberto || !!embutida}>
          <FundoEscolhido />
        </div>
        <CursorEscolhido alvos={ALVOS_DO_CURSOR} />
        <Dica />
        <AnimatePresence>{splash && <Splash key="splash" />}</AnimatePresence>

        <AnimatePresence>{!splash && !perfil && <PrimeiroLogin key="oobe" apps={projetos?.length ?? 0} onFim={() => {}} />}</AnimatePresence>

        {perfil && projetos && projetos.length === 0 && !pulouBoasVindas && !jaViuBoasVindas() && (
          <BoasVindas onClose={() => setPulouBoasVindas(true)} onInstall={instalarPacote} />
        )}

        <header className="hd" data-tauri-drag-region onDoubleClick={(e) => e.target === e.currentTarget && getCurrentWindow().toggleMaximize().catch(() => {})}>
          <div className="hd-brand">
            <button className="hd-gear" aria-label="Sobre a Central" data-tip="Sobre a Central" onClick={() => setFolha({ kind: "sobre" })}>
              <EngrenagemMetalica className={qtdAtivos > 0 ? "gira-devagar" : ""} />
            </button>
            <small>{projetos ? `${projetos.length} apps` : "Carregando…"}</small>
          </div>
          {perfil && (
            <button className="hd-perfil" aria-label="Seu perfil" data-tip={`@${perfil.usuario}`} onClick={() => setFolha({ kind: "perfil" })}>
              <Avatar nome={perfil.nome} foto={perfil.foto} cor={perfil.cor} moldura={perfil.moldura} presenca={perfil.presenca} tamanho={32} />
              <span className="hd-perfil-nome">{perfil.nome.split(" ")[0]}</span>
            </button>
          )}
          <BotaoTema />
          <Botao
            variant="primary"
            size="sm"
            icon
            className={novidades.length ? "tem-novidade" : undefined}
            aria-label="Adicionar"
            data-tip={novidades.length ? `Atualização: ${novidades.join(", ")}` : "Adicionar"}
            aria-haspopup="dialog"
            aria-expanded={folha?.kind === "adicionar"}
            onClick={() => setFolha({ kind: "adicionar" })}
          >
            {Icone.pkgIn}
          </Botao>
          <span className="hd-janela">
            <button className="hd-jb" aria-label="Minimizar para o topo" data-tip="Minimizar para o topo da tela" onClick={() => chamar("open_notch").catch(() => getCurrentWindow().minimize())}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4.5h8" /><rect x="3" y="7" width="10" height="5" rx="2.5" /></svg>
            </button>
            <button className="hd-jb hd-jb-x" aria-label="Fechar" data-tip="Fechar" onClick={() => getCurrentWindow().close()}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
            </button>
          </span>
        </header>

        <main className={arrastando ? "arrastando" : undefined}>
          {!projetos && (
            <div className="sq-grid">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="sqr skeleton" aria-hidden="true">
                  <span className="sk" />
                </div>
              ))}
            </div>
          )}

          {projetos && projetos.length === 0 && (
            <div className="vazio">
              <div className="vazio-cards" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <motion.i key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...mola.entrance, delay: i * 0.1 }}>
                    <span className="vazio-flutua" style={{ animationDelay: `${i * 0.5}s` }} />
                  </motion.i>
                ))}
              </div>
              <motion.div className="vazio-texto" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...mola.entrance, delay: 0.3 }}>
                <h2>Bem-vindo à Central</h2>
                <p className="muted">
                  Instale seu primeiro app pelo pacote <b>.mrl</b>.
                  <br />
                  Também vale soltar um pacote <b>.mrl</b> aqui ou colocá-lo na pasta <code>Entrada</code>
                  {raiz ? ` (${raiz}\\Entrada)` : null}: ele instala sozinho.
                </p>
                <div className="vazio-acoes">
                  <Botao variant="primary" size="lg" onClick={instalarPacote}>
                    Instalar pacote
                  </Botao>
                </div>
              </motion.div>
            </div>
          )}

          {projetos && projetos.length > 0 && (
            <>
              <div className="filters">
                <ChipsGelatina
                  ariaLabel="Filtrar programas"
                  value={filtro}
                  onChange={setFiltro}
                  size="md"
                  gap={6}
                  radius={18}
                  swell={0.14}
                  barge={4}
                  chipColor={claro ? "#e4e4e7" : "#27272a"}
                  textColor={claro ? "#18181b" : "#f5f5f5"}
                  activeColor={claro ? "#18181b" : "#f5f5f5"}
                  activeTextColor={claro ? "#f5f5f5" : "#18181b"}
                  items={FILTROS.map((f) => ({
                    value: f.key,
                    label:
                      f.key === "ativos" ? (
                        <span className="jr-ativos">
                          <i className={qtdAtivos > 0 ? "on" : ""} />
                          {f.label}
                        </span>
                      ) : (
                        f.label
                      ),
                  }))}
                />
              </div>
              <div className={`sq-grid${escolhendo ? " balanca" : ""}`} onPointerMove={brilho}>
                <AnimatePresence mode="popLayout">
                  {visiveis.map((p, i) => (
                    <CartaoApp
                      key={p.id}
                      p={p}
                      i={i}
                      live={ativo(p)}
                      reduzir={reduzir}
                      onAbrir={() => abrirDaGrade(p.id)}
                      escolhido={escolhendo === p.id}
                      onArmar={setArrastando}
                      onSobre={setSobreLixeira}
                      onArremessar={(voltar) => desinstalarArrastado(p, voltar)}
                      onSolto={() => setFaseLixeira("espera")}
                      onReordenar={(alvo) => reordenar(p.id, alvo)}
                      onMenu={(x, y) => setMenu({ id: p.id, x, y })}
                    />
                  ))}
                </AnimatePresence>
              </div>
              {visiveis.length === 0 && (
                <p className="none">
                  Nenhum programa neste filtro. Para ver outro, escolha "Todos" ou solte um pacote <b>.mrl</b> na janela.
                </p>
              )}
            </>
          )}
        </main>

        {projetos && projetos.length > 0 && (
          <footer className="foot">
            <span className={`foot-live${qtdAtivos > 0 ? " on" : ""}`}>
              <i />
              <motion.b key={qtdAtivos} className="tnum" initial={{ scale: 1.05 }} animate={{ scale: 1 }} transition={mola.snappy}>
                {qtdAtivos}
              </motion.b>{" "}
              ativos
            </span>
            <span className="sp" />
            <Botao
              variant="ghost"
              size="sm"
              icon
              className="btn-full"
              aria-label={telaCheia ? "Sair da tela cheia" : "Tela cheia"}
              data-tip={telaCheia ? "Sair da tela cheia" : "Tela cheia"}
              onClick={alternarTelaCheia}
            >
              {telaCheia ? Icone.exitFull : Icone.full}
            </Botao>
          </footer>
        )}

        {folha?.kind === "sobre" && (
          <div className="cracha-lado">
            <Suspense fallback={null}>
              <CrachaDaCentral />
            </Suspense>
          </div>
        )}
        <AnimatePresence>{(arrastando || faseLixeira) && <Lixeira key="lixeira" sobre={sobreLixeira} fase={faseLixeira ?? "espera"} />}</AnimatePresence>
        <AnimatePresence>{embutida && <JanelaEmbutida key={embutida.url} url={embutida.url} title={embutida.title} startMax={embutida.max} onBack={fecharEmbutida} />}</AnimatePresence>
        <AnimatePresence>
          {projetoAberto && projetos && (
            <Trilho
              key="rail"
              projects={projetos}
              current={projetoAberto.id}
              live={Object.fromEntries(projetos.map((p) => [p.id, ativo(p)]))}
              onPick={setAberto}
              onHome={() => setAberto(null)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {projetoAberto && (
            <DetalheDoApp
              key={projetoAberto.id}
              project={projetoAberto}
              size={tamanhos[projetoAberto.id] ?? null}
              procs={procs}
              up={!!ativosFora[projetoAberto.id]}
              onBack={() => setAberto(null)}
              onEmbed={abrirEmbutida}
              onClean={() => setFolha({ kind: "clean", ids: [projetoAberto.id] })}
              onEdit={() => setFolha({ kind: "edit", id: projetoAberto.id })}
              onUninstall={() => setFolha({ kind: "uninstall", id: projetoAberto.id })}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {folha && conteudoDaFolha(folha) && (
            <Folha
              key={folha.kind === "install" ? "install-" + folha.files.join("|") : folha.kind}
              label={TITULO_FOLHA[folha.kind]}
              onClose={folha.kind === "install" ? () => {} : fecharFolha}
              wide={!["clean", "edit", "adicionar"].includes(folha.kind)}
              side={folha.kind === "adicionar"}
              lado={folha.kind === "sobre"}
            >
              {conteudoDaFolha(folha)}
            </Folha>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {soltando && (
            <motion.div
              key="drop"
              className="dropzone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.18 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              <div className="dropbox">
                <span className="tile big ghost">{Icone.pkgIn}</span>
                <h2>{temReceptor() ? "Solte para legendar (vídeos) ou instalar" : "Solte para instalar"}</h2>
                <p className="muted">Só pacote .mrl (um .zip de pacote vira .mrl sozinho). Pastas não entram.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <PopupAtualizacao
          central={atualizacao.central}
          apps={atualizacao.apps.map((id) => projetos?.find((p) => p.id === id)?.name ?? id)}
          ocupado={atualizacao.ocupado}
          erro={atualizacao.erro}
          onAtualizar={() => void atualizarAgora()}
          onDepois={() => setAtualizacao({ central: false, apps: [], ocupado: false, erro: "" })}
        />
        {menu && (() => {
          const p = projetos?.find((q) => q.id === menu.id);
          if (!p) return null;
          return (
            <MenuRapido
              x={menu.x}
              y={menu.y}
              titulo={p.name}
              onFechar={() => setMenu(null)}
              itens={[
                { rotulo: "Abrir", acao: () => setAberto(p.id) },
                { rotulo: "Limpar espaço", acao: () => setFolha({ kind: "clean", ids: [p.id] }) },
                { rotulo: "Editar", acao: () => setFolha({ kind: "edit", id: p.id }) },
                { rotulo: "Desinstalar…", perigo: true, acao: () => setFolha({ kind: "uninstall", id: p.id }) },
              ]}
            />
          );
        })()}

        {paleta && (
          <Paleta
            onFechar={() => setPaleta(false)}
            itens={[
              ...(projetos ?? []).map((p, n) => ({
                id: `app-${p.id}`,
                rotulo: `Abrir ${p.name}`,
                dica: ativo(p) ? "rodando" : CATEGORIAS.find((c) => c.key === p.category)?.title.replace(/s$/, ""),
                atalho: n < 9 ? `Ctrl ${n + 1}` : undefined,
                acao: () => {
                  setFolha(null);
                  setAberto(p.id);
                },
              })),
              { id: "inicio", rotulo: "Ir para o início", atalho: "Esc", acao: () => { setFolha(null); setAberto(null); } },
              { id: "adicionar", rotulo: "Adicionar programa", dica: "pacote .mrl", acao: () => setFolha({ kind: "adicionar" }) },
              { id: "tema", rotulo: tema === "light" ? "Mudar para o modo escuro" : "Mudar para o modo claro", acao: alternarTema },
              { id: "tela", rotulo: "Tela cheia", atalho: "F11", acao: () => void alternarTelaCheia() },
              { id: "sobre", rotulo: "Sobre a Central", acao: () => setFolha({ kind: "sobre" }) },
              { id: "perfil", rotulo: "Editar perfil", acao: () => setFolha({ kind: "perfil" }) },
            ]}
          />
        )}

        <Toaster
          position="bottom-center"
          visibleToasts={3}
          gap={8}
          offset={26}
          theme={document.documentElement.dataset.theme === "light" ? "light" : "dark"}
          toastOptions={{ unstyled: true, classNames: { toast: "toast aviso-sonner" } }}
        />
      </div>
    </MotionConfig>
  );
}
