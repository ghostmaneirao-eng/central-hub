// Soundboard do bot (`ane` + secoes `cm` + botoes `ine`): toca na call do Discord e/ou na gravacao
// do OBS, favoritos, mais tocados, busca sem acento, aleatorio e "Adicionar som" com editor de trecho.
import { open } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { bot, postar } from "./bot";
import { EditarSom, type Edicao, type Som } from "./EditarSom";
import { AltoFalante, Barras, Dado, Estrela, Gravar, Lapis, Lupa, Mais, Parar, Relogio, Seta, Tocar, Trofeu } from "./IconesSom";

interface Progresso {
  desde: number;
  duracaoMs: number;
  decorridoMs: number;
}
interface Estado {
  sons: Som[];
  tocando?: string | null;
  progresso?: Progresso | null;
  destino: { discord: boolean; obs: boolean };
  discordPronto?: boolean;
  obsPronto?: boolean;
}

const EXTENSOES = ["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus", "mp4", "webm", "mkv", "mov"];
const CHAVE_RECOLHIDAS = "sb2.recolhidas";
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
function lerRecolhidas(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_RECOLHIDAS) ?? "{}");
  } catch {
    return {};
  }
}

interface Acoes {
  tocandoId?: string | null;
  progresso?: Progresso | null;
  aoTocar: (s: Som) => void;
  aoFavoritar: (s: Som) => void;
  aoEditar: (s: Som) => void;
}

/** Preenchimento do botao enquanto o som toca. O ponto de partida e fixado uma vez por toque. */
function Preenchimento({ progresso }: { progresso: Progresso }) {
  const [inicio] = useState(progresso.decorridoMs);
  return <span className="sb2-fill" aria-hidden="true" style={{ animationDuration: `${progresso.duracaoMs}ms`, animationDelay: `${-inicio}ms` }} />;
}

function BotaoSom({ som, tocando, progresso, aoTocar, aoFavoritar, aoEditar }: { som: Som; tocando: boolean; progresso?: Progresso | null; aoTocar: () => void; aoFavoritar: () => void; aoEditar: () => void }) {
  return (
    <div className={`sb2-tile${tocando ? " on" : ""}`}>
      <button type="button" className="sb2-tile-main" aria-pressed={tocando} aria-label={`${tocando ? "Parar" : "Tocar"} ${som.nome}`} onClick={aoTocar}>
        {tocando && progresso && <Preenchimento key={progresso.desde} progresso={progresso} />}
        <span className="sb2-emoji" aria-hidden="true">
          {som.emoji || "🔊"}
        </span>
        <span className="sb2-nome">{som.nome}</span>
        {tocando && <Barras />}
        <span className="sb2-hover" aria-hidden="true">
          <span className="sb2-play">{tocando ? <Parar /> : <Tocar />}</span>
        </span>
      </button>
      <button type="button" className="sb2-mini sb2-esq" aria-label={`Editar ${som.nome}`} onClick={aoEditar}>
        <Lapis />
      </button>
      <button
        type="button"
        className={`sb2-mini sb2-dir${som.favorito ? " fav" : ""}`}
        aria-pressed={!!som.favorito}
        aria-label={som.favorito ? `Tirar ${som.nome} dos favoritos` : `Favoritar ${som.nome}`}
        onClick={aoFavoritar}
      >
        <Estrela cheia={!!som.favorito} />
      </button>
    </div>
  );
}

function Secao({ id, titulo, icone, sons, recolhida, alternar, tocandoId, progresso, aoTocar, aoFavoritar, aoEditar }: { id: string; titulo: string; icone: ReactNode; sons: Som[]; recolhida: boolean; alternar: () => void } & Acoes) {
  if (!sons.length) return null;
  return (
    <section className="sb2-secao" aria-labelledby={`sb2-s-${id}`}>
      <button type="button" className="sb2-sh" id={`sb2-s-${id}`} aria-expanded={!recolhida} onClick={alternar}>
        <span className="sb2-sh-ic">{icone}</span>
        <span>{titulo}</span>
        <span className="sb2-sh-n">{sons.length}</span>
        <Seta aberta={!recolhida} />
      </button>
      {!recolhida && (
        <div className="sb2-grade">
          {sons.map((s) => (
            <BotaoSom key={s.id} som={s} tocando={tocandoId === s.id} progresso={progresso} aoTocar={() => aoTocar(s)} aoFavoritar={() => aoFavoritar(s)} aoEditar={() => aoEditar(s)} />
          ))}
        </div>
      )}
    </section>
  );
}

export function Soundboard() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [recolhidas, setRecolhidas] = useState(lerRecolhidas);
  const [editando, setEditando] = useState<{ som: Som; picos: number[] } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroEdicao, setErroEdicao] = useState("");
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  const ler = useCallback(async () => {
    try {
      const e = await bot<Estado>("GET", "/api/sons");
      if (montado.current) setEstado(e);
    } catch {
      /* bot fora: o painel de cima ja avisa */
    }
  }, []);
  useEffect(() => {
    ler();
    const t = setInterval(() => !document.hidden && ler(), 1500);
    return () => clearInterval(t);
  }, [ler]);

  const fazer = async (f: () => Promise<unknown>) => {
    setErro("");
    try {
      await f();
      await ler();
    } catch (e) {
      setErro(String((e as Error).message));
    }
  };

  const sons = useMemo(() => [...(estado?.sons ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")), [estado?.sons]);
  const termo = semAcento(busca);
  const achados = useMemo(() => (termo ? sons.filter((s) => semAcento(s.nome).includes(termo)) : []), [sons, termo]);
  const favoritos = useMemo(() => sons.filter((s) => s.favorito), [sons]);
  const maisTocados = useMemo(
    () =>
      [...sons]
        .filter((s) => (s.usos ?? 0) > 0)
        .sort((a, b) => (b.usos ?? 0) - (a.usos ?? 0))
        .slice(0, 6),
    [sons],
  );

  const alternarSecao = (id: string) =>
    setRecolhidas((r) => {
      const n = { ...r, [id]: !r[id] };
      try {
        localStorage.setItem(CHAVE_RECOLHIDAS, JSON.stringify(n));
      } catch {
        /* sem espaco */
      }
      return n;
    });
  const tocar = (s: Som) => fazer(() => (estado?.tocando === s.id ? postar("/api/som/parar", {}) : postar("/api/som/tocar", { id: s.id })));
  const favoritar = (s: Som) => fazer(() => postar("/api/som/favorito", { id: s.id, favorito: !s.favorito }));
  const aleatorio = () => {
    const lista = termo ? achados : sons;
    if (lista.length) tocar(lista[Math.floor(Math.random() * lista.length)]);
  };
  const destino = (qual: "discord" | "obs", on: boolean) => fazer(() => postar("/api/som/destino", { [qual]: on }));
  const editar = async (s: Som) => {
    setErroEdicao("");
    let picos: number[] = [];
    try {
      picos = (await bot<{ picos: number[] }>("GET", `/api/som/onda?id=${encodeURIComponent(s.id)}`)).picos;
    } catch {
      /* sem onda: edita mesmo assim */
    }
    if (montado.current) setEditando({ som: s, picos });
  };
  const adicionar = () =>
    fazer(async () => {
      const arq = await open({ multiple: false, directory: false, title: "Escolha o áudio", filters: [{ name: "Áudio ou vídeo", extensions: EXTENSOES }] });
      if (!arq || typeof arq !== "string") return;
      await editar(await bot<Som>("POST", "/api/som/adicionar", { arquivo: arq }));
    });
  const salvar = async (e: Edicao) => {
    if (!editando) return;
    setSalvando(true);
    setErroEdicao("");
    try {
      await postar("/api/som/atualizar", { id: editando.som.id, ...e });
      setEditando(null);
      await ler();
    } catch (x) {
      setErroEdicao(String((x as Error).message));
    } finally {
      if (montado.current) setSalvando(false);
    }
  };
  const ouvirPrevia = (e: Edicao) => {
    if (!editando) return;
    fazer(() =>
      estado?.tocando === editando.som.id ? postar("/api/som/parar", {}) : postar("/api/som/tocar", { id: editando.som.id, previa: { inicio: e.inicio, fim: e.fim, volumeDb: e.volumeDb } }),
    );
  };
  const apagar = () => {
    if (!editando) return;
    fazer(async () => {
      await postar("/api/som/apagar", { id: editando.som.id });
      setEditando(null);
    });
  };

  if (!estado)
    return (
      <div className="box sb2" role="status">
        <p className="sb2-vazio">Carregando os sons…</p>
      </div>
    );

  const tocandoId = estado.tocando;
  const nomeTocando = sons.find((s) => s.id === tocandoId)?.nome;
  const semDestino = !estado.destino.discord && !estado.destino.obs;
  const acoes: Acoes = { tocandoId, progresso: estado.progresso, aoTocar: tocar, aoFavoritar: favoritar, aoEditar: editar };

  return (
    <div className="box sb2">
      <div className="sb2-topo">
        <h3>
          Soundboard <span className="chip">{sons.length} som(ns)</span>
          {nomeTocando && <span className="chip ok">tocando: {nomeTocando}</span>}
        </h3>
        <div className="sb2-barra" role="toolbar" aria-label="Ações do soundboard">
          <button
            type="button"
            className={`sb2-chip${estado.destino.discord ? " on" : ""}`}
            aria-pressed={estado.destino.discord}
            onClick={() => void destino("discord", !estado.destino.discord)}
            title={estado.discordPronto ? "Tocar na call do Discord" : "O bot não está no canal de voz agora"}
          >
            <AltoFalante />
            Call{estado.destino.discord && !estado.discordPronto ? " (fora)" : ""}
          </button>
          <button
            type="button"
            className={`sb2-chip${estado.destino.obs ? " on" : ""}`}
            aria-pressed={estado.destino.obs}
            onClick={() => void destino("obs", !estado.destino.obs)}
            title={estado.obsPronto ? "Tocar na gravação (OBS)" : "O OBS não está conectado"}
          >
            <Gravar />
            Gravação{estado.destino.obs && !estado.obsPronto ? " (fora)" : ""}
          </button>
          <button type="button" className="sb2-btn sec" onClick={aleatorio} disabled={!sons.length}>
            <Dado />
            Aleatório
          </button>
          {tocandoId && (
            <button type="button" className="sb2-btn perigo" onClick={() => void fazer(() => postar("/api/som/parar", {}))}>
              <Parar />
              Parar
            </button>
          )}
          <button type="button" className="sb2-btn prim" onClick={() => void adicionar()}>
            <Mais />
            Adicionar som
          </button>
        </div>
      </div>
      <div className="sb2-busca">
        <Lupa />
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Encontre o som perfeito" aria-label="Buscar sons pelo nome" />
        <AltoFalante />
      </div>
      {semDestino && (
        <p className="sb2-aviso" role="alert">
          Marque pelo menos um destino (Call ou Gravação) para os sons tocarem.
        </p>
      )}
      {erro && (
        <p className="sb2-aviso" role="alert">
          {erro}
        </p>
      )}
      <div className="sb2-lista">
        {termo ? (
          achados.length ? (
            <Secao id="busca" titulo="Resultados" icone={<Lupa />} sons={achados} recolhida={false} alternar={() => {}} {...acoes} />
          ) : (
            <p className="sb2-vazio" role="status">
              Nenhum som com “{busca}”. Tente outro nome ou adicione um novo.
            </p>
          )
        ) : sons.length ? (
          <>
            <Secao id="fav" titulo="Favoritos" icone={<Estrela cheia />} sons={favoritos} recolhida={!!recolhidas.fav} alternar={() => alternarSecao("fav")} {...acoes} />
            <Secao id="top" titulo="Mais tocados" icone={<Trofeu />} sons={maisTocados} recolhida={!!recolhidas.top} alternar={() => alternarSecao("top")} {...acoes} />
            <Secao id="todos" titulo="Todos os sons" icone={<Relogio />} sons={sons} recolhida={!!recolhidas.todos} alternar={() => alternarSecao("todos")} {...acoes} />
          </>
        ) : (
          <div className="sb2-vazio" role="status">
            <p>
              <b>Nenhum som ainda.</b> Adicione um áudio (mp3, wav, ogg… ou até um vídeo): você escolhe o trecho, o nome e o emoji do botão.
            </p>
            <button type="button" className="sb2-btn prim" onClick={() => void adicionar()}>
              <Mais />
              Adicionar o primeiro som
            </button>
          </div>
        )}
      </div>
      <p className="sb2-dica">
        Também funciona no Discord: <code>/som</code> mostra a lista e <code>/add</code> adiciona um som anexando o áudio.
      </p>
      {editando &&
        createPortal(
          <EditarSom
            key={editando.som.id}
            som={editando.som}
            picos={editando.picos}
            tocandoPrevia={tocandoId === editando.som.id}
            salvando={salvando}
            erro={erroEdicao}
            aoSalvar={(e) => void salvar(e)}
            aoFechar={() => {
              setEditando(null);
              setErroEdicao("");
            }}
            aoApagar={apagar}
            aoOuvir={ouvirPrevia}
          />,
          document.body,
        )}
    </div>
  );
}
