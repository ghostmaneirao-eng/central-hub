// Cena animada de cada programa: um "video" curto em loop que mostra o programa trabalhando.
// Feita em HTML/CSS (leve, nitida em qualquer tamanho); a do Transcritor usa o renderizador real das legendas.
import { useEffect, useRef, type ReactNode } from "react";
import { carregarFontes, desenhar, type Legendas } from "../../paineis/legendas/render";

function CenaTranscritor() {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let vivo = true;
    let raf = 0;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    Promise.all([import("./demoLegendas.json"), carregarFontes()]).then(([m]) => {
      if (!vivo || !tela.current) return;
      const dados = ((m as { default?: unknown }).default ?? m) as Record<string, Legendas>;
      const estilos = Object.values(dados).filter((l) => Array.isArray(l?.words));
      if (!estilos.length) return;
      const ctx = tela.current.getContext("2d")!;
      const DUR = 7.2;
      const inicio = performance.now();
      const quadro = (agora: number) => {
        const total = (agora - inicio) / 1000;
        const leg = estilos[Math.floor(total / DUR) % estilos.length];
        desenhar(ctx, leg, total % DUR, { reduzir });
        raf = requestAnimationFrame(quadro);
      };
      raf = requestAnimationFrame(quadro);
    });
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="cena-celular">
      <div className="cena-video" />
      <canvas ref={tela} width={1080} height={1920} aria-hidden />
    </div>
  );
}

const barra = (rotulo: string, cls: string) => (
  <div className="cena-barra" key={rotulo}>
    <small>{rotulo}</small>
    <span><i className={cls} /></span>
  </div>
);

const CENAS: Record<string, () => ReactNode> = {
  aewhisper: () => <CenaTranscritor />,
  "analisador-pc": () => (
    <div className="cena-janela cena-pc">
      {barra("Processador", "a")}
      {barra("Placa de vídeo", "b")}
      {barra("Memória", "c")}
      {barra("Disco", "d")}
      <em className="cena-selo">Gargalo: memória</em>
    </div>
  ),
  baixador: () => (
    <div className="cena-janela cena-baixar">
      <div className="cena-link">youtube.com/watch?v=…</div>
      <div className="cena-card">
        <span className="capa" />
        <div><b /><small /></div>
        <svg viewBox="0 0 36 36" className="anel"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" className="p" /></svg>
      </div>
      <em className="cena-selo ok">✓ Baixado</em>
    </div>
  ),
  "buscador-vagas": () => (
    <div className="cena-janela cena-vagas">
      {[92, 78, 64].map((n, i) => (
        <div className="cena-vaga" key={n} style={{ animationDelay: `${i * 0.35}s` }}>
          <div><b /><small /></div>
          <span className="nota" style={{ ["--n" as string]: n }}>{n}%</span>
        </div>
      ))}
    </div>
  ),
  screenshare: () => (
    <div className="cena-rede">
      <div className="monitor"><i /></div>
      <div className="fluxo"><i /><i /><i /></div>
      <div className="vendo"><span /><span /><span /></div>
      <em className="cena-selo">Código 4F7-K2</em>
    </div>
  ),
  remote: () => (
    <div className="cena-rede cena-remoto">
      <div className="celular"><i /></div>
      <div className="monitor"><b className="cursor" /></div>
    </div>
  ),
  faixas: () => (
    <div className="cena-janela cena-faixas">
      {["Ana", "Leo", "Bia"].map((n, i) => (
        <div className="faixa" key={n}>
          <small>{n}</small>
          <span>{Array.from({ length: 18 }, (_, k) => <i key={k} style={{ animationDelay: `${(k * 0.07 + i * 0.4) % 1.2}s` }} />)}</span>
        </div>
      ))}
    </div>
  ),
  "gerenciador-steam": () => (
    <div className="cena-janela cena-roleta">
      <div className="trilho">{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ ["--h" as string]: (k * 47) % 360 }} />)}</div>
      <b className="mira" />
    </div>
  ),
  limpeza: () => (
    <div className="cena-janela cena-limpeza">
      <small>Disco C:</small>
      <span className="disco"><i /></span>
      {["Temporários", "Cache dos navegadores", "Atualizações antigas"].map((c, i) => (
        <div className="cat" key={c} style={{ animationDelay: `${0.4 + i * 0.5}s` }}>{c}<b>✓</b></div>
      ))}
    </div>
  ),
};

export function Cena({ id }: { id: string }) {
  const c = CENAS[id];
  return c ? <div className="cena" aria-hidden>{c()}</div> : null;
}
