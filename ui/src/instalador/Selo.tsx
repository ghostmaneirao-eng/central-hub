// Pecas visuais do instalador: selo de andamento (`dse`) com a "inundacao" que cobre o cartao ao
// terminar (`fse`), numeros de versao que giram como roleta (`cse`/`eL`/`tL`) e o papel da pasta (`use`).
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LogoEngrenagem } from "../ui/Icones";

export const AZUL = "#3b9cff";
export const VERDE = "#30d158";
export const VERMELHO = "#ff453a";
const CHECK = "M22 40 L34 52 L56 28";
const XIS = "M26 26 L50 50 M50 26 L26 50";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

type Fase = "run" | "ok" | "erro";
interface Ponto {
  x: number;
  y: number;
}

/** Cor que cresce a partir do selo ate cobrir o cartao, desenha o check/xis e volta ao tamanho do selo. */
function Inundacao({ cor, erro, de, para, w, h, onCoberto }: { cor: string; erro: boolean; de: Ponto; para: Ponto; w: number; h: number; onCoberto: () => void }) {
  const raio = useMotionValue(0);
  const cx = useMotionValue(de.x);
  const cy = useMotionValue(de.y);
  const ix = useMotionValue(0);
  const iy = useMotionValue(0);
  const escala = useMotionValue(1);
  const opacidade = useMotionValue(0);
  const traco = useMotionValue(0);
  const recorte = useTransform([raio, cx, cy], ([r, x, y]: number[]) => `circle(${r}px at ${x}px ${y}px)`);
  const TAM = 130;

  useEffect(() => {
    let vivo = true;
    (async () => {
      await esperar(550);
      if (!vivo) return;
      await animate(raio, Math.hypot(w, h), { duration: 0.75, ease: EASE });
      if (!vivo) return;
      onCoberto();
      opacidade.set(1);
      await animate(traco, 1, { duration: 0.5, ease: "easeOut" });
      await esperar(400);
      if (!vivo) return;
      await Promise.all([
        animate(raio, 38, { duration: 0.8, ease: EASE }),
        animate(cx, para.x, { duration: 0.8, ease: EASE }),
        animate(cy, para.y, { duration: 0.8, ease: EASE }),
        animate(ix, para.x - w / 2, { duration: 0.8, ease: EASE }),
        animate(iy, para.y - h / 2, { duration: 0.8, ease: EASE }),
        animate(escala, 76 / TAM, { duration: 0.8, ease: EASE }),
      ]);
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div className="inundacao" style={{ clipPath: recorte, background: cor }} aria-hidden="true">
      <motion.svg viewBox="0 0 76 76" style={{ x: ix, y: iy, scale: escala, opacity: opacidade, width: TAM, height: TAM }} className="inundacao-icone">
        <motion.path d={erro ? XIS : CHECK} style={{ pathLength: traco }} />
      </motion.svg>
    </motion.div>
  );
}

export function Selo({ fase, pct, pronto, cartao, onCoberto }: { fase: Fase; pct: number; pronto: boolean; cartao: HTMLElement | null; onCoberto?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cor = fase === "ok" ? VERDE : fase === "erro" ? VERMELHO : AZUL;
  const acabou = fase !== "run";
  const [coberto, setCoberto] = useState(false);
  const [inund, setInund] = useState<{ de: Ponto; para: Ponto; w: number; h: number } | null>(null);

  useEffect(() => {
    if (pronto || !acabou || !ref.current || !cartao) {
      setInund(null);
      setCoberto(false);
      return;
    }
    const c = cartao.getBoundingClientRect();
    const s = ref.current.getBoundingClientRect();
    setInund({ de: { x: s.left - c.left + s.width / 2, y: s.top - c.top + 38 }, para: { x: s.left - c.left + 38, y: s.top - c.top + 38 }, w: c.width, h: c.height });
  }, [acabou, pronto, cartao]);

  return (
    <div className="selo" ref={ref} role="img" aria-label={fase === "ok" ? "Concluído" : fase === "erro" ? "Falhou" : `Andamento: ${Math.round(pct * 100)}%`}>
      {pronto ? (
        <div className="selo-disco" style={{ background: cor }}>
          <svg className="selo-icone" viewBox="0 0 76 76" aria-hidden="true">
            <path d={fase === "erro" ? XIS : CHECK} />
          </svg>
        </div>
      ) : (
        <div className="selo-trilho" style={{ opacity: coberto ? 0 : 1 }}>
          <motion.i
            className="selo-fill"
            initial={false}
            style={{ originX: 0 }}
            animate={{ scaleX: acabou ? 1 : Math.max(0.02, pct), backgroundColor: cor }}
            transition={{ scaleX: { duration: 0.26 }, backgroundColor: { duration: 0.5 } }}
          />
        </div>
      )}
      {inund &&
        cartao &&
        createPortal(
          <Inundacao
            cor={cor}
            erro={fase === "erro"}
            {...inund}
            onCoberto={() => {
              setCoberto(true);
              onCoberto?.();
            }}
          />,
          cartao,
        )}
    </div>
  );
}

/** Um digito que gira como roleta enquanto `girando` e assenta no alvo com atraso. */
function Digito({ alvo, girando, atraso }: { alvo: string; girando: boolean; atraso: number }) {
  const [d, setD] = useState(alvo);
  const [sentido, setSentido] = useState(1);
  const [n, setN] = useState(0);
  const [assentou, setAssentou] = useState(false);
  useEffect(() => {
    if (!girando) {
      const t = setTimeout(() => {
        setSentido(1);
        setD(alvo);
        setAssentou(true);
        setN((x) => x + 1);
      }, atraso);
      return () => clearTimeout(t);
    }
    setAssentou(false);
    const id = setInterval(() => {
      setD(String(Math.floor(Math.random() * 10)));
      setSentido(Math.random() < 0.5 ? 1 : -1);
      setN((x) => x + 1);
    }, 85);
    return () => clearInterval(id);
  }, [girando, alvo, atraso]);
  return (
    <span className="roda">
      <span key={n} className={`roda-d ${sentido > 0 ? "sobe" : "desce"}${assentou ? " assenta" : ""}`}>
        {d}
      </span>
    </span>
  );
}

function Numero({ v, girando, ruim, bom }: { v: string; girando?: boolean; ruim?: boolean; bom?: boolean }) {
  return (
    <span className={`ip-num${ruim ? " ruim" : ""}${bom ? " bom" : ""}`} aria-label={`versão ${v}`}>
      {v.split("").map((c, i) => (/\d/.test(c) ? <Digito key={i} alvo={c} girando={!!girando} atraso={i * 170} /> : <span key={i}>{c}</span>))}
    </span>
  );
}

/** "Instalada X → Nova Y" com a engrenagem na seta. */
export function Versoes({ de, para, girando, ruim, bom }: { de: string; para: string; girando?: boolean; ruim?: boolean; bom?: boolean }) {
  return (
    <div className="ip-versoes" aria-label={`De ${de} para ${para}`}>
      <div className="ip-ver">
        <small>Instalada</small>
        <Numero v={de} />
      </div>
      <span className="ip-seta" aria-hidden="true">
        <svg className="ip-seta-linha" viewBox="0 0 120 24" preserveAspectRatio="none">
          <path d="M2 12h112M104 4l10 8-10 8" />
        </svg>
        <LogoEngrenagem className="ip-seta-gear" />
      </span>
      <div className="ip-ver">
        <small>{ruim ? "Este instalador" : "Nova"}</small>
        <Numero v={para} girando={girando} ruim={ruim} bom={bom} />
      </div>
    </div>
  );
}

const DESCRICAO: Record<string, string> = {
  "server.js": "O programa em si (servidor do app)",
  "central.json": "Ficha do app para a Central",
  "package.json": "Lista do que o app precisa",
  "README.md": "Instruções de uso",
  "public\\": "A interface que você vê",
  "lib\\": "O código de apoio",
  "test\\": "Testes automáticos",
  "tools\\": "Ferramentas internas",
  "data\\": "Seus dados e configurações",
  "media\\": "Imagens e sons",
};
const descrever = (n: string) =>
  DESCRICAO[n] ?? (n.endsWith("\\") ? "Pasta do programa" : /\.(bat|cmd|ps1)$/i.test(n) ? "Atalho para iniciar" : /\.(py|js)$/i.test(n) ? "Código do programa" : "Arquivo do programa");

/** Papel dentro da pasta: tipo, nome e o que e. */
export function Papel({ n }: { n: string }) {
  return (
    <div className="papel">
      <span className="papel-tipo">{n.endsWith("\\") ? "PASTA" : "ARQUIVO"}</span>
      <b>{n.replace(/\$/, "")}</b>
      <span className="papel-desc">{descrever(n)}</span>
    </div>
  );
}
