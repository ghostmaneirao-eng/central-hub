// Texto que se "decifra" letra por letra (inspirado no "Decrypted Text" da React Bits): as letras ainda nao
// reveladas mostram caracteres aleatorios. So texto (sem layout que pula: largura fixa em ch). Com
// "reduzir movimento" aparece pronto. O leitor de tela le o texto final (aria-label).
import { useEffect, useState } from "react";

const SIMBOLOS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+=?";

export function TextoEmbaralhado({ texto, velocidade = 1 }: { texto: string; velocidade?: number }) {
  const [revelados, setRevelados] = useState(0);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevelados(texto.length);
      return;
    }
    setRevelados(0);
    const passo = Math.max(12, 38 / velocidade);
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setTick((x) => x + 1);
      if (n % 2 === 0) setRevelados((r) => r + 1);
      if (n / 2 >= texto.length) clearInterval(id);
    }, passo);
    return () => clearInterval(id);
  }, [texto, velocidade]);

  const mostrado = Array.from(texto)
    .map((c, i) => (i < revelados || c === " " ? c : SIMBOLOS[Math.floor(Math.random() * SIMBOLOS.length)]))
    .join("");
  return (
    <span className="texto-embaralhado" aria-label={texto} role="text">
      <span aria-hidden="true">{mostrado}</span>
    </span>
  );
}
