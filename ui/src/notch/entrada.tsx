// Entrada propria da barra do topo (1.13.16): carrega so a barra, sem o grafo da Central (App, folhas,
// paineis, instalador, fundos WebGL/WebGPU, three). A janela `notch` abre `notch.html`.
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto-flex/full.css";
import "../styles/base.css";
import "../styles/melhorias.css";
import "../styles/padrao.css";
import "../styles/tokens.css";
import "../styles/janela.css";
import "../styles/acento.css";
import { aplicarTemaSalvo } from "../lib/tema";
import { Notch } from "./Notch";

async function iniciar() {
  if (import.meta.env.DEV && !(window as { __TAURI_INTERNALS__?: { metadata?: unknown } }).__TAURI_INTERNALS__?.metadata) {
    (await import("../dev/simulado")).ligarSimulado();
  }
  aplicarTemaSalvo();
  createRoot(document.getElementById("root")!).render(<Notch />);
}

iniciar();
