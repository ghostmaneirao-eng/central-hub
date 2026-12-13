// Modo notch: a Central minimizada vira uma faixa escura no topo da tela, sempre por cima.
// (a) estado: "compacto" | "aberto"   (b) registro: os apps da Central + atalhos fixos
// (c) janela: a janela `notch` cresce so quando abre, senao a area transparente roubaria cliques.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { getCurrentWindow, LogicalPosition, LogicalSize } from "@tauri-apps/api/window";
import { emitTo } from "@tauri-apps/api/event";
import { chamar } from "../api";
import { carregarProjetos, statusAgora, type Projeto } from "../lib/projetos";
import { IconeDoApp } from "../ui/Icones";
import { usePerfil } from "../lib/perfil";
import { Avatar } from "../perfil/Avatar";

export type EstadoNotch = "compacto" | "aberto";

const COMPACTO = { w: 260, h: 40 };
const ABERTO = { w: 680, h: 300 };
const TOLERANCIA_MS = 380; // tempo para o mouse sair sem fechar sem querer
const ease = [0.22, 1, 0.36, 1] as const;

async function redimensionar(alvo: { w: number; h: number }) {
  try {
    const j = getCurrentWindow();
    const f = await j.scaleFactor();
    const pos = (await j.outerPosition()).toLogical(f);
    const tam = (await j.outerSize()).toLogical(f);
    const centro = pos.x + tam.width / 2;
    await j.setSize(new LogicalSize(alvo.w, alvo.h));
    await j.setPosition(new LogicalPosition(Math.round(centro - alvo.w / 2), pos.y));
  } catch {}
}

export function Notch() {
  const [estado, setEstado] = useState<EstadoNotch>("compacto");
  const [apps, setApps] = useState<Projeto[]>([]);
  const [ativos, setAtivos] = useState<Record<string, boolean>>({});
  const [hora, setHora] = useState(() => new Date());
  const perfil = usePerfil();
  const fechar = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.documentElement.classList.add("janela-notch");
    redimensionar(COMPACTO);
    carregarProjetos().then(setApps).catch(() => {});
    const t = setInterval(() => {
      setHora(new Date());
      statusAgora().then(setAtivos).catch(() => {});
    }, 5000);
    statusAgora().then(setAtivos).catch(() => {});
    return () => clearInterval(t);
  }, []);

  const abrir = async () => {
    clearTimeout(fechar.current);
    if (estado === "aberto") return;
    await redimensionar(ABERTO); // cresce a janela antes de animar o painel
    setEstado("aberto");
  };
  const recolher = () => {
    clearTimeout(fechar.current);
    fechar.current = window.setTimeout(() => setEstado("compacto"), TOLERANCIA_MS);
  };
  const restaurar = () => chamar("close_notch").catch(() => {});
  const abrirApp = async (id: string) => {
    await emitTo("main", "notch-abrir", id).catch(() => {});
    restaurar();
  };
  const qtd = Object.values(ativos).filter(Boolean).length;
  const relogio = hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="nt-palco">
      <motion.div
        className={`nt nt-${estado}`}
        onMouseEnter={abrir}
        onMouseLeave={recolher}
        initial={false}
        animate={estado === "aberto" ? { width: 640, height: 248, borderRadius: 26 } : { width: 240, height: 34, borderRadius: 16 }}
        transition={{ duration: 0.34, ease }}
        onAnimationComplete={() => estado === "compacto" && redimensionar(COMPACTO)}
      >
        <i className="nt-orelha nt-orelha-e" aria-hidden="true" />
        <i className="nt-orelha nt-orelha-d" aria-hidden="true" />
        <AnimatePresence mode="popLayout" initial={false}>
          {estado === "compacto" ? (
            <motion.div key="c" className="nt-compacto" initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(4px)" }} transition={{ duration: 0.18 }}>
              <span className={`nt-led${qtd ? " on" : ""}`} />
              <b>Central</b>
              <span className="nt-sep" />
              <span className="tnum">{qtd} ativos</span>
              <span className="nt-sep" />
              <span className="tnum">{relogio}</span>
            </motion.div>
          ) : (
            <motion.div key="a" className="nt-aberto" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.24, ease, delay: 0.06 }}>
              <header className="nt-topo">
                {perfil && <Avatar nome={perfil.nome} foto={perfil.foto} cor={perfil.cor} moldura={perfil.moldura} presenca={perfil.presenca} tamanho={30} />}
                <div className="nt-ola">
                  <b>{perfil ? `Olá, ${perfil.nome.split(" ")[0]}` : "Central"}</b>
                  <small>
                    {qtd} {qtd === 1 ? "app ativo" : "apps ativos"} · {relogio}
                  </small>
                </div>
                <span className="grow" />
                <button className="nt-btn" onClick={restaurar}>
                  Abrir a Central
                </button>
              </header>
              <div className="nt-apps" role="list">
                {apps.slice(0, 12).map((p, i) => (
                  <motion.button
                    key={p.id}
                    role="listitem"
                    className="nt-app"
                    style={{ ["--h" as string]: p.hue }}
                    onClick={() => abrirApp(p.id)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease, delay: 0.08 + i * 0.025 }}
                    title={p.name}
                  >
                    <span className="nt-app-ic">
                      <IconeDoApp glyph={p.glyph} size={22} stroke={1.5} />
                      {ativos[p.id] && <i className="nt-app-on" />}
                    </span>
                    <small>{p.name}</small>
                  </motion.button>
                ))}
                {apps.length === 0 && <p className="nt-vazio">Nenhum app instalado ainda.</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
