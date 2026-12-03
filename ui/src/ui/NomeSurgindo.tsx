// Nome de programa surgindo de baixo, letra por letra (pedido do usuario, 2026-11-26).
// So transform/opacity, em CSS (.nome-surge em melhorias.css); com "reduzir movimento" aparece parado.
// O leitor de tela le o nome inteiro (aria-label); as letras soltas ficam escondidas dele.
const PASSO_MS = 28;
const MAX_ATRASO_MS = 320;

export function NomeSurgindo({ texto, className = "", velocidade = 1 }: { texto: string; className?: string; velocidade?: number }) {
  return (
    <span className={`nome-surge ${className}`} aria-label={texto} role="text">
      {Array.from(texto).map((c, i) => (
        <span key={i} aria-hidden="true" style={{ animationDelay: `${Math.min((i * PASSO_MS) / velocidade, MAX_ATRASO_MS)}ms`, animationDuration: `${Math.round(420 / velocidade)}ms` }}>
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}
