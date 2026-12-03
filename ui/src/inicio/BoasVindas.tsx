// Boas-vindas em 3 passos na primeira abertura sem apps (`jne`). Marca "central.onboarded" ao sair.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { mola } from "../lib/movimento";
import { Botao } from "../ui/Botao";
import { LogoEngrenagem } from "../ui/Icones";

const CHAVE = "central.onboarded";

export const jaViuBoasVindas = () => {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
};

const marcar = () => {
  try {
    localStorage.setItem(CHAVE, "1");
  } catch {}
};

interface Props {
  onClose: () => void;
  onInstall: () => void;
}

export function BoasVindas({ onClose, onInstall }: Props) {
  const [passo, setPasso] = useState(0);
  const reduzir = useReducedMotion();
  const sair = (depois?: () => void) => {
    marcar();
    onClose();
    depois?.();
  };

  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="Boas-vindas à Central">
      <Botao className="onb-skip" variant="ghost" size="sm" onClick={() => sair()}>
        Pular
      </Botao>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={passo}
          className="onb-slide"
          initial={reduzir ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={reduzir ? { duration: 0 } : mola.entrance}
        >
          {passo === 0 && (
            <>
              <span className="onb-logo">
                <LogoEngrenagem />
              </span>
              <h2>Bem-vindo à Central</h2>
              <p>Seu hub de apps, servidores e ferramentas.</p>
              <div className="onb-acoes">
                <Botao variant="primary" size="lg" onClick={() => setPasso(1)}>
                  Começar
                </Botao>
              </div>
            </>
          )}
          {passo === 1 && (
            <>
              <h2>Como funciona</h2>
              <ul className="onb-lista">
                <li>
                  <span aria-hidden="true">📦</span>Instale pacotes .mrl
                </li>
                <li>
                  <span aria-hidden="true">📁</span>Adicione pastas de projetos
                </li>
                <li>
                  <span aria-hidden="true">🎮</span>Rode tudo de um lugar
                </li>
              </ul>
              <div className="onb-acoes">
                <Botao variant="primary" size="lg" onClick={() => setPasso(2)}>
                  Entendi
                </Botao>
              </div>
            </>
          )}
          {passo === 2 && (
            <>
              <h2>Pronto!</h2>
              <p>Instale seu primeiro app pelo pacote .mrl.</p>
              <div className="onb-acoes">
                <Botao variant="primary" size="lg" onClick={() => sair(onInstall)}>
                  Instalar pacote
                </Botao>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="onb-dots" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <i key={i} className={i === passo ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
