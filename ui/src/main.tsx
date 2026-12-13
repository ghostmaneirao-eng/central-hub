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
import "./styles/perfil.css"; // perfil, primeiro login e cartao
import App from "./App";
import { TemaVisualProvider } from "./lib/temaVisual";
import { aplicarTemaSalvo } from "./lib/tema";
import { Desinstalador } from "./instalador/Desinstalador";
import { Instalador } from "./instalador/Instalador";
import { JanelaDePainel } from "./paineis/JanelaDePainel";

/** A mesma interface serve as janelas da Central; o rotulo da janela escolhe o que mostrar. */
function rotuloDaJanela() {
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
