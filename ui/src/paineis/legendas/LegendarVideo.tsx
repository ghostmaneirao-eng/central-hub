// Transcritor, fase 4 (2026-12-08): escolher o video, transcrever no servidor e ver a legenda animada
// por cima do video, trocando o efeito na hora (sem transcrever de novo).
import { useCallback, useEffect, useRef, useState } from "react";
import { Botao } from "../../ui/Botao";
import { servidor } from "../aewhisper/servidor";
import { Correcao, type PalavraEditavel } from "./Correcao";
import { carregarFontes, desenhar, type Legendas } from "./render";

interface Cores {
  texto: string;
  destaque: string;
  contorno: string;
  alternativas: string[];
  fundo: string;
  paleta: string[];
}
interface Job {
  status: string;
  etapa?: string;
  error?: string;
  result?: {
    video: { width: number; height: number; fps: number; duration: number };
    legendas: Legendas;
    transcription?: { segments: { words?: PalavraEditavel[] }[] };
    colors?: Cores | null;
  };
}

const ETAPAS: Record<string, string> = {
  "medindo o video": "Lendo o vídeo",
  convertendo: "Extraindo o áudio",
  transcrevendo: "Transcrevendo",
  alinhando: "Acertando o tempo de cada palavra",
  finalizando: "Medindo a ênfase",
  "lendo as cores": "Lendo as cores do vídeo",
  "montando legendas": "Montando as legendas",
};

export interface Efeito {
  id: string;
  nome: string;
  fabrica: boolean;
}
interface Edicao {
  effect?: string;
  colors?: Cores | null;
  words?: PalavraEditavel[];
}

/** Editor de um video da fila (etapa 7): previa + efeito + cores + correcao, salvo no servidor (etapa 8). */
export function LegendarVideo({ jobId, nome, efeitos, onVoltar }: { jobId: string; nome: string; efeitos: Efeito[]; onVoltar: () => void }) {
  const [efeito, setEfeito] = useState("pop");
  const [job, setJob] = useState<Job | null>(null);
  const [legendas, setLegendas] = useState<Legendas | null>(null);
  const [erro, setErro] = useState("");
  const [trocando, setTrocando] = useState(false);
  const [semVideo, setSemVideo] = useState(false);
  const [palavras, setPalavras] = useState<PalavraEditavel[]>([]);
  const [corrigir, setCorrigir] = useState(false);
  const [ativa, setAtiva] = useState(-1);
  const [cores, setCores] = useState<Cores | null>(null);
  const [usarCores, setUsarCores] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const relogio = useRef({ t: 0, tocando: false, base: 0 });

  useEffect(() => {
    carregarFontes().catch(() => {});
  }, []);

  // acompanha o job ate terminar
  useEffect(() => {
    if (!jobId) return;
    let vivo = true;
    const passo = async () => {
      try {
        const j = await servidor<Job>("GET", `/jobs/${jobId}`);
        if (!vivo) return;
        setJob(j);
        if (j.status === "done" && j.result) {
          const ed = await servidor<Edicao>("GET", `/legendas/video/${jobId}/edicao`).catch(() => ({}) as Edicao);
          if (!vivo) return;
          const original = (j.result.transcription?.segments ?? []).flatMap((sg) => sg.words ?? [])
            .filter((w) => typeof w.start === "number" && typeof w.end === "number")
            .map(({ word, start, end, emphasis }) => ({ word, start, end, emphasis }));
          // cor escolhida antes (destaque trocado) volta; null = o usuario desligou as cores do video
          setCores(ed.colors ?? j.result.colors ?? null);
          setUsarCores(ed.colors !== null);
          setPalavras(ed.words ?? original);
          setEfeito(ed.effect ?? j.result.legendas.effect);
          setLegendas(j.result.legendas);
          // edicao salva: regera com ela assim que abrir
          if (ed.words || ed.effect || ed.colors !== undefined) pendente.current = true;
        }
        else if (j.status === "error") setErro(j.error ?? "A transcrição falhou.");
        else espera = window.setTimeout(passo, 900);
      } catch (e) {
        if (vivo) setErro(String(e));
      }
    };
    let espera = 0;
    passo();
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [jobId]);

  const pendente = useRef(false);
  const espera = useRef(0);
  // guarda a edicao no servidor (volta quando o video e reaberto)
  const salvar = useRef(0);
  const aSalvar = useRef<Edicao | null>(null);
  const enviar = useCallback(() => {
    clearTimeout(salvar.current);
    const ed = aSalvar.current;
    aSalvar.current = null;
    if (ed) servidor("PUT", `/legendas/video/${jobId}/edicao`, ed).catch((e) => setErro(String(e)));
  }, [jobId]);
  const guardar = (ed: Edicao) => {
    aSalvar.current = ed;
    clearTimeout(salvar.current);
    salvar.current = window.setTimeout(enviar, 600);
  };
  // ao sair do editor: a edicao pendente vai na hora (nao se perde) e a correcao em espera e cancelada
  useEffect(
    () => () => {
      clearTimeout(espera.current);
      enviar();
    },
    [enviar],
  );
  const pedido = useRef(0); // so a resposta do ultimo regerar vale (as antigas chegam fora de ordem)

  const regerar = useCallback(
    async (ws: PalavraEditavel[], ef: string, cor: Cores | null = usarCores ? cores : null) => {
      if (!jobId || !legendas) return;
      const v = job?.result?.video;
      const limpas = ws.map((w) => ({ ...w, word: w.word.trim() })).filter((w) => w.word);
      const meu = ++pedido.current;
      setTrocando(true);
      try {
        const base = limpas.length && v
          ? { words: limpas, effect: ef, width: v.width, height: v.height, video_fps: Math.max(1, Math.round(v.fps)) }
          : { job_id: jobId, effect: ef };
        const corpo = cor ? { ...base, colors: { texto: cor.texto, destaque: cor.destaque, contorno: cor.contorno } } : base;
        const nova = await servidor<Legendas>("POST", "/legendas", corpo);
        if (meu !== pedido.current) return;
        setLegendas(nova);
        setErro("");
        guardar({ effect: ef, colors: cor, words: limpas });
      } catch (e) {
        if (meu === pedido.current) setErro(String(e));
      } finally {
        if (meu === pedido.current) setTrocando(false);
      }
    },
    [jobId, legendas, job, usarCores, cores],
  );
  const ultimo = useRef({ regerar, efeito });
  ultimo.current = { regerar, efeito };
  const alternarCores = () => {
    const novo = !usarCores;
    setUsarCores(novo);
    regerar(palavras, efeito, novo ? cores : null);
  };
  const escolherDestaque = (d: string) => {
    if (!cores) return;
    const c = { ...cores, destaque: d, alternativas: [cores.destaque, ...cores.alternativas.filter((x) => x !== d)] };
    setCores(c);
    setUsarCores(true);
    regerar(palavras, efeito, c);
  };
  useEffect(() => {
    if (pendente.current && legendas) {
      pendente.current = false;
      regerar(palavras, efeito);
    }
  }, [legendas, palavras, efeito, regerar]);
  const trocarEfeito = (novo: string) => {
    setEfeito(novo);
    regerar(palavras, novo);
  };
  // correcao: regera 350 ms depois da ultima mudanca
  const corrigirPalavras = (ws: PalavraEditavel[]) => {
    setPalavras(ws);
    clearTimeout(espera.current);
    // le o regerar/efeito da hora do disparo (nao os de 350 ms atras)
    espera.current = window.setTimeout(() => ultimo.current.regerar(ws, ultimo.current.efeito), 350);
  };
  const agora = () => (semVideo ? relogio.current.t : (video.current?.currentTime ?? 0));
  const pular = (t: number) => {
    if (semVideo) {
      relogio.current.t = t;
      relogio.current.base = performance.now() - t * 1000;
    } else if (video.current) video.current.currentTime = t;
  };
  useEffect(() => {
    if (!corrigir) return;
    const id = setInterval(() => {
      const t = semVideo ? relogio.current.t : (video.current?.currentTime ?? 0);
      setAtiva(palavras.findIndex((w) => t >= w.start && t < w.end));
    }, 150);
    return () => clearInterval(id);
  }, [corrigir, palavras, semVideo]);

  // desenha a legenda no tempo do video (ou num relogio proprio quando o video nao carrega)
  useEffect(() => {
    if (!legendas) return;
    let quadro = 0;
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = legendas.video.width;
    c.height = legendas.video.height;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduzir = mq.matches;
    let anterior = -1;
    const mudou = () => {
      reduzir = mq.matches;
      anterior = -1;
    };
    mq.addEventListener("change", mudou);
    const duracao = job?.result?.video.duration || Math.max(...legendas.words.map((w) => w.animation.exit.at + 0.5), 1);
    const laco = (agora: number) => {
      let t = video.current && !semVideo ? video.current.currentTime : 0;
      if (semVideo) {
        const r = relogio.current;
        if (r.tocando) r.t = ((agora - r.base) / 1000) % duracao;
        t = r.t;
      }
      if (t !== anterior) desenhar(ctx, legendas, t, { reduzir }); // pausado: o quadro e o mesmo
      anterior = t;
      quadro = requestAnimationFrame(laco);
    };
    quadro = requestAnimationFrame(laco);
    return () => {
      cancelAnimationFrame(quadro);
      mq.removeEventListener("change", mudou);
    };
  }, [legendas, semVideo, job]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") {
        // so volta para a fila: sem isto o Esc tambem fecha o painel do Transcritor
        e.preventDefault();
        e.stopImmediatePropagation();
        onVoltar();
      }
      else if (e.key === " " && !alvo.closest("button, video")) {
        e.preventDefault();
        if (semVideo) tocarSemVideo();
        else if (video.current) video.current.paused ? video.current.play().catch(() => {}) : video.current.pause();
      }
    };
    window.addEventListener("keydown", tecla, true); // captura: chega antes do Esc da Central
    return () => window.removeEventListener("keydown", tecla, true);
  });

  const tocarSemVideo = () => {
    const r = relogio.current;
    r.tocando = !r.tocando;
    r.base = performance.now() - r.t * 1000;
  };

  const etapa = job && job.status !== "done" ? (ETAPAS[job.etapa ?? ""] ?? (job.status === "queued" ? "Na fila" : "Preparando")) : "";
  const check = legendas?.layout_check;
  const proporcao = legendas ? `${legendas.video.width} / ${legendas.video.height}` : "9 / 16";

  return (
    <div className="leg">
      <div className="leg-lado">
        <div className="leg-topo">
          <Botao variant="ghost" onClick={onVoltar} aria-label="Voltar para a fila (Esc)">
            ← Fila
          </Botao>
          <p className="leg-arquivo" title={nome}>{nome}</p>
        </div>

        <div className="leg-efeitos" role="radiogroup" aria-label="Efeito da legenda">
          {efeitos.map((e) => (
            <button
              key={e.id}
              role="radio"
              aria-checked={efeito === e.id}
              className={efeito === e.id ? "on" : ""}
              disabled={trocando}
              onClick={() => trocarEfeito(e.id)}
            >
              {e.nome}
              {!e.fabrica && <small>seu</small>}
            </button>
          ))}
        </div>

        {cores && (
          <div className="leg-cores">
            <label>
              <input type="checkbox" checked={usarCores} onChange={alternarCores} disabled={trocando} />
              Cores do vídeo
            </label>
            <div className="leg-cores-amostras" aria-label="Destaque">
              {[cores.destaque, ...cores.alternativas].map((c, i) => (
                <button
                  key={c}
                  title={i === 0 ? `Destaque escolhido ${c}` : `Usar ${c} no destaque`}
                  aria-pressed={i === 0 && usarCores}
                  className={i === 0 && usarCores ? "on" : ""}
                  style={{ background: c }}
                  disabled={trocando}
                  onClick={() => escolherDestaque(c)}
                />
              ))}
              <span title="Cor do texto e fundo médio do vídeo" style={{ color: cores.texto, background: cores.fundo }}>
                Aa
              </span>
            </div>
          </div>
        )}
        {palavras.length > 0 && (
          <Botao variant={corrigir ? "primary" : "secondary"} onClick={() => setCorrigir((c) => !c)}>
            {corrigir ? "Fechar correção" : `Corrigir palavras (${palavras.length})`}
          </Botao>
        )}
        {corrigir && <Correcao palavras={palavras} onChange={corrigirPalavras} agora={agora} pular={pular} ativa={ativa} />}

        {etapa && (
          <p className="leg-etapa" role="status">
            <i />
            {etapa}…
          </p>
        )}
        {erro && <p className="err">{erro}</p>}
        {check && (check.warnings.length > 0 || check.face_overlap || check.safe_area_violation) && (
          <ul className="leg-avisos">
            {check.face_overlap && <li>Uma legenda passou por cima do rosto.</li>}
            {check.safe_area_violation && <li>Uma legenda saiu da área segura.</li>}
            {check.warnings.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="leg-palco" style={{ aspectRatio: proporcao }}>
        {jobId && !semVideo && (
          <video
            ref={video}
            src={`http://127.0.0.1:5000/legendas/video/${jobId}/arquivo`}
            controls
            playsInline
            onError={() => setSemVideo(true)}
          />
        )}
        {(!jobId || semVideo) && <div className="leg-fundo" />}
        <canvas ref={tela} role="img" aria-label="Prévia da legenda animada sobre o vídeo" />
        {!jobId && <p className="leg-vazio">Escolha um vídeo para ver a legenda animada aqui.</p>}
        {semVideo && legendas && (
          <button className="leg-tocar" onClick={tocarSemVideo}>
            Tocar / pausar a legenda
          </button>
        )}
      </div>
    </div>
  );
}
