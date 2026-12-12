// Previa de um estilo em loop: uma frase curta legendada pelo proprio servidor, desenhada pelo render.ts.
// Aparece ao passar o mouse (ou focar) num estilo, antes de aplicar.
import { useEffect, useRef } from "react";
import { servidor } from "../aewhisper/servidor";
import { carregarFontes, desenhar, type Legendas } from "./render";

const FRASE = "isso aqui muda TUDO no seu vídeo".split(" ");
const PALAVRAS = FRASE.map((word, i) => ({ word, start: 0.25 + i * 0.32, end: 0.25 + i * 0.32 + 0.3, emphasis: word === "TUDO" ? 1 : 0 }));
const DURACAO = 0.25 + FRASE.length * 0.32 + 1.1;
const cache = new Map<string, Promise<Legendas>>();

export function legendasDeDemo(efeito: string, largura = 1080, altura = 1920): Promise<Legendas> {
  const k = `${efeito}:${largura}x${altura}`;
  let p = cache.get(k);
  if (!p) {
    p = servidor<Legendas>("POST", "/legendas", { words: PALAVRAS, effect: efeito, width: largura, height: altura, video_fps: 30 });
    p.catch(() => cache.delete(k));
    cache.set(k, p);
  }
  return p;
}

export function PreviaEstilo({ efeito, nome, largura = 1080, altura = 1920 }: { efeito: string; nome: string; largura?: number; altura?: number }) {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let vivo = true;
    let raf = 0;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    Promise.all([legendasDeDemo(efeito, largura, altura), carregarFontes()])
      .then(([leg]) => {
        const ctx = tela.current?.getContext("2d");
        if (!vivo || !ctx) return;
        const inicio = performance.now();
        const quadro = (agora: number) => {
          // sem movimento: mostra o quadro com a frase toda na tela
          desenhar(ctx, leg, reduzir ? DURACAO - 1.2 : ((agora - inicio) / 1000) % DURACAO, { reduzir });
          if (!reduzir) raf = requestAnimationFrame(quadro);
        };
        raf = requestAnimationFrame(quadro);
      })
      .catch(() => {});
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
    };
  }, [efeito, largura, altura]);
  return (
    <div className="leg-previa-estilo" style={{ aspectRatio: `${largura} / ${altura}` }} role="img" aria-label={`Prévia do estilo ${nome}`}>
      <canvas ref={tela} width={largura} height={altura} />
      <span>{nome}</span>
    </div>
  );
}
