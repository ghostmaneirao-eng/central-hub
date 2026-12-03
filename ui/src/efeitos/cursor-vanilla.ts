// Entrada sem React do cursor da Central (mira + faiscas) para qualquer pagina: injetada pelo Tauri em
// todos os frames das janelas da Central e incluida pelas paginas proprias dos apps (abertas por link).
// Empacotada pelo rolldown em cursor-central.js (ferramentas/gerar-fios-apps.mjs). Monta uma vez so.
import { montarCursorCentral } from "./miraMotor";

const iniciar = () => montarCursorCentral();
if (document.body) iniciar();
else document.addEventListener("DOMContentLoaded", iniciar, { once: true });
