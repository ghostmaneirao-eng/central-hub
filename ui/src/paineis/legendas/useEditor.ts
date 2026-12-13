// Ganchos do editor de legendas (antes tudo dentro do LegendarVideo):
//  useJob     -> acompanha o job ate ficar pronto e traz a edicao salva
//  useEdicao  -> palavras/efeito/cores, regera no servidor, salva a edicao e ensina as correcoes
//  usePrevia  -> desenha a legenda no tempo do video e diz qual palavra esta sendo falada
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { servidor } from "../aewhisper/servidor";
import type { PalavraEditavel } from "./Correcao";
import { textoDas, trocasDaCorrecao } from "./logica";
import { desenhar, type Legendas } from "./render";

export interface Cores {
  texto: string;
  destaque: string;
  contorno: string;
  alternativas: string[];
  fundo: string;
  paleta: string[];
}
export interface Job {
  status: string;
  etapa?: string;
  error?: string;
  result?: {
    video: { width: number; height: number; fps: number; duration: number };
    legendas: Legendas;
    transcription?: { language?: string; segments: { words?: PalavraEditavel[] }[] };
    colors?: Cores | null;
  };
}
export interface Edicao {
  effect?: string;
  colors?: Cores | null;
  words?: PalavraEditavel[];
}
export interface Inicial {
  original: PalavraEditavel[];
  palavras: PalavraEditavel[];
  efeito: string;
  cores: Cores | null;
  usarCores: boolean;
  legendas: Legendas;
  /** Havia edicao salva: regerar assim que abrir. */
  regerar: boolean;
}

/** Acompanha o job ate terminar e devolve o ponto de partida do editor. */
export function useJob(jobId: string) {
  const [job, setJob] = useState<Job | null>(null);
  const [inicial, setInicial] = useState<Inicial | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    let espera = 0;
    const passo = async () => {
      try {
        const j = await servidor<Job>("GET", `/jobs/${jobId}`);
        if (!vivo) return;
        setJob(j);
        if (j.status === "done" && j.result) {
          const ed = await servidor<Edicao>("GET", `/legendas/video/${jobId}/edicao`).catch(() => ({}) as Edicao);
          if (!vivo) return;
          const original = (j.result.transcription?.segments ?? [])
            .flatMap((sg) => sg.words ?? [])
            .filter((w) => typeof w.start === "number" && typeof w.end === "number")
            .map(({ word, start, end, emphasis }) => ({ word, start, end, emphasis }));
          setInicial({
            original,
            palavras: ed.words ?? original,
            efeito: ed.effect ?? j.result.legendas.effect,
            // cor escolhida antes volta; null = o usuario desligou as cores do video
            cores: ed.colors ?? j.result.colors ?? null,
            usarCores: ed.colors !== null,
            legendas: j.result.legendas,
            regerar: Boolean(ed.words || ed.effect || ed.colors !== undefined),
          });
        } else if (j.status === "error") setErro(j.error ?? "A transcrição falhou.");
        else espera = window.setTimeout(passo, 900);
      } catch (e) {
        if (vivo) setErro(String(e));
      }
    };
    passo();
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [jobId]);
  return { job, inicial, erro };
}

const assinatura = (corpo: unknown) => JSON.stringify(corpo);

/** Estado da edicao. Regera no servidor so quando o pedido muda de fato (nada de pedidos repetidos),
 * salva 600 ms depois da ultima mudanca e, ao sair, manda na hora o que faltava e ensina as trocas de palavra. */
export function useEdicao(jobId: string, job: Job | null, inicial: Inicial | null) {
  const [palavras, setPalavras] = useState<PalavraEditavel[]>([]);
  const [efeito, setEfeito] = useState("pop");
  const [cores, setCores] = useState<Cores | null>(null);
  const [usarCores, setUsarCores] = useState(true);
  const [legendas, setLegendas] = useState<Legendas | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [erro, setErro] = useState("");
  const original = useRef<PalavraEditavel[]>([]);

  const salvarT = useRef(0);
  const aSalvar = useRef<Edicao | null>(null);
  const enviar = useCallback(() => {
    clearTimeout(salvarT.current);
    const ed = aSalvar.current;
    aSalvar.current = null;
    if (ed) servidor("PUT", `/legendas/video/${jobId}/edicao`, ed).catch((e) => setErro(String(e)));
  }, [jobId]);
  const guardar = useCallback(
    (ed: Edicao) => {
      aSalvar.current = ed;
      clearTimeout(salvarT.current);
      salvarT.current = window.setTimeout(enviar, 600);
    },
    [enviar],
  );

  const pedido = useRef(0); // so a resposta do ultimo pedido vale (as antigas chegam fora de ordem)
  const ultimoEnviado = useRef("");
  const estado = useRef({ palavras, efeito, cores, usarCores });
  estado.current = { palavras, efeito, cores, usarCores };

  const regerar = useCallback(
    async (ws: PalavraEditavel[], ef: string, cor: Cores | null) => {
      const v = job?.result?.video;
      if (!v) return;
      const limpas = ws.map((w) => ({ ...w, word: w.word.trim() })).filter((w) => w.word);
      const base = limpas.length
        ? { words: limpas, effect: ef, width: v.width, height: v.height, video_fps: Math.max(1, Math.round(v.fps)) }
        : { job_id: jobId, effect: ef };
      const corpo = cor ? { ...base, colors: { texto: cor.texto, destaque: cor.destaque, contorno: cor.contorno } } : base;
      const ass = assinatura(corpo);
      if (ass === ultimoEnviado.current) return; // mesma legenda: o servidor daria a mesma resposta
      ultimoEnviado.current = ass;
      const meu = ++pedido.current;
      setTrocando(true);
      try {
        const nova = await servidor<Legendas>("POST", "/legendas", corpo);
        if (meu !== pedido.current) return;
        setLegendas(nova);
        setErro("");
        guardar({ effect: ef, colors: cor, words: limpas });
      } catch (e) {
        if (meu === pedido.current) {
          ultimoEnviado.current = "";
          setErro(String(e));
        }
      } finally {
        if (meu === pedido.current) setTrocando(false);
      }
    },
    [job, jobId, guardar],
  );

  // ponto de partida (uma vez por job)
  useEffect(() => {
    if (!inicial) return;
    original.current = inicial.original;
    setPalavras(inicial.palavras);
    setEfeito(inicial.efeito);
    setCores(inicial.cores);
    setUsarCores(inicial.usarCores);
    setLegendas(inicial.legendas);
    if (inicial.regerar) regerar(inicial.palavras, inicial.efeito, inicial.usarCores ? inicial.cores : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicial]);

  // correcao: regera 350 ms depois da ultima tecla (ou na hora, com agora=true)
  const esperaT = useRef(0);
  const ultimas = useRef<PalavraEditavel[] | null>(null); // a lista mais nova, antes do re-render
  const corrigir = useCallback(
    (ws: PalavraEditavel[], agora = false) => {
      ultimas.current = ws;
      setPalavras(ws);
      clearTimeout(esperaT.current);
      const ir = () => {
        const s = estado.current;
        regerar(ws, s.efeito, s.usarCores ? s.cores : null);
      };
      if (agora) ir();
      else esperaT.current = window.setTimeout(ir, 350);
    },
    [regerar],
  );
  /** Soltou um arrasto ou terminou um ajuste: regera ja com a lista mais nova (nao a do ultimo render). */
  const confirmar = useCallback(() => {
    clearTimeout(esperaT.current);
    const s = estado.current;
    regerar(ultimas.current ?? s.palavras, s.efeito, s.usarCores ? s.cores : null);
  }, [regerar]);
  const trocarEfeito = (novo: string) => {
    setEfeito(novo);
    regerar(palavras, novo, usarCores ? cores : null);
  };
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

  /** Manda ao Aprendizado as palavras trocadas desde a transcricao (uma vez por troca). */
  const ensinados = useRef(new Set<string>());
  const ensinar = useCallback(() => {
    const trocas = trocasDaCorrecao(textoDas(original.current), textoDas(estado.current.palavras)).filter((c) => {
      const k = `${c.de}>${c.para}`;
      if (ensinados.current.has(k)) return false;
      ensinados.current.add(k);
      return true;
    });
    if (trocas.length) servidor("POST", "/learn", { corrections: trocas }).catch(() => {});
    return trocas.length;
  }, []);

  // ao sair do editor: a edicao pendente vai na hora, a correcao em espera e cancelada, as trocas ensinam
  useEffect(
    () => () => {
      clearTimeout(esperaT.current);
      enviar();
      ensinar();
    },
    [enviar, ensinar],
  );

  return { palavras, efeito, cores, usarCores, legendas, trocando, erro, setErro, corrigir, confirmar, trocarEfeito, alternarCores, escolherDestaque, ensinar };
}

/** Desenha a legenda no tempo do video (ou num relogio proprio quando o video nao carrega) e acompanha
 * a palavra falada no mesmo quadro (antes: um setInterval de 150 ms rodando mesmo com o video parado). */
export function usePrevia(opcoes: {
  legendas: Legendas | null;
  palavras: PalavraEditavel[];
  semVideo: boolean;
  duracao: number;
  video: RefObject<HTMLVideoElement | null>;
  tela: RefObject<HTMLCanvasElement | null>;
}) {
  const { legendas, palavras, semVideo, duracao, video, tela } = opcoes;
  const relogio = useRef({ t: 0, tocando: false, base: 0 });
  const [ativa, setAtiva] = useState(-1);
  const palavrasRef = useRef(palavras);
  palavrasRef.current = palavras;

  const agora = useCallback(() => (semVideo ? relogio.current.t : (video.current?.currentTime ?? 0)), [semVideo, video]);
  const pular = useCallback(
    (t: number) => {
      if (semVideo) {
        relogio.current.t = t;
        relogio.current.base = performance.now() - t * 1000;
      } else if (video.current) video.current.currentTime = t;
    },
    [semVideo, video],
  );
  const tocarSemVideo = () => {
    const r = relogio.current;
    r.tocando = !r.tocando;
    r.base = performance.now() - r.t * 1000;
  };

  useEffect(() => {
    if (!legendas) return;
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    c.width = legendas.video.width;
    c.height = legendas.video.height;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduzir = mq.matches;
    let anterior = -1;
    let ativaAnt = -2;
    const mudou = () => {
      reduzir = mq.matches;
      anterior = -1;
    };
    mq.addEventListener("change", mudou);
    const dur = duracao || Math.max(...legendas.words.map((w) => w.animation.exit.at + 0.5), 1);
    let quadro = 0;
    const laco = (agoraMs: number) => {
      let t = video.current && !semVideo ? video.current.currentTime : 0;
      if (semVideo) {
        const r = relogio.current;
        if (r.tocando) r.t = ((agoraMs - r.base) / 1000) % dur;
        t = r.t;
      }
      if (t !== anterior) {
        desenhar(ctx, legendas, t, { reduzir }); // pausado: o quadro e o mesmo
        const ws = palavrasRef.current;
        const a = ws.findIndex((w) => t >= w.start && t < w.end);
        if (a !== ativaAnt) setAtiva((ativaAnt = a));
      }
      anterior = t;
      quadro = requestAnimationFrame(laco);
    };
    quadro = requestAnimationFrame(laco);
    return () => {
      cancelAnimationFrame(quadro);
      mq.removeEventListener("change", mudou);
    };
  }, [legendas, semVideo, duracao, video, tela]);

  return { ativa, agora, pular, tocarSemVideo };
}
