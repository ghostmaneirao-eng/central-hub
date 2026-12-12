// "Fatiar a gravacao": o OBS corta o arquivo em partes sem parar de gravar (por tempo, por marca do relogio
// ou por tamanho), esperando uma pausa na fala. Na tela fica uma linha (chave + resumo); os ajustes abrem
// numa folha, porque nao sao do dia a dia. "Cortar agora" e a parte atual ficam no bloco da Gravacao.
import { AnimatePresence } from "motion/react";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Botao } from "../../ui/Botao";
import { Folha } from "../../ui/Folha";
import { relogio } from "./bot";

export interface EstadoFatiar {
  ativo: boolean;
  rodando?: boolean;
  partes?: number;
  proximoEmMs: number | null;
  aguardandoSilencio?: boolean;
  cadaMinutos: number;
  esperarSilencioSeg: number;
  porTamanhoGB: number;
  modo: "gravacao" | "relogio";
  cortarExtras: boolean;
  gravando?: boolean;
  pausada?: boolean;
}

const INTERVALOS = [10, 15, 30, 60];
const sairNoEnter = (e: KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && e.currentTarget.blur();

export function Fatiar({ f, post, agir }: { f: EstadoFatiar; post: (c: string, b: unknown) => Promise<unknown>; agir: (fn: () => Promise<unknown>) => Promise<void> }) {
  // Os campos numericos so salvam ao sair do campo; acompanham o bot quando ele muda.
  const [minutos, setMinutos] = useState(String(f.cadaMinutos));
  const [silencio, setSilencio] = useState(String(f.esperarSilencioSeg));
  const [gb, setGb] = useState(String(f.porTamanhoGB));
  useEffect(() => setMinutos(String(f.cadaMinutos)), [f.cadaMinutos]);
  useEffect(() => setSilencio(String(f.esperarSilencioSeg)), [f.esperarSilencioSeg]);
  useEffect(() => setGb(String(f.porTamanhoGB)), [f.porTamanhoGB]);

  const salvar = (b: Partial<EstadoFatiar>) => agir(() => post("/api/fatiar", b));
  const m = Number(minutos);
  const videosPorHora = m >= 1 ? Math.ceil(60 / m) : 0;

  const [ajustar, setAjustar] = useState(false);
  const resumo = f.ativo
    ? `a cada ${f.cadaMinutos === 60 ? "1 hora" : `${f.cadaMinutos} min`}${f.modo === "relogio" ? " (marcas do relógio)" : ""}${f.porTamanhoGB > 0 ? ` ou ${f.porTamanhoGB} GB` : ""}${f.rodando && f.proximoEmMs !== null ? ` · próximo corte em ${relogio(f.proximoEmMs)}${f.aguardandoSilencio ? " (esperando uma pausa)" : ""}` : ""}`
    : "a gravação sai num arquivo só";

  return (
    <div className="box grav-fat">
      <label className={`grav-chave${f.ativo ? " on" : ""}`}>
        <input type="checkbox" role="switch" checked={f.ativo} onChange={(e) => void salvar({ ativo: e.target.checked })} />
        <span className="grav-chave-trilho" aria-hidden="true">
          <i />
        </span>
        <span className="grav-fat-txt">
          <b>Fatiar a gravação</b>
          <small>{resumo}</small>
        </span>
      </label>
      <Botao variant="ghost" size="sm" onClick={() => setAjustar(true)} aria-haspopup="dialog">
        <SlidersHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />
        Ajustar
      </Botao>
      <AnimatePresence>
        {ajustar && (
          <Folha label="Ajustar o fatiamento" onClose={() => setAjustar(false)}>
            <div className="grav-folha">
              <h3>Fatiar a gravação</h3>
              <p className="muted grav-hint">O OBS fecha o arquivo e abre outro no mesmo instante, sem perder nenhum quadro. Precisa do OBS 30.2 ou mais novo, gravando em MKV ou MP4 híbrido.</p>
              <fieldset className="grav-campo">
                <legend>Intervalo</legend>
                <div className="grav-pilulas" role="group" aria-label="Intervalo dos cortes">
                  {INTERVALOS.map((n) => (
                    <button key={n} type="button" className="grav-pilula" aria-pressed={f.cadaMinutos === n} onClick={() => void salvar({ cadaMinutos: n })}>
                      {n === 60 ? "1 hora" : `${n} min`}
                    </button>
                  ))}
                  <label className="grav-lim">
                    ou a cada
                    <input type="number" min={1} max={600} step={1} inputMode="numeric" value={minutos} aria-label="Minutos entre os cortes" onChange={(e) => setMinutos(e.target.value)} onBlur={() => Number(minutos) !== f.cadaMinutos && salvar({ cadaMinutos: Number(minutos) })} onKeyDown={sairNoEnter} />
                    min
                  </label>
                </div>
                {videosPorHora > 0 && (
                  <small className="muted">
                    1 hora de gravação vira {videosPorHora} vídeo(s){60 % m ? " (o último pode ser menor)" : ""}.
                  </small>
                )}
              </fieldset>
              <fieldset className="grav-campo">
                <legend>Contar o tempo</legend>
                <div className="grav-pilulas" role="radiogroup" aria-label="Como contar o tempo">
                  <button type="button" role="radio" className="grav-pilula" aria-checked={f.modo === "gravacao"} aria-pressed={f.modo === "gravacao"} onClick={() => void salvar({ modo: "gravacao" })}>
                    Pela gravação (pausa não conta)
                  </button>
                  <button type="button" role="radio" className="grav-pilula" aria-checked={f.modo === "relogio"} aria-pressed={f.modo === "relogio"} onClick={() => void salvar({ modo: "relogio" })}>
                    Nas marcas do relógio
                  </button>
                </div>
              </fieldset>
              <div className="grav-campos-2">
                <label className="grav-lim">
                  Esperar pausa na fala por até
                  <input type="number" min={0} max={120} step={1} inputMode="numeric" value={silencio} aria-label="Segundos esperando uma pausa na fala" onChange={(e) => setSilencio(e.target.value)} onBlur={() => Number(silencio) !== f.esperarSilencioSeg && salvar({ esperarSilencioSeg: Number(silencio) })} onKeyDown={sairNoEnter} />s
                </label>
                <label className="grav-lim">
                  Também cortar a cada
                  <input type="number" min={0} max={1000} step={0.5} inputMode="decimal" value={gb} aria-label="Tamanho em GB para cortar" onChange={(e) => setGb(e.target.value)} onBlur={() => Number(gb) !== f.porTamanhoGB && salvar({ porTamanhoGB: Number(gb) })} onKeyDown={sairNoEnter} />
                  GB
                </label>
              </div>
              <small className="muted">0 segundos corta na hora; 0 GB desliga o corte por tamanho.</small>
              <label className={`grav-chave${f.cortarExtras ? " on" : ""}`}>
                <input type="checkbox" role="switch" checked={f.cortarExtras} onChange={(e) => void salvar({ cortarExtras: e.target.checked })} />
                <span className="grav-chave-trilho" aria-hidden="true">
                  <i />
                </span>
                <span>Dividir também o áudio das vozes extras por parte</span>
              </label>
            </div>
          </Folha>
        )}
      </AnimatePresence>
    </div>
  );
}
