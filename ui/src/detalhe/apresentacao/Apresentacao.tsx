// Guia "Como funciona" de um programa: cena animada, para que serve, passo a passo, recursos,
// galeria (prints e videos de ui/src/assets/apresentacao/<id>/) e dicas.
import { motion } from "motion/react";
import { useEffect } from "react";
import { Icone } from "../../ui/Icones";
import { Cena } from "./Cenas";
import { APRESENTACOES } from "./conteudo";
import "./apresentacao.css";

const MIDIA = import.meta.glob("../../assets/apresentacao/*/*.{png,jpg,jpeg,webp,gif,mp4,webm}", { eager: true, import: "default" }) as Record<string, string>;

export function midiaDe(id: string) {
  return Object.entries(MIDIA)
    .filter(([caminho]) => caminho.split("/").at(-2) === id)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([caminho, url]) => ({ url, video: /\.(mp4|webm)$/i.test(caminho), nome: caminho.split("/").pop()!.replace(/^\d+[-_ ]*/, "").replace(/\.\w+$/, "").replace(/[-_]/g, " ") }));
}

export const temApresentacao = (id: string) => id in APRESENTACOES;

const surgir = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, delay: 0.05 + i * 0.05, ease: [0.23, 1, 0.32, 1] as const } });

export function Apresentacao({ id, nome, kind, onFechar }: { id: string; nome: string; kind: string; onFechar: () => void }) {
  const a = APRESENTACOES[id];
  const midia = midiaDe(id);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onFechar();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onFechar]);
  if (!a) return null;
  return (
    <motion.section
      className="apr"
      role="dialog"
      aria-label={`Como funciona: ${nome}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
    >
      <button className="icon-btn apr-fechar" aria-label="Fechar guia" onClick={onFechar}>
        {Icone.x}
      </button>
      <div className="apr-topo">
        <motion.div className="apr-texto" {...surgir(0)}>
          <small>{kind}</small>
          <h2>{nome}</h2>
          <p>{a.resumo}</p>
          <ul className="apr-praque">
            {a.paraQue.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </motion.div>
        <motion.div {...surgir(1)}>
          <Cena id={id} />
        </motion.div>
      </div>

      <motion.h3 {...surgir(2)}>Como usar</motion.h3>
      <ol className="apr-passos">
        {a.passos.map((t, i) => (
          <motion.li key={t} {...surgir(3 + i)}>
            <b>{i + 1}</b>
            <span>{t}</span>
          </motion.li>
        ))}
      </ol>

      <motion.h3 {...surgir(4)}>O que ele faz</motion.h3>
      <div className="apr-recursos">
        {a.recursos.map((r, i) => (
          <motion.div key={r.titulo} className="apr-recurso" {...surgir(5 + i)}>
            <b>{r.titulo}</b>
            <p>{r.texto}</p>
          </motion.div>
        ))}
      </div>

      {midia.length > 0 && (
        <>
          <h3>Na prática</h3>
          <div className="apr-galeria">
            {midia.map((m) => (
              <figure key={m.url}>
                {m.video ? <video src={m.url} autoPlay muted loop playsInline /> : <img src={m.url} alt={m.nome} loading="lazy" />}
                <figcaption>{m.nome}</figcaption>
              </figure>
            ))}
          </div>
        </>
      )}

      <h3>Bom saber</h3>
      <ul className="apr-dicas">
        {a.dicas.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </motion.section>
  );
}
