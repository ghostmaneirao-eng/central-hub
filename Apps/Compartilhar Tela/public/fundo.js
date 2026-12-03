// Fundo de Fios (o mesmo da Central) atras da pagina. Arquivo separado: a CSP do app nao aceita script embutido.
import { montarFios } from "./fios.js";
const alvo = document.querySelector(".fundo-fios");
if (alvo) montarFios(alvo);
