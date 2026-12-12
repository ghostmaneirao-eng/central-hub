// Tipos de arquivo da analise (mesma ordem do armazenamento.rs) e as cores deles: variaveis CSS do
// otimizador.css, que mudam no tema claro e no escuro.
export const CATEGORIAS = ["Documentos", "Imagens", "Vídeos", "Áudio", "Compactados", "Programas", "Sistema e cache", "Outros"];
export const corDaCategoria = (i: number) => `var(--otz-cat-${i})`;
