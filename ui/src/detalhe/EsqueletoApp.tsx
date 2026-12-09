// Carregamento de um app (janela embutida e janela separada). Sem icone nem nome no meio da tela (pedido
// 2026-12-08: "so de clicar ele ja abre"): uma linha fina de progresso no topo. Estilo em melhorias.css.
interface Props {
  nome: string;
  texto?: string;
  glyph?: string;
  hue?: number;
}

export function EsqueletoApp({ nome, texto = "abrindo" }: Props) {
  return <div className="stage-carregando" role="status" aria-live="polite" aria-label={`${nome}: ${texto}`} />;
}
