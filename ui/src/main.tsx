import { getCurrentWindow } from "@tauri-apps/api/window";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto-flex/full.css";
// base.css: estilo base; melhorias.css e padrao.css: o padrão visual (tokens e peças compartilhadas).
import "./styles/base.css";
import "./styles/melhorias.css";
import "./styles/padrao.css";
import "./styles/tokens.css"; // design system v2: por ultimo, redefine os tokens
import "./styles/bibliotecas.css"; // sonner, Radix, cmdk e number-flow com os tokens
import "./styles/perfil.css";
import "./styles/janela.css"; // perfil, primeiro login e cartao
import "./styles/acento.css"; // acento em degrade do Escritorio de IA (por ultimo)
import App from "./App";
import { TemaVisualProvider } from "./lib/temaVisual";
import { aplicarTemaSalvo } from "./lib/tema";
import { Desinstalador } from "./instalador/Desinstalador";
import { Instalador } from "./instalador/Instalador";
import { JanelaDePainel } from "./paineis/JanelaDePainel";

/** A mesma interface serve as janelas da Central; o rotulo da janela escolhe o que mostrar. */
function rotuloDaJanela() {
  // so no desenvolvimento: ?janela=notch mostra outra janela no navegador
  if (import.meta.env.DEV) {
    const j = new URLSearchParams(location.search).get("janela");
    if (j) return j;
  }
  try {
    return getCurrentWindow().label;
  } catch {
    return "main";
  }
}

async function iniciar() {
  // no navegador, sem o Tauri: IPC simulado
  if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window && (window as { __TAURI_INTERNALS__?: { metadata?: unknown } }).__TAURI_INTERNALS__?.metadata)) {
    (await import("./dev/simulado")).ligarSimulado();
  }
  aplicarTemaSalvo();
  const rotulo = rotuloDaJanela();
  // so no desenvolvimento: ?previa=carregando mostra a tela de carregamento parada na tela
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("previa") === "carregando") {
    const { EsqueletoApp } = await import("./detalhe/EsqueletoApp");
    const b = new URLSearchParams(location.search);
    createRoot(document.getElementById("root")!).render(<EsqueletoApp nome={b.get("nome") || "Transmitir Tela"} glyph={b.get("glyph") || "🖥️"} hue={Number(b.get("hue") || 215)} />);
    return;
  }
  if (rotulo === "notch") {
    const { Notch } = await import("./notch/Notch");
    createRoot(document.getElementById("root")!).render(<Notch />);
    return;
  }
  // janela principal sem a barra do Windows: cantos arredondados desenhados pela interface
  if (rotulo === "main" && "__TAURI_INTERNALS__" in window) document.documentElement.classList.add("janela-arredondada");
  const raiz = rotulo === "desinstalador" ? <Desinstalador /> : rotulo === "instalador" ? <Instalador /> : rotulo.startsWith("panel-") ? <JanelaDePainel id={rotulo.slice(6)} /> : (
      <TemaVisualProvider>
        <App />
      </TemaVisualProvider>
    );
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">{raiz}</MotionConfig>
    </StrictMode>,
  );
}

iniciar();
