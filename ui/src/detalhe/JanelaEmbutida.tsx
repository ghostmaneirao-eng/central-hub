// Pagina de outro app aberta por cima da Central (`xne`): barra com Voltar e Maximizar, esqueleto ate
// o iframe carregar.
import { motion } from "motion/react";
import { useState } from "react";
import { Icone } from "../ui/Icones";
import { EsqueletoApp } from "./EsqueletoApp";

export function JanelaEmbutida({ url, title, startMax, onBack }: { url: string; title: string; startMax?: boolean; onBack: () => void }) {
  const [max, setMax] = useState(!!startMax);
  const [carregou, setCarregou] = useState(false);
  return (
    <motion.div className={`frame-wrap${max ? " max" : ""}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <div className="frame-card">
        <div className="frame-bar">
          <button className="back" onClick={onBack} aria-label="Voltar" title="Voltar (Esc)">
            {Icone.back}
            <span>Voltar</span>
          </button>
          <b className="frame-title">{title}</b>
          <span className="grow" />
          <button className="icon-btn" onClick={() => setMax((m) => !m)} aria-label={max ? "Restaurar" : "Maximizar"} title={max ? "Restaurar" : "Maximizar"}>
            {max ? Icone.exitFull : Icone.full}
          </button>
        </div>
        <div className="frame-body">
          {!carregou && <EsqueletoApp nome={title} texto="abrindo" />}
          <iframe
            src={url}
            title={title}
            onLoad={() => setCarregou(true)}
            allow="display-capture; clipboard-read; clipboard-write; fullscreen; autoplay; microphone; camera"
          />
        </div>
      </div>
    </motion.div>
  );
}
