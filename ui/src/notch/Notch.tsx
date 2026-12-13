// Barra da Central (modo notch): aparece quando a Central e fechada no X. Fica sempre por cima,
// pode ser arrastada e gruda na borda ou na quina mais proxima de qualquer monitor.
//
// (a) estado: "compacto" | "aberto"; ancora = borda/quina onde esta colada
// (b) registro: os apps da Central (abrir um volta para a Central ja nele)
// (c) janela: tamanho FIXO e transparente; o mouse atravessa tudo fora da barra
//     (setIgnoreCursorEvents), e um laco de 40 ms ve onde o cursor esta. Assim a barra anima so por
//     dentro, sem redimensionar a janela (era isso que a fazia pular para o lado e travar).
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { availableMonitors, cursorPosition, getCurrentWindow, PhysicalPosition, type Monitor } from "@tauri-apps/api/window";
import { emitTo, listen } from "@tauri-apps/api/event";
import { chamar } from "../api";
import { carregarProjetos, statusAgora, type Projeto } from "../lib/projetos";
import { IconeDoApp } from "../ui/Icones";
import { usePerfil } from "../lib/perfil";
import { Avatar } from "../perfil/Avatar";
import { TextoRolando } from "../ui/TextoRolando";
// a engrenagem e um shader WebGL: so carrega quando a barra abre pela primeira vez
const EngrenagemMetalica = lazy(() => import("../efeitos/EngrenagemMetalica").then((m) => ({ default: m.EngrenagemMetalica })));

export type EstadoNotch = "compacto" | "aberto";
export type Horizontal = "e" | "c" | "d";
export type Vertical = "t" | "m" | "b";
export interface Ancora {
  h: Horizontal;
  v: Vertical;
}

/** janela (px logicos) — igual ao `open_notch` do Rust */
const JANELA = { w: 700, h: 320 };
const COMPACTO = { w: 190, h: 34 };
const ABERTO = { w: 640, h: 204 };
const TOLERANCIA_MS = 380;
const CHAVE = "central.notch";
const mola = { type: "spring", stiffness: 520, damping: 42, mass: 0.9 } as const;

// no navegador de desenvolvimento o IPC e simulado: usa hover comum em vez do laco do cursor
const tauri = "__TAURI_INTERNALS__" in window && !(window as { __CENTRAL_SIMULADA__?: boolean }).__CENTRAL_SIMULADA__;

/** Onde a barra fica dentro da janela para cada ancora (px logicos, tamanho compacto). */
function deslocamento(a: Ancora) {
  const x = a.h === "e" ? 0 : a.h === "c" ? (JANELA.w - COMPACTO.w) / 2 : JANELA.w - COMPACTO.w;
  const y = a.v === "t" ? 0 : a.v === "m" ? (JANELA.h - COMPACTO.h) / 2 : JANELA.h - COMPACTO.h;
  return { x, y };
}

function area(m: Monitor) {
  const wa = (m as Monitor & { workArea?: { position: { x: number; y: number }; size: { width: number; height: number } } }).workArea;
  return wa ? { x: wa.position.x, y: wa.position.y, w: wa.size.width, h: wa.size.height } : { x: m.position.x, y: m.position.y, w: m.size.width, h: m.size.height };
}

/** Ancora mais proxima de um ponto (px fisicos) dentro do monitor: tercos na horizontal e na vertical. */
export function ancoraDoPonto(px: number, py: number, a: { x: number; y: number; w: number; h: number }): Ancora {
  const rx = (px - a.x) / a.w;
  const ry = (py - a.y) / a.h;
  const h: Horizontal = rx < 1 / 3 ? "e" : rx > 2 / 3 ? "d" : "c";
  let v: Vertical = ry < 1 / 3 ? "t" : ry > 2 / 3 ? "b" : "m";
  if (h === "c" && v === "m") v = ry < 0.5 ? "t" : "b"; // meio da tela nao e borda
  return { h, v };
}

/** Posicao da janela (px fisicos) para a barra ficar colada na ancora do monitor. */
function posicaoDaJanela(an: Ancora, a: { x: number; y: number; w: number; h: number }, f: number) {
  const W = JANELA.w * f;
  const H = JANELA.h * f;
  const x = an.h === "e" ? a.x : an.h === "c" ? a.x + (a.w - W) / 2 : a.x + a.w - W;
  const y = an.v === "t" ? a.y : an.v === "m" ? a.y + (a.h - H) / 2 : a.y + a.h - H;
  return { x: Math.round(x), y: Math.round(y) };
}

const facilidade = (t: number) => 1 - Math.pow(1 - t, 4);

export function Notch() {
  const [estado, setEstado] = useState<EstadoNotch>(() => (import.meta.env.DEV && new URLSearchParams(location.search).get("aberto") ? "aberto" : "compacto"));
  const [ancora, setAncora] = useState<Ancora>(() => {
    try {
      return JSON.parse(localStorage.getItem(CHAVE) || "")?.ancora ?? { h: "c", v: "t" };
    } catch {
      return { h: "c", v: "t" };
    }
  });
  const [apps, setApps] = useState<Projeto[]>([]);
  const [ativos, setAtivos] = useState<Record<string, boolean>>({});
  const [hora, setHora] = useState(() => new Date());
  const [arrastando, setArrastando] = useState(false);
  const perfil = usePerfil();
  const reduzir = useReducedMotion();
  const barra = useRef<HTMLDivElement>(null);
  const fechar = useRef<number | undefined>(undefined);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const ocupado = useRef(false); // arrastando ou deslizando ate a borda
  const ignorando = useRef<boolean | null>(null);
  // a janela e criada escondida na abertura da Central; cada vez que aparece, a barra desce do topo
  const [entrada, setEntrada] = useState(0);
  const visivel = useRef(!tauri);
  useEffect(() => {
    if (!tauri) return;
    const fora = listen("notch-mostrar", () => {
      visivel.current = true;
      setEstado("compacto");
      setEntrada((n) => n + 1);
    });
    return () => {
      fora.then((f) => f()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.add("janela-notch");
    carregarProjetos().then(setApps).catch(() => {});
    const atualizar = () => {
      setHora(new Date());
      statusAgora().then(setAtivos).catch(() => {});
    };
    atualizar();
    const t = setInterval(atualizar, 5000);
    return () => clearInterval(t);
  }, []);

  const abrir = useCallback(() => {
    clearTimeout(fechar.current);
    fechar.current = undefined;
    if (estadoRef.current !== "aberto") setEstado("aberto");
  }, []);
  const recolher = useCallback(() => {
    if (fechar.current !== undefined || estadoRef.current === "compacto") return;
    fechar.current = window.setTimeout(() => {
      fechar.current = undefined;
      setEstado("compacto");
    }, TOLERANCIA_MS);
  }, []);

  // laco do cursor: decide se a janela recebe o mouse e se a barra abre ou fecha
  useEffect(() => {
    if (!tauri) return;
    const j = getCurrentWindow();
    let vivo = true;
    const passo = async () => {
      if (!vivo || ocupado.current || !visivel.current || !barra.current) return;
      try {
        const [c, pos, f] = await Promise.all([cursorPosition(), j.outerPosition(), j.scaleFactor()]);
        const r = barra.current.getBoundingClientRect();
        const folga = estadoRef.current === "aberto" ? 14 : 4;
        const x = (c.x - pos.x) / f;
        const y = (c.y - pos.y) / f;
        const dentro = x >= r.left - folga && x <= r.right + folga && y >= r.top - folga && y <= r.bottom + folga;
        if (ignorando.current !== !dentro) {
          ignorando.current = !dentro;
          await j.setIgnoreCursorEvents(!dentro);
        }
        if (dentro) abrir();
        else recolher();
      } catch {}
    };
    const t = setInterval(passo, 40);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [abrir, recolher]);

  // posicao salva: volta para a mesma borda do mesmo monitor
  useEffect(() => {
    if (!tauri) return;
    (async () => {
      try {
        const salvo = JSON.parse(localStorage.getItem(CHAVE) || "null") as { ancora: Ancora; ponto: { x: number; y: number } } | null;
        if (!salvo) return;
        const ms = await availableMonitors();
        const m = ms.find((m) => { const a = area(m); return salvo.ponto.x >= a.x && salvo.ponto.x < a.x + a.w && salvo.ponto.y >= a.y && salvo.ponto.y < a.y + a.h; });
        if (!m) return;
        const p = posicaoDaJanela(salvo.ancora, area(m), m.scaleFactor);
        await getCurrentWindow().setPosition(new PhysicalPosition(p.x, p.y));
      } catch {}
    })();
  }, []);

  /** Solta o arraste: acha monitor e ancora pelo centro da barra e desliza ate la. */
  const grudar = useCallback(async () => {
    const j = getCurrentWindow();
    try {
      const [pos, f, ms] = await Promise.all([j.outerPosition(), j.scaleFactor(), availableMonitors()]);
      const r = barra.current!.getBoundingClientRect();
      const cx = pos.x + ((r.left + r.right) / 2) * f;
      const cy = pos.y + ((r.top + r.bottom) / 2) * f;
      const m =
        ms.find((m) => { const a = area(m); return cx >= a.x && cx < a.x + a.w && cy >= a.y && cy < a.y + a.h; }) ??
        ms.reduce((melhor, m) => { const a = area(m); const d = Math.hypot(cx - (a.x + a.w / 2), cy - (a.y + a.h / 2)); return d < melhor.d ? { m, d } : melhor; }, { m: ms[0]!, d: Infinity }).m;
      const a = area(m);
      const sf = m.scaleFactor;
      const nova = ancoraDoPonto(cx, cy, a);
      // troca a ancora sem a barra mudar de lugar na tela: compensa o deslocamento dentro da janela
      const antes = deslocamento(ancora);
      const depois = deslocamento(nova);
      const ini = { x: Math.round(pos.x + (antes.x - depois.x) * f), y: Math.round(pos.y + (antes.y - depois.y) * f) };
      await j.setPosition(new PhysicalPosition(ini.x, ini.y));
      setAncora(nova);
      const fim = posicaoDaJanela(nova, a, sf);
      localStorage.setItem(CHAVE, JSON.stringify({ ancora: nova, ponto: { x: a.x + a.w / 2, y: a.y + a.h / 2 } }));
      const dur = reduzir ? 0 : 320;
      const t0 = performance.now();
      await new Promise<void>((ok) => {
        const q = (agora: number) => {
          const k = dur ? Math.min(1, (agora - t0) / dur) : 1;
          const e = facilidade(k);
          j.setPosition(new PhysicalPosition(Math.round(ini.x + (fim.x - ini.x) * e), Math.round(ini.y + (fim.y - ini.y) * e))).catch(() => {});
          if (k < 1) requestAnimationFrame(q);
          else ok();
        };
        requestAnimationFrame(q);
      });
    } catch {}
  }, [ancora, reduzir]);

  // arrastar: so pela barra compacta; o Windows move a janela e, ao soltar, ela gruda na borda
  useEffect(() => {
    if (!tauri) return;
    let t: number | undefined;
    const fora = getCurrentWindow().onMoved(() => {
      if (!arrastandoRef.current) return;
      clearTimeout(t);
      t = window.setTimeout(async () => {
        arrastandoRef.current = false;
        setArrastando(false);
        await grudar();
        ocupado.current = false;
      }, 160);
    });
    return () => {
      clearTimeout(t);
      fora.then((f) => f()).catch(() => {});
    };
  }, [grudar]);
  const arrastandoRef = useRef(false);
  const comecarArraste = (e: React.PointerEvent) => {
    if (e.button !== 0 || estado !== "compacto" || !tauri) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const mover = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; // clique nao vira arraste
      window.removeEventListener("pointermove", mover);
      ocupado.current = true;
      arrastandoRef.current = true;
      setArrastando(true);
      getCurrentWindow().startDragging().catch(() => {});
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", mover), { once: true });
  };

  // trilho de apps: chegar perto das pontas rola ate o fim, mais rapido quanto mais perto
  const trilho = useRef<HTMLDivElement>(null);
  const velocidade = useRef(0);
  const moverTrilho = (e: React.MouseEvent) => {
    const r = trilho.current!.getBoundingClientRect();
    const zona = 90;
    const x = e.clientX - r.left;
    velocidade.current = x < zona ? -((zona - x) / zona) : x > r.width - zona ? (x - (r.width - zona)) / zona : 0;
  };
  useEffect(() => {
    let q = 0;
    const passo = () => {
      const t = trilho.current;
      if (t && velocidade.current) t.scrollLeft += velocidade.current * Math.abs(velocidade.current) * 14;
      q = requestAnimationFrame(passo);
    };
    q = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(q);
  }, []);

  const restaurar = () => {
    visivel.current = false;
    chamar("close_notch").catch(() => {});
  };
  const abrirApp = async (id: string) => {
    await emitTo("main", "notch-abrir", id).catch(() => {});
    restaurar();
  };
  const qtd = Object.values(ativos).filter(Boolean).length;
  // pilula: Central, o nome de quem entrou e os programas ativos, trocando em loop
  const nomesDaPilula = ["Central", perfil?.nome.split(" ")[0] ?? "", ...apps.filter((p) => ativos[p.id]).map((p) => p.name)];
  const relogio = hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const aberto = estado === "aberto";
  const [jaAbriu, setJaAbriu] = useState(false);
  if (aberto && !jaAbriu) setJaAbriu(true);
  const encaixe = ancora.v === "t" && ancora.h === "c";

  return (
    <div className={`nt-palco nt-h-${ancora.h} nt-v-${ancora.v}`}>
      <motion.div
        key={entrada}
        ref={barra}
        className={`nt nt-est-${estado}${encaixe ? " nt-encaixe" : ""}${arrastando ? " nt-arrastando" : ""}`}
        onPointerDown={comecarArraste}
        onMouseEnter={tauri ? undefined : abrir}
        onMouseLeave={tauri ? undefined : recolher}
        onDoubleClick={() => !aberto && restaurar()}
        initial={entrada && !reduzir ? { width: COMPACTO.w * 1.6, height: COMPACTO.h, y: ancora.v === "b" ? 40 : -40, opacity: 0, scale: 0.9 } : false}
        animate={aberto ? { width: ABERTO.w, height: ABERTO.h, y: 0, opacity: 1, scale: 1 } : { width: COMPACTO.w, height: COMPACTO.h, y: 0, opacity: 1, scale: 1 }}
        transition={reduzir ? { duration: 0 } : mola}
        role="region"
        aria-label="Barra da Central"
      >
        {encaixe && (
          <>
            <i className="nt-orelha nt-orelha-e" aria-hidden="true" />
            <i className="nt-orelha nt-orelha-d" aria-hidden="true" />
          </>
        )}
            <motion.div className="nt-compacto" aria-hidden={aberto} initial={false} animate={aberto ? { opacity: 0, transition: { duration: 0.08 } } : { opacity: 1, transition: { duration: 0.18, delay: 0.1 } }}>
              <span className={`nt-led${qtd ? " on" : ""}`} />
              <TextoRolando className="nt-rolando" textos={nomesDaPilula} intervalo={3000} />
            </motion.div>
            <motion.div
              className="nt-aberto"
              aria-hidden={!aberto}
              inert={!aberto}
              initial={false}
              animate={aberto ? { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.22, delay: 0.06, ease: [0.22, 1, 0.36, 1] } } : { opacity: 0, scale: 0.97, filter: "blur(4px)", transition: { duration: 0.1 } }}
            >
              <header className="nt-topo">
                {perfil && <Avatar nome={perfil.nome} foto={perfil.foto} cor={perfil.cor} moldura={perfil.moldura} presenca={perfil.presenca} tamanho={30} />}
                <div className="nt-ola">
                  <b>{perfil ? `Olá, ${perfil.nome.split(" ")[0]}` : "Central"}</b>
                  <small>
                    {qtd} {qtd === 1 ? "app ativo" : "apps ativos"} · {relogio}
                  </small>
                </div>
                <span className="grow" />
                <button className="nt-gear" onClick={restaurar} aria-label="Abrir a Central" title="Abrir a Central">
                  {jaAbriu && (
                    <Suspense fallback={null}>
                      <EngrenagemMetalica className={qtd ? "gira-devagar" : ""} />
                    </Suspense>
                  )}
                </button>
              </header>
              <div className="nt-trilho" ref={trilho} onMouseMove={moverTrilho} onMouseLeave={() => (velocidade.current = 0)} role="list">
                {apps.map((p, i) => (
                  <motion.button
                    key={p.id}
                    role="listitem"
                    className={`nt-app${ativos[p.id] ? " live" : ""}`}
                    onClick={() => abrirApp(p.id)}
                    initial={false}
                    animate={aberto ? { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1], delay: 0.1 + i * 0.02 } } : { opacity: 0, y: 6, transition: { duration: 0.08 } }}
                    title={p.name}
                  >
                    <IconeDoApp glyph={p.glyph} size={26} stroke={1.25} />
                    <small>{p.name}</small>
                    {ativos[p.id] && <i className="nt-app-on" />}
                  </motion.button>
                ))}
                {apps.length === 0 && <p className="nt-vazio">Nenhum app instalado ainda.</p>}
              </div>
            </motion.div>
      </motion.div>
    </div>
  );
}
