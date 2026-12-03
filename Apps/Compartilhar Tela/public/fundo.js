// Fundo de Fios (o mesmo da Central) atras da pagina. Arquivo separado: a CSP do app nao aceita script embutido.
import { montarFios } from "./fios.js";
const alvo = document.querySelector(".fundo-fios");
if (alvo) {
  let fios = montarFios(alvo);
  let quedas = 0;
  // a placa de video reiniciou: o evento nao sobe, entao escuta na captura e monta de novo
  alvo.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (!fios || ++quedas > 5) return;
    const velho = fios;
    fios = null;
    setTimeout(() => {
      velho.destruir();
      fios = montarFios(alvo);
    }, 1500);
  }, true);
}
