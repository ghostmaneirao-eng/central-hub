// Catalogo de componentes da Central. Regra: tela nova usa daqui; mudou o visual, muda no componente.
// Efeitos pesados (WebGL/WGSL em ../efeitos) ficam fora para nao entrar no pacote inicial: importe direto.
// Tokens de cor, raio, sombra e movimento: ../styles/tokens.css e ../lib/movimento.ts.
// Registro e decisoes: cofre, Central/Design/Componentes.md.

// base
export { Botao } from "./Botao";
export { BotaoTema } from "./BotaoTema";
export { Abas } from "./Abas";
export { Cartao } from "./Cartao";
export { ChipsGelatina } from "./ChipsGelatina";
export { Contador } from "./Contador";
export { Dica } from "./Dica";
export { Folha } from "./Folha";
export { Menu } from "./Menu";
export { MenuRapido } from "./MenuRapido";
export { ListaAnimada, MASCARA_FADE } from "./ListaAnimada";
export { NomeSurgindo } from "./NomeSurgindo";
export { TextoRolando } from "./TextoRolando";
export { Terminal } from "./Terminal";
export { Icone, IconeDoApp, LogoEngrenagem } from "./Icones";

// perfil
export { Avatar } from "../perfil/Avatar";
export { CartaoPerfil } from "../perfil/CartaoPerfil";
export { EscolherImagem, EscolherCor, EscolherMoldura } from "../perfil/Campos";
export { IntroAvatares, type FotoIntro } from "../perfil/IntroAvatares";
export { RodaDePessoas, Retrato } from "../perfil/RodaDePessoas";
