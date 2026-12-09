// Paineis nativos carregados so quando abertos: cada um vira um pedaco separado do pacote, e a tela
// inicial abre sem baixar o codigo de todos os programas.
import { lazy } from "react";

export const PainelAeWhisper = lazy(() => import("./aewhisper/PainelAeWhisper").then((m) => ({ default: m.PainelAeWhisper })));
export const PainelBaixador = lazy(() => import("./baixador/PainelBaixador").then((m) => ({ default: m.PainelBaixador })));
export const PainelGravacao = lazy(() => import("./gravacao/PainelGravacao").then((m) => ({ default: m.PainelGravacao })));
export const PainelLimpeza = lazy(() => import("./limpeza/PainelLimpeza").then((m) => ({ default: m.PainelLimpeza })));
