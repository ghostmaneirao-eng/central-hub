// pop-up "arquivos alterados, há uma atualização". Aparece quando chega uma Central nova
// (`update-ready`) ou quando o codigo de um app que esta rodando muda (`app-changed`).
// "Atualizar" fecha o que precisa e reabre ja atualizado; "Depois" so esconde.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { EASE_PAGINA } from "../lib/movimento";
import { Botao } from "./Botao";
import { LogoEngrenagem } from "./Icones";

export interface PropsPopup {
  /** Tem Central nova esperando. */
  central: boolean;
  /** Nomes dos apps (rodando) cujo codigo mudou. */
  apps: string[];
  ocupado: boolean;
  erro?: string;
  onAtualizar: () => void;
  onDepois: () => void;
}

export function PopupAtualizacao({ central, apps, ocupado, erro, onAtualizar, onDepois }: PropsPopup) {
  const aberto = central || apps.length > 0;
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (aberto) botao.current?.focus();
  }, [aberto]);

  const lista = apps.length > 1 ? `${apps.slice(0, -1).join(", ")} e ${apps[apps.length - 1]}` : apps[0];
  const titulo = central ? "Há uma atualização da Central" : "Arquivos alterados, há uma atualização";
  const texto = central
    ? apps.length
      ? `A Central e ${lista} mudaram. Atualizar fecha tudo e reabre a Central já atualizada.`
      : "Atualizar fecha tudo, inclusive os apps abertos, e reabre a Central já atualizada."
    : `Os arquivos de ${lista} mudaram. Atualizar fecha ${apps.length > 1 ? "esses apps" : "o app"} e abre de novo com a versão nova.`;

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          className="upd-pop"
          role="alertdialog"
          aria-labelledby="upd-pop-titulo"
          aria-describedby="upd-pop-texto"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE_PAGINA } }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.18 } }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !ocupado) {
              e.stopPropagation();
              onDepois();
            }
          }}
        >
          <span className="upd-pop-ico" aria-hidden="true">
            <LogoEngrenagem className={ocupado ? "upd-gira" : ""} />
          </span>
          <div className="upd-pop-corpo">
            <b id="upd-pop-titulo">{titulo}</b>
            <p id="upd-pop-texto">{texto}</p>
            {erro && (
              <p className="upd-pop-erro" role="alert">
                {erro}
              </p>
            )}
            <div className="upd-pop-acoes">
              <Botao variant="ghost" size="sm" disabled={ocupado} onClick={onDepois}>
                Depois
              </Botao>
              <Botao ref={botao} variant="primary" size="sm" loading={ocupado} onClick={onAtualizar}>
                Atualizar
              </Botao>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
