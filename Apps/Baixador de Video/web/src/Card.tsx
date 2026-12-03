import type { CSSProperties, ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { getApi, Item } from "./bridge";
import { I } from "./icons";
import { EASE, Ring } from "./ui";
import { platformColor, platformName, platformMark } from "./platform";

type Api = Awaited<ReturnType<typeof getApi>>;
export const ACTIVE = new Set(["queued", "running", "paused"]);

const kindIcon = (k: string | null) => (k === "audio" ? I.audio : k === "image" ? I.image : k === "playlist" || k === "board" ? I.stack : I.video);

/** "Canal · 4:12 · até 1080p" vira chips curtos com ícone (duração, qualidade, itens, tamanho). */
function Meta({ it, color }: { it: Item; color: string }) {
  const chips: ReactNode[] = [];
  let label = "";
  const parts = (it.meta || "").split(" · ").filter(Boolean);
  const hasCount = parts.some((x) => /^\d+ itens$/.test(x));
  parts.forEach((p, i) => {
    let m: RegExpMatchArray | null;
    if (/^\d+:\d{2}(:\d{2})?$/.test(p)) chips.push(<span key={i} className="mchip">{I.clock}{p}</span>);
    else if ((m = p.match(/^até (\d+p)$/))) chips.push(<span key={i} className="mchip hd">{m[1]}</span>);
    else if ((m = p.match(/^(\d+) itens$/))) chips.push(<span key={i} className="mchip">{I.stack}{m[1]}</span>);
    else if (/^\d+×\d+$/.test(p)) chips.push(<span key={i} className="mchip">{I.image}{p}</span>);
    else if (p === "Playlist" || p === "Pasta do Pinterest") { if (!hasCount) chips.push(<span key={i} className="mchip" title={p}>{I.stack}</span>); }
    else if (!label) label = p;
  });
  return (
    <span className="meta">
      <b className="pbadge" style={{ background: color }} title={platformName(it.platform)}>{platformMark(it.platform)}</b>
      {label && <span className="mtxt" title={label}>{label}</span>}
      {chips}
    </span>
  );
}

/**
 * Faixa horizontal no desenho do Download Tool original (fundo desfocado da capa, miniatura 16:9
 * à esquerda), agora enxuta: ícones no lugar de texto e só o essencial.
 */
export function Card({ it, api, focus, index }: { it: Item; api: Api; focus: boolean; index: number }) {
  const active = ACTIVE.has(it.state);
  const done = it.state === "done";
  const ready = it.state === "idle" && !!it.kind;
  const color = platformColor(it.platform);
  const open = () => { if (done && it.path) api.open_path(it.path); else if (ready) api.download(it.cid, null); };

  return (
    <motion.div layout className={`card ${it.state}${focus ? " focus" : ""}`} role="button" tabIndex={0} style={{ "--pc": color } as CSSProperties}
      initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ duration: 0.4, ease: EASE, delay: Math.min(index, 6) * 0.04 }} whileHover={!active ? { y: -2 } : undefined}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter") open(); if (e.key === "Delete") api.dismiss(it.cid); }}>

      {it.thumb && <div className="backdrop" style={{ backgroundImage: `url("${it.thumb}")` }} />}
      <span className="accent" />

      <div className="thumb-box">
        {it.state === "analyzing" ? <div className="thumb sk" /> : (
          <div className="thumb" style={it.thumb ? { backgroundImage: `url("${it.thumb}")` } : undefined}>
            {!it.thumb && <span className="nothumb">{kindIcon(it.kind)}</span>}
            {it.history && !done && <span className="seen" title={`Já baixado em ${it.history}`}>{I.hist}</span>}
            <AnimatePresence>
              {active && (
                <motion.div className="thumb-ring" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <Ring pct={it.progress} paused={it.state === "paused"} color={color} />
                  <b>{it.state === "queued" ? I.clock : it.state === "paused" ? I.pause : `${it.progress}`}</b>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
        <AnimatePresence>
          {done && (
            <motion.span className="done-badge" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
              {I.check}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="info">
        {it.state === "analyzing" ? (
          <><span className="sk line wide" /><span className="sk line short" /></>
        ) : (
          <>
            <strong className="title" title={it.title}>{it.title || it.url}</strong>
            <Meta it={it} color={color} />
            {ready && (
              <div className="acts" onClick={(e) => e.stopPropagation()}>
                <button className="ibtn go" title={it.kind === "playlist" ? "Baixar a playlist" : it.kind === "board" ? "Baixar a pasta" : it.history ? "Baixar de novo" : "Baixar"} aria-label="Baixar" onClick={() => api.download(it.cid, null)}>{I.down}</button>
                {it.kind === "video" && <button className="ibtn" title="Só o áudio (MP3)" aria-label="Baixar só o áudio" onClick={() => api.download(it.cid, "audio")}>{I.audio}</button>}
              </div>
            )}
          </>
        )}
      </div>

      {it.state !== "analyzing" && (
        <div className="side" onClick={(e) => e.stopPropagation()}>
          {active && (
            <>
              <button className="round" title={it.state === "paused" ? "Continuar" : "Pausar"} aria-label="Pausar ou continuar" onClick={() => api.pause(it.cid)}>{it.state === "paused" ? I.play : I.pause}</button>
              <button className="round" title="Cancelar" aria-label="Cancelar" onClick={() => api.cancel(it.cid)}>{I.x}</button>
            </>
          )}
          {done && <button className="ibtn go ok" title={it.status || "Mostrar na pasta"} aria-label="Mostrar na pasta" onClick={() => it.path && api.open_path(it.path)}>{I.folder}</button>}
          {!active && <button className="round quiet" title="Tirar da lista (Delete)" aria-label="Remover" onClick={() => api.dismiss(it.cid)}>{I.x}</button>}
        </div>
      )}

      {it.state === "running" && <div className="pbar"><motion.span animate={{ width: `${it.progress}%` }} transition={{ duration: 0.5, ease: EASE }} /></div>}
    </motion.div>
  );
}

/** Link que não deu certo: ícone, motivo curto e as saídas. */
export function FailedRow({ it, api }: { it: Item; api: Api }) {
  return (
    <motion.div layout className="frow" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10, transition: { duration: 0.15 } }} transition={{ duration: 0.3, ease: EASE }}>
      <span className="fi" title={it.status || "Sem vídeo nem imagem nesse link"}>{I.warn}</span>
      <div className="grow">
        <b title={it.title || it.url}>{it.title || it.url.replace(/^https?:\/\/(www\.)?/, "")}</b>
        <small title={it.status}>{it.status || "sem mídia"}</small>
      </div>
      {it.kind && <button className="ibtn" title="Tentar de novo" aria-label="Tentar de novo" onClick={() => api.download(it.cid, null)}>{I.retry}</button>}
      <button className="round quiet" title="Tirar da lista" aria-label="Remover" onClick={() => api.dismiss(it.cid)}>{I.x}</button>
    </motion.div>
  );
}
