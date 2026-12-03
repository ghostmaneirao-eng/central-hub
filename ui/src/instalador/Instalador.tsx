// Janela do instalador (`hse`, janela `instalador`): instala ou atualiza a Central, ou instala um app
// empacotado. Telas: boas-vindas, detalhe/pasta, instalando/atualizando, pronto (e "ja atualizada").
// Eventos do Rust: `inst-passo` (andamento) e `inst-fim`. Ctrl+Shift+D liga a barra de depuracao.
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { chamar } from "../api";
import { CursorMira } from "../efeitos/CursorMira";
import { EngrenagemMetalica } from "../efeitos/EngrenagemMetalica";
import { useCursorTexto } from "../inicio/useCursorTexto";
import { ArvoreDePastas } from "./ArvoreDePastas";
import { BotaoInst } from "./BotaoEstrela";
import { CheckMola } from "./CheckMola";
import { useClasseInst } from "./comum";
import { LinhaPensando } from "./LinhaPensando";
import { Particulas } from "./Particulas";
import { PastaAnimada } from "./PastaAnimada";
import { Passo, Passos } from "./Passos";
import { AZUL, Papel, Selo, Versoes } from "./Selo";

const ALVOS_DO_CURSOR = "button:not(:disabled), .inst-chk, .inst-pasta-campo, .spring-check, .folder-stage, .branched-menu__head, .branched-menu__item";
const ESTILO_CHECK = { color: "#f4f4f6", fillColor: AZUL, checkColor: "#ffffff", boxSize: 24, boxRadius: 8, fontSize: 15, strike: "left" as const, doneOpacity: 0.42, bounce: 0.25 };
const ENGRENAGEM = 150;
const ENGRENAGEM_PEQUENA = 0.24;

type Tela = "boas" | "atual" | "detalhe" | "pasta" | "inst" | "atualiza" | "pronto";
interface Info {
  ehCentral: boolean;
  nome: string;
  versao: string;
  /** Ja existe uma Central: "atualizar" (mais velha), "igual" ou "mais-nova". */
  existente: "atualizar" | "igual" | "mais-nova" | null;
  versaoInstalada: string;
  pastaInstalada: string;
  destPadrao: string;
  tamanhoMb: number;
  win11: boolean;
  pacotes: number;
  /** "1" = instalar sozinho no padrao; outro texto = pasta; null = interativo. */
  auto: string | null;
}

const lerDepuracao = () => {
  try {
    return localStorage.getItem("central.debug") === "1";
  } catch {
    return false;
  }
};

export function Instalador() {
  const [info, setInfo] = useState<Info | null>(null);
  const [tela, setTela] = useState<Tela>("boas");
  const [pasta, setPasta] = useState("");
  const [livreGb, setLivreGb] = useState<number | null>(null);
  const [erroPasta, setErroPasta] = useState("");
  const [pct, setPct] = useState(0);
  const [passo, setPasso] = useState("Preparando");
  const [linhas, setLinhas] = useState<string[]>([]);
  const [conteudo, setConteudo] = useState<string[]>([]);
  const [cartao, setCartao] = useState<HTMLDivElement | null>(null);
  const [ok, setOk] = useState(false);
  const [acabou, setAcabou] = useState(false);
  const [coberto, setCoberto] = useState(false);
  const [erro, setErro] = useState("");
  const [abrirAgora, setAbrirAgora] = useState(true);
  const [atalhoMesa, setAtalhoMesa] = useState(true);
  const [fixarBarra, setFixarBarra] = useState(false);
  const [atalhosFeitos, setAtalhosFeitos] = useState(false);
  const [erroAtalhos, setErroAtalhos] = useState("");
  const [pendente, setPendente] = useState(false);
  const [outraPasta, setOutraPasta] = useState(false);
  const [confirmarFechar, setConfirmarFechar] = useState(false);
  const [arvore, setArvore] = useState<{ nome: string; filhos: string[] }[] | null>(null);
  const [pastaAberta, setPastaAberta] = useState(false);
  const [depurar, setDepurar] = useState(lerDepuracao);
  const [posEngrenagem, setPosEngrenagem] = useState<{ x: number; y: number } | null>(null);
  const travaRoda = useRef(0);
  const slotEngrenagem = useRef<HTMLSpanElement>(null);
  const maior = useRef(0);
  const destino = useRef("");
  const rodando = useRef(false);
  const telaAtual = useRef<Tela>("boas");
  const cartaoRef = useRef<HTMLDivElement | null>(null);
  const timersDepuracao = useRef<number[]>([]);
  telaAtual.current = tela;
  useCursorTexto();
  useClasseInst();

  // Ctrl+Shift+D: barra para pular entre as telas (so visual).
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (!(e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "d")) return;
      e.preventDefault();
      setDepurar((v) => {
        try {
          localStorage.setItem("central.debug", !v ? "1" : "0");
        } catch {
          /* sem storage */
        }
        return !v;
      });
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, []);

  const refCartao = useCallback((el: HTMLDivElement | null) => {
    cartaoRef.current = el;
    if (el) setCartao(el);
  }, []);
  const sair = useCallback((codigo: number) => {
    void chamar("inst_sair", { codigo });
  }, []);
  const executar = useCallback(async (dest: string, comoTela: Tela = "inst") => {
    if (rodando.current) return;
    rodando.current = true;
    destino.current = dest;
    maior.current = 0;
    setPct(0.04);
    setLinhas([]);
    setPasso("Preparando");
    setAcabou(false);
    setCoberto(false);
    setTela(comoTela);
    try {
      await chamar("inst_executar", { dest });
    } catch (e) {
      setOk(false);
      setErro(String(e));
      setAcabou(true);
      setTela("pronto");
      rodando.current = false;
    }
  }, []);

  useEffect(() => {
    const fora: (() => void)[] = [];
    let vivo = true;
    listen<{ pct: number; passo?: string; linha?: string }>("inst-passo", ({ payload: p }) => {
      if (p.pct > maior.current) {
        maior.current = p.pct;
        setPct(p.pct);
      }
      if (p.passo) setPasso(p.passo);
      if (p.linha) setLinhas((l) => [...l, p.linha!].slice(-60));
    }).then((u) => (vivo ? fora.push(u) : u()));
    listen<{ ok: boolean; erro?: string; pendente?: boolean }>("inst-fim", ({ payload: p }) => {
      rodando.current = false;
      setPendente(!!p.pendente);
      setOk(p.ok);
      setErro(p.erro ?? "");
      if (p.ok) {
        maior.current = 1;
        setPct(1);
      }
      setAcabou(true);
      // Espera a "inundacao" do selo antes de mostrar a tela final.
      if (telaAtual.current === "inst" || telaAtual.current === "atualiza") setTimeout(() => setTela("pronto"), 3150);
      else setTela("pronto");
    }).then((u) => (vivo ? fora.push(u) : u()));
    return () => {
      vivo = false;
      fora.forEach((u) => u());
    };
  }, []);

  useEffect(() => {
    if (tela === "pronto") setCoberto(false);
  }, [tela]);

  useEffect(() => {
    chamar<Info>("inst_info")
      .then((i) => {
        setInfo(i);
        setPasta(i.existente ? i.pastaInstalada : i.destPadrao);
        if (i.auto) executar(i.auto === "1" ? (i.existente ? i.pastaInstalada : i.destPadrao) : i.auto, i.existente ? "atualiza" : "inst");
      })
      .catch((e) => {
        setErro(String(e));
        setAcabou(true);
        setTela("pronto");
      });
  }, [executar]);

  useEffect(() => {
    if (info && !info.ehCentral)
      chamar<string[]>("inst_conteudo")
        .then(setConteudo)
        .catch(() => setConteudo([]));
  }, [info?.ehCentral, info?.nome]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tela === "pronto" && info?.auto) setTimeout(() => sair(ok ? 0 : 1), 300);
  }, [tela, ok, info, sair]);

  // Espaco livre no disco da pasta escolhida.
  useEffect(() => {
    if (tela !== "pasta") return;
    const t = setTimeout(() => {
      chamar<number>("inst_livre_gb", { texto: pasta })
        .then(setLivreGb)
        .catch(() => setLivreGb(null));
    }, 150);
    return () => clearTimeout(t);
  }, [pasta, tela]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && tela !== "inst" && tela !== "atualiza") sair(tela === "pronto" && !ok ? 1 : 0);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [tela, ok, sair]);

  // A engrenagem grande mora num "slot" da tela de boas-vindas; mede onde ele esta.
  useLayoutEffect(() => {
    const medir = () => {
      const s = slotEngrenagem.current;
      const c = cartaoRef.current;
      if (!s || !c) return;
      const a = s.getBoundingClientRect();
      const b = c.getBoundingClientRect();
      if (a.width > 0) {
        const x = Math.round(a.left - b.left + a.width / 2);
        const y = Math.round(a.top - b.top + a.height / 2);
        setPosEngrenagem((p) => (p && p.x === x && p.y === y ? p : { x, y }));
      }
    };
    medir();
    const ts = [60, 400, 900].map((ms) => window.setTimeout(medir, ms));
    window.addEventListener("resize", medir);
    return () => {
      ts.forEach(clearTimeout);
      window.removeEventListener("resize", medir);
    };
  }, [tela, cartao, info]);

  const escolher = async () => {
    try {
      const p = await open({ directory: true, defaultPath: pasta || undefined, title: "Escolha a pasta onde instalar a Central" });
      if (typeof p === "string" && p) {
        setPasta(p);
        setErroPasta("");
      }
    } catch {
      /* cancelou */
    }
  };

  const existente = info?.existente && !outraPasta ? info.existente : null;
  const ehAtualizacao = existente === "atualizar" || existente === "igual";
  const nome = info?.nome ?? "Central";
  const ehCentral = info?.ehCentral ?? true;
  const fluxo: Tela[] =
    existente === "igual" ? ["atual"] : existente === "mais-nova" ? ["boas", "detalhe", "atual"] : ["boas", ehCentral && !existente ? "pasta" : "detalhe", existente ? "atualiza" : "inst", "pronto"];
  const telas: Tela[] = fluxo.includes(tela)
    ? fluxo
    : [...fluxo.filter((t) => t !== "pronto" && t !== "inst" && t !== "atualiza" && t !== "atual"), tela, ...(tela === "pronto" ? [] : (["pronto"] as Tela[]))];
  const passoAtual = Math.max(1, telas.indexOf(tela) + 1);

  useEffect(() => {
    if (info?.existente === "igual" && !outraPasta && telaAtual.current === "boas") setTela("atual");
  }, [info?.existente, outraPasta]);

  const continuar = () => {
    if (tela === "boas" && info) {
      setPasta((p) => p.trim() || info.destPadrao);
      setTela(telas[1]);
    }
  };
  const avancar = async () => {
    if (!info) return;
    if (tela === "boas") continuar();
    else if (tela === "atual") sair(0);
    else if (tela === "detalhe") {
      if (existente === "atualizar") setConfirmarFechar(true);
      else if (existente === "mais-nova") setTela("atual");
      else executar(info.destPadrao, "inst");
    } else if (tela === "pasta") {
      const p = pasta.trim() || info.destPadrao;
      try {
        const valida = await chamar<string>("inst_validar", { texto: p });
        setPasta(valida);
        setErroPasta("");
        executar(valida);
      } catch (e) {
        setErroPasta(String(e));
      }
    } else if (tela === "pronto") {
      if (ok && !atalhosFeitos) {
        const falhas = await chamar<string[]>("inst_atalhos", { mesa: atalhoMesa, barra: fixarBarra }).catch((e) => [String(e)]);
        setAtalhosFeitos(true);
        if (falhas.length) {
          setErroAtalhos(falhas.join(" "));
          return;
        }
      }
      if (ok && abrirAgora) await chamar("inst_abrir");
      sair(ok ? 0 : 1);
    }
  };
  const rotuloPrincipal =
    tela === "atual"
      ? "Fechar"
      : tela === "boas"
        ? "Continuar"
        : tela === "detalhe"
          ? existente === "mais-nova"
            ? "Continuar"
            : existente
              ? "Atualizar"
              : "Instalar"
          : tela === "pasta"
            ? "Instalar"
            : tela === "inst" || tela === "atualiza"
              ? "Instalando…"
              : ok
                ? "Concluir"
                : "Fechar";
  const faseSelo = acabou ? (ok ? "ok" : "erro") : "run";
  const comSelo = tela === "inst" || tela === "atualiza" || tela === "pronto";
  const fecharTudoEAtualizar = async () => {
    if (!info) return;
    setConfirmarFechar(false);
    await chamar("inst_fechar_tudo").catch(() => false);
    executar(info.pastaInstalada, "atualiza");
  };
  const verArvore = async () => {
    setArvore((await chamar<{ nome: string; filhos: string[] }[]>("inst_arvore", { dest: destino.current, sub: ehCentral ? "" : nome }).catch(() => [])) ?? []);
  };

  // ---- Depuracao (Ctrl+Shift+D): simula as telas sem instalar nada ----
  const simularInfo = (tipo: "central" | "app") => {
    setOutraPasta(false);
    setInfo((i) => ({
      ...(i as Info),
      ehCentral: tipo !== "app",
      nome: "Central",
      versao: "1.8.7",
      existente: null,
      versaoInstalada: "1.8.6",
      pastaInstalada: "C:\\Users\\Ana\\AppData\\Local\\Central",
      destPadrao: "C:\\Users\\Ana\\AppData\\Local\\Central",
      tamanhoMb: 38,
      win11: false,
      pacotes: 0,
      auto: null,
    }));
    setConteudo(["server.js", "central.json", "package.json", "README.md", "public\\", "lib\\"]);
  };
  const simular = (alvoTela: Tela, resultado?: "ok" | "erro") => {
    timersDepuracao.current.forEach(clearTimeout);
    timersDepuracao.current = [];
    rodando.current = false;
    setAcabou(false);
    setCoberto(false);
    setErroAtalhos("");
    setArvore(null);
    setConfirmarFechar(false);
    if (!resultado) {
      if (alvoTela === "pronto") {
        setOk(true);
        setAcabou(true);
      }
      maior.current = 0;
      setPct(0);
      setTela(alvoTela);
      return;
    }
    destino.current = destino.current || info?.destPadrao || "C:\\Central";
    maior.current = 0;
    setPct(0.04);
    setPasso("Preparando");
    setLinhas(["Pasta criada", "Copiando os arquivos"]);
    setTela(existente ? "atualiza" : "inst");
    const nomes = ["Preparando", "Copiando os arquivos", "Registrando no Windows", "Criando os atalhos", "Conferindo tudo"];
    for (let k = 1; k <= 10; k++)
      timersDepuracao.current.push(
        window.setTimeout(() => {
          maior.current = k / 10;
          setPct(k / 10);
          const n = nomes[Math.min(4, Math.floor(k / 2.2))];
          setPasso(n);
          setLinhas((l) => (l[l.length - 1] === n ? l : [...l, n]));
        }, k * 380),
      );
    timersDepuracao.current.push(
      window.setTimeout(() => {
        setOk(resultado === "ok");
        setErro("Sem permissão para gravar na pasta escolhida.");
        setAcabou(true);
      }, 4300),
    );
    timersDepuracao.current.push(window.setTimeout(() => setTela("pronto"), 7450));
  };

  // A engrenagem fica grande no centro nas boas-vindas e encolhe para o canto nas outras telas.
  const grande = tela === "boas" || tela === "atual";
  const gx = grande ? (posEngrenagem?.x ?? 340) : 36;
  const gy = grande ? (posEngrenagem?.y ?? 130) : 28;
  const subtitulo =
    existente === "atualizar"
      ? `Já existe uma Central (${info?.versaoInstalada || "antiga"}). Vamos atualizar.`
      : existente === "mais-nova"
        ? `Já existe uma Central mais nova (${info?.versaoInstalada}).`
        : existente === "igual"
          ? "Esta versão já está instalada. Dá para atualizar por cima."
          : ehCentral
            ? "Instale e atualize apps com um clique."
            : `${nome} · versão ${info?.versao ?? ""}`;
  const titulo = existente === "mais-nova" ? "Já existe uma Central mais nova" : existente ? "Atualizar a Central" : nome;
  const linhaVersao =
    existente === "atualizar"
      ? `Versão ${info?.versaoInstalada || "anterior"} → ${info?.versao}`
      : existente === "igual"
        ? `Versão ${info?.versao} · atualiza por cima, sem mexer nos seus apps`
        : existente === "mais-nova"
          ? `Instalada: ${info?.versaoInstalada} · este instalador: ${info?.versao}`
          : `Versão ${info?.versao ?? ""} · pronto para instalar`;
  const pontos = existente
    ? [`Encontrei a Central em ${info?.pastaInstalada}`, "Seus apps e configurações ficam como estão", "Troca só a Central e leva poucos segundos"]
    : ["Instala e atualiza apps com um clique", "Traz sozinha o que faltar: Node, Python, FFmpeg", "Remove tudo por completo, sem deixar rastro"];
  const escolherOutra = () => {
    setOutraPasta(true);
    setPasta(info?.destPadrao ?? "");
    setTela("pasta");
  };

  const pensando = (
    <LinhaPensando
      className="ip-pensa"
      color="#e6e6ec"
      working={!acabou}
      label="Instalando…"
      doneLabel="Instalado em"
      steps={(linhas.length ? linhas : [passo]).slice(existente ? -3 : -6)}
      fontSize={17}
    />
  );

  const pagina = (t: Tela) => {
    if (t === "boas")
      return (
        <div className="ip ip-boas">
          <span className="ip-gear-slot" ref={slotEngrenagem} aria-hidden="true" />
          <h1 className="ip-slogan">Seus programas, num só lugar.</h1>
          <p className="ip-sub">{subtitulo}</p>
          <span className="ip-dica" aria-hidden="true">
            role para continuar <i />
          </span>
        </div>
      );
    if (t === "atual")
      return (
        <div className="ip ip-boas">
          <span className="ip-gear-slot" ref={slotEngrenagem} aria-hidden="true" />
          <h1 className="ip-slogan">Parabéns, está tudo atualizado!</h1>
          <p className="ip-sub">{`Você já tem a versão mais recente da Central (${info?.versaoInstalada || info?.versao}). Pode voltar a trabalhar!`}</p>
        </div>
      );
    if (t === "detalhe" && !ehCentral)
      return (
        <div className="ip ip-folder">
          <p className="ip-analise">Analise o que será instalado</p>
          <div className={`ip-folder-caixa${pastaAberta ? " aberta" : ""}`}>
            <PastaAnimada label={nome} color="#3b9cff" size={1.1} onOpenChange={setPastaAberta} items={(conteudo.length ? conteudo : [nome]).slice(0, 6).map((n) => <Papel key={n} n={n} />)} />
            <span className="ip-versao">v{info?.versao}</span>
          </div>
        </div>
      );
    if (t === "detalhe" && (existente === "atualizar" || existente === "mais-nova"))
      return (
        <div className="ip ip-texto ip-vers">
          <h1 className="inst-h2">{existente === "mais-nova" ? "Já existe uma versão mais nova" : "Atualizar a Central"}</h1>
          <Versoes de={info?.versaoInstalada || "—"} para={info?.versao || ""} ruim={existente === "mais-nova"} />
          <p className={existente === "mais-nova" ? "ip-aviso" : "inst-sub"}>
            {existente === "mais-nova" ? `Instalar a ${info?.versao} agora iria desatualizar a sua Central (hoje na ${info?.versaoInstalada}).` : "Seus apps e configurações ficam como estão. Só a Central é trocada."}
          </p>
          {existente === "atualizar" && (
            <div className="ip-outra">
              <BotaoInst onClick={escolherOutra}>Escolher outra pasta</BotaoInst>
            </div>
          )}
        </div>
      );
    if (t === "detalhe")
      return (
        <div className="ip ip-texto">
          <h1 className="inst-h2">{titulo}</h1>
          <p className="inst-sub">{linhaVersao}</p>
          <ul className="inst-pontos">
            {pontos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {existente && (
            <div className="ip-outra">
              <BotaoInst onClick={escolherOutra}>Escolher outra pasta</BotaoInst>
            </div>
          )}
        </div>
      );
    if (t === "pasta")
      return (
        <div className="ip ip-texto">
          <h1 className="inst-h2">Onde instalar</h1>
          <p className="inst-sub">Escolha a pasta da Central. Os apps que você baixar depois ficam dentro dela.</p>
          <div className="inst-pasta">
            <div className="inst-pasta-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M2 6a2 2 0 0 1 2-2h5l2 2.5h9a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" />
              </svg>
            </div>
            <label className="inst-pasta-campo">
              <span>PASTA DE INSTALAÇÃO</span>
              <input
                value={pasta}
                onChange={(e) => {
                  setPasta(e.target.value);
                  setErroPasta("");
                }}
                spellCheck={false}
                autoComplete="off"
                aria-label="Pasta de instalação"
              />
            </label>
            <BotaoInst onClick={escolher}>Alterar…</BotaoInst>
          </div>
          <div className="inst-linha">
            <div className="inst-chips">
              <span>Central.exe</span>
              <span>Apps\</span>
              <span>Engine\</span>
            </div>
            <span className="inst-mut">
              {info ? `Ocupa cerca de ${info.tamanhoMb} MB` : ""}
              {livreGb != null ? ` · ${livreGb.toLocaleString("pt-BR")} GB livres` : ""}
            </span>
          </div>
          <p className="inst-erro" role="alert">
            {erroPasta}
          </p>
        </div>
      );
    if (t === "inst" || t === "atualiza")
      return (
        <div className="ip ip-selo">
          {t === "atualiza" && <Versoes de={info?.versaoInstalada || "—"} para={acabou && !ok ? info?.versaoInstalada || "—" : info?.versao || ""} girando={!acabou} bom={acabou && ok} />}
          {pensando}
        </div>
      );
    return (
      <div className="ip ip-selo ip-pronto">
        <div className="ip-pronto-topo">
          <h1 className="ip-titulo">{ok ? (ehAtualizacao ? "Central atualizada" : ehCentral ? "Central instalada" : `${nome} instalado`) : "Não deu certo"}</h1>
          <p className="ip-sub-pronto">
            {ok
              ? pendente
                ? "A Central está aberta: feche e abra de novo para usar a versão nova."
                : ehAtualizacao
                  ? `Atualizada em ${destino.current}`
                  : ehCentral
                    ? `Ela está em ${destino.current}`
                    : "Procure o atalho na Área de Trabalho ou no Menu Iniciar."
              : `${erro || "A instalação foi interrompida."} Nada ficou pela metade.`}
          </p>
        </div>
        {ok && !pendente && (
          <div className="inst-opcoes">
            <CheckMola label={ehCentral ? "Abrir a Central agora" : `Abrir ${nome} agora`} checked={abrirAgora} onChange={setAbrirAgora} {...ESTILO_CHECK} />
            <CheckMola label="Criar atalho na área de trabalho" checked={atalhoMesa} onChange={setAtalhoMesa} {...ESTILO_CHECK} />
            {!info?.win11 && <CheckMola label="Fixar na barra de tarefas" checked={fixarBarra} onChange={setFixarBarra} {...ESTILO_CHECK} />}
            {erroAtalhos && (
              <p className="inst-erro" role="alert">
                {erroAtalhos}
              </p>
            )}
            <div className="ip-ver-pastas">
              <BotaoInst onClick={() => void verArvore()}>Ver onde ficou instalado</BotaoInst>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="inst-janela">
      <CursorMira targetSelector={ALVOS_DO_CURSOR} hideDefaultCursor parallaxOn spinDuration={0} hoverDuration={0.35} size={26} cornerSize={9} thickness={1.5} padding={6} />
      {depurar && (
        <div className="inst-dbg" role="toolbar" aria-label="Depuração das telas">
          <b>instalar a Central</b>
          {(
            [
              ["Boas", "boas"],
              ["Pasta", "pasta"],
            ] as const
          ).map(([r, t]) => (
            <button
              key={t}
              onClick={() => {
                simularInfo("central");
                simular(t);
              }}
            >
              {r}
            </button>
          ))}
          <button
            onClick={() => {
              simularInfo("central");
              simular("inst", "ok");
            }}
          >
            ▶ ok
          </button>
          <button
            onClick={() => {
              simularInfo("central");
              simular("inst", "erro");
            }}
          >
            ▶ erro
          </button>
          <button
            onClick={() => {
              simularInfo("central");
              simular("pronto");
            }}
          >
            Pronto
          </button>
          <button
            onClick={() => {
              simularInfo("central");
              simular("pronto");
              destino.current = destino.current || "C:Central";
              void verArvore();
            }}
          >
            Pastas
          </button>
        </div>
      )}
      <div
        className="inst-cartao"
        ref={refCartao}
        data-coberto={coberto ? "" : undefined}
        onWheel={(e) => {
          const agora = performance.now();
          if (Math.abs(e.deltaY) < 6 || agora < travaRoda.current) return;
          if (tela === "boas") {
            travaRoda.current = agora + 900;
            continuar();
          } else if ((tela === "pasta" || tela === "detalhe") && e.deltaY < 0) {
            travaRoda.current = agora + 900;
            setTela("boas");
          }
        }}
      >
        <div className="inst-fundo" aria-hidden="true">
          <Particulas particleCount={130} particleSpread={9} speed={0.08} particleColors={["#ffffff"]} particleBaseSize={64} glow={0.4} twinkle={0.35} moveParticlesOnHover particleHoverFactor={0.8} clickBurst />
        </div>
        <motion.div
          className="inst-gear"
          initial={false}
          animate={{ x: gx - ENGRENAGEM / 2, y: gy - ENGRENAGEM / 2, scale: grande ? 1 : ENGRENAGEM_PEQUENA, rotate: grande ? 0 : 360 }}
          transition={{ type: "spring", stiffness: 55, damping: 15, mass: 1.1 }}
          style={{ width: ENGRENAGEM, height: ENGRENAGEM }}
        >
          <EngrenagemMetalica />
        </motion.div>
        <div className="inst-barra" data-tauri-drag-region>
          <span className="inst-barra-nome" data-tauri-drag-region style={{ marginLeft: 36 }}>
            {ehCentral ? "Central" : `Instalar ${nome}`}
          </span>
          {(tela === "pasta" || tela === "detalhe") && (
            <button className="inst-voltar" onClick={() => setTela("boas")}>
              ‹ Voltar
            </button>
          )}
          <button className="inst-x" aria-label="Fechar" disabled={tela === "inst" || tela === "atualiza"} onClick={() => sair(tela === "pronto" && !ok ? 1 : 0)}>
            ✕
          </button>
        </div>
        {comSelo && (
          <div className="selo-fixo">
            <Selo fase={tela === "pronto" ? (ok ? "ok" : "erro") : faseSelo} pct={pct} pronto={tela === "pronto"} cartao={cartao} onCoberto={() => setCoberto(true)} />
          </div>
        )}
        <div className={`inst-paginas ${comSelo ? "topo" : "centro"}`}>
          <Passos step={passoAtual} transition={tela === "pronto" ? "fade" : "slide"} width="100%" accentColor={AZUL} className="inst-stepper">
            {telas.map((t) => (
              <Passo key={t}>{pagina(t)}</Passo>
            ))}
          </Passos>
        </div>
        {confirmarFechar && (
          <div className="inst-modal" role="alertdialog" aria-label="Fechar a Central para atualizar">
            <div className="inst-modal-caixa">
              <h2>Fechar a Central para atualizar</h2>
              <p>Para atualizar, a Central e os apps abertos por ela precisam ser fechados por completo. Posso fechar tudo agora? Salve o que estiver fazendo antes.</p>
              <div className="inst-modal-acoes">
                <BotaoInst onClick={() => setConfirmarFechar(false)}>Voltar</BotaoInst>
                <BotaoInst primario onClick={() => void fecharTudoEAtualizar()} autoFocus>
                  Fechar tudo e atualizar
                </BotaoInst>
              </div>
            </div>
          </div>
        )}
        {arvore && (
          <div className="inst-arvore" role="dialog" aria-label="Onde ficou instalado">
            <div className="inst-arvore-topo">
              <h2>Onde ficou instalado</h2>
              <span>{destino.current}</span>
            </div>
            <div className="inst-arvore-corpo">
              {arvore.length === 0 ? (
                <p className="inst-sub">Não consegui ler a pasta agora.</p>
              ) : (
                <ArvoreDePastas
                  width={560}
                  color="#e6e6ec"
                  accentColor={AZUL}
                  lineColor="#3f3f46"
                  fontSize={14}
                  defaultOpen={[0]}
                  items={arvore.map((n) => (n.filhos.length ? { label: n.nome, children: n.filhos.map((f, k) => ({ value: `${n.nome}|${k}`, label: f })) } : { label: n.nome, value: n.nome }))}
                />
              )}
            </div>
            <div className="inst-arvore-acoes">
              <BotaoInst onClick={() => void chamar("inst_abrir_pasta", { dest: destino.current })}>Abrir no Explorer</BotaoInst>
              <BotaoInst primario onClick={() => setArvore(null)}>
                Fechar
              </BotaoInst>
            </div>
          </div>
        )}
        <div className="inst-rodape">
          <div />
          <div className="inst-acoes">
            {(tela === "pasta" || (tela === "detalhe" && existente !== "mais-nova")) && <BotaoInst onClick={() => sair(0)}>Cancelar</BotaoInst>}
            {tela !== "boas" && (
              <BotaoInst primario disabled={tela === "inst" || tela === "atualiza" || !info} onClick={() => void avancar()} autoFocus>
                {rotuloPrincipal}
              </BotaoInst>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
