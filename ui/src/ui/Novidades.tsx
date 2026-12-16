// Cartao "o que mudou": aparece uma vez depois que a Central atualiza, com as novidades da versao nova.
// As notas ficam em lib/novidades.ts (uma entrada por versao publicada). Primeira instalacao: nao aparece.
import { getVersion } from "@tauri-apps/api/app";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { EASE_PAGINA } from "../lib/movimento";
import { NOVIDADES, RELEASES } from "../lib/novidades";
import { Botao } from "./Botao";
import { LogoEngrenagem } from "./Icones";

const CHAVE = "central.versaoVista";

export function Novidades() {
  const [versao, setVersao] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    getVersion()
      .then((v) => {
        const vista = localStorage.getItem(CHAVE);
        localStorage.setItem(CHAVE, v);
        if (vista && vista !== v && NOVIDADES[v]?.length) setVersao(v);
      })
      .catch(() => {});
  }, []);
  const itens = versao ? NOVIDADES[versao].slice(0, 3) : [];
  const fechar = () => setVersao(null);
  return (
    <AnimatePresence>
      {versao && (
        <motion.div
          className="upd-pop novidades"
          role="dialog"
          aria-labelledby="nov-titulo"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE_PAGINA } }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.18 } }}
          onKeyDown={(e) => e.key === "Escape" && fechar()}
        >
          <span className="upd-pop-ico" aria-hidden="true">
            <LogoEngrenagem />
          </span>
          <div className="upd-pop-corpo">
            <b id="nov-titulo">O que mudou na {versao}</b>
            <ul className="nov-lista">
              {itens.map((t, i) => (
                <motion.li key={t} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.12 + i * 0.07, duration: 0.3, ease: EASE_PAGINA } }}>
                  {t}
                </motion.li>
              ))}
            </ul>
            <div className="upd-pop-acoes">
              <Botao
                variant="ghost" size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(RELEASES).then(() => setCopiado(true));
                }}
              >
                {copiado ? "Link copiado" : "Copiar link da Release"}
              </Botao>
              <Botao variant="primary" size="sm" onClick={fechar} autoFocus>
                Entendi
              </Botao>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
